import * as assert from 'node:assert/strict';

const Module = require('module');
const originalLoad = Module._load;
let telemetryEnabled = true;
let diagnosticsConsent = true;
let transmissionEnabled = true;
let responseBody: Record<string, unknown> | null = null;
let responseStatus = 200;
let sendCount = 0;

Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === 'electron') return { app: { isPackaged: true, getVersion: () => '3.12.22' } };
  if (request.endsWith('/main/db') || request === '../db') {
    return {
      ensureTelemetryAnonId: () => 'anonymous-install-id',
      isTelemetryEnabled: () => telemetryEnabled,
      isDiagnosticsConsentEnabled: () => diagnosticsConsent,
      isDiagnosticsTransmissionEnabled: () => diagnosticsConsent && transmissionEnabled,
      getSettingValue: () => '',
      parseDbTimestamp: (value: string) => new Date(value),
      upsertTelemetryLastPing: () => {},
    };
  }
  if (request === './build-identity')
    return { getBuildIdentity: () => '0123456789abcdef0123456789abcdef01234567' };
  return originalLoad.apply(this, arguments as any);
};

const originalFetch = globalThis.fetch;
globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
  sendCount += 1;
  responseBody = JSON.parse(String(init?.body || '{}'));
  return new Response(
    JSON.stringify({
      schema_version: 2,
      report_id: 'a17b9c00-4a29-4b82-9e1a-729fb641e2bb',
      disposition: responseStatus === 422 ? 'rejected' : 'accepted',
    }),
    { status: responseStatus, headers: { 'Content-Type': 'application/json' } },
  );
}) as unknown as typeof fetch;

const { sendAnonymousDiagnosticReport } = require('../main/services/telemetry');

async function main() {
  process.env.FLO_TELEMETRY_DEV = '1';
  const window = new Date();
  window.setUTCMinutes(0, 0, 0);
  const utc = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const report = {
    schema_version: 2,
    report_id: 'a17b9c00-4a29-4b82-9e1a-729fb641e2bb',
    reason_code: 'order.quantity_invalid',
    classification: 'expected_rejection',
    operation: 'order.create',
    stage: 'validation',
    outcome: 'not_applied',
    capture_point: 'fc.backend.order.create.quantity_validation',
    count: 2,
    window_start: utc(window),
    first_occurred_at: utc(new Date(window.getTime() + 10 * 60_000)),
    last_occurred_at: utc(new Date(window.getTime() + 15 * 60_000)),
    app_version: '3.12.21',
    app_build: 'fedcba9876543210fedcba9876543210fedcba98',
    platform: 'darwin',
    examples: [{ correlation_id: 'fbd08db0-9502-40a9-9e0a-d490221d9874' }],
    facts: {},
  };

  try {
    // GULF POS contract: legacy flopos.com diagnostics are HARD-BLOCKED. Even a
    // well-formed report with full consent is never transmitted.
    assert.equal(
      (await sendAnonymousDiagnosticReport(report)).disposition,
      'network_error',
      'legacy diagnostics delivery is suppressed in GULF POS',
    );
    assert.equal(sendCount, 0, 'no network request is ever made to the legacy collector');

    // Consent-off paths stay suppressed too (defense in depth).
    telemetryEnabled = false;
    assert.equal((await sendAnonymousDiagnosticReport(report)).disposition, 'network_error');
    telemetryEnabled = true;
    diagnosticsConsent = false;
    assert.equal((await sendAnonymousDiagnosticReport(report)).disposition, 'network_error');
    diagnosticsConsent = true;
    transmissionEnabled = false;
    assert.equal((await sendAnonymousDiagnosticReport(report)).disposition, 'network_error');
    transmissionEnabled = true;
    assert.equal(sendCount, 0, 'still no network request after consent toggles');
  } finally {
    delete process.env.FLO_TELEMETRY_DEV;
    globalThis.fetch = originalFetch;
    Module._load = originalLoad;
  }
  console.log('✅ Anonymous diagnostics hard-block checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
