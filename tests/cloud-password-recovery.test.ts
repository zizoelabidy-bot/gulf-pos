/**
 * Password recovery under the GULF POS hard block.
 *
 * The owner decision (2026-12-09) hard-blocks the legacy flopos.com cloud, so
 * email/password recovery (a FloAdmin-only feature) can never run: every
 * recovery entry point must reject before any outbound call, no server URL is
 * trusted for recovery, and recovery reads as unavailable. The legacy
 * recovery-flow scenarios this suite used to cover are unreachable by design.
 */
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const Module = require('module');
const originalLoad = Module._load;
const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gulf-password-recovery-'));
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === 'electron') {
    return {
      app: {
        isPackaged: true,
        getPath: () => testDir,
        getVersion: () => 'test',
        getName: () => 'gulf-pos',
      },
    };
  }
  return originalLoad.apply(this, arguments as any);
};

const { closeDatabase, getDatabase, initDatabase } =
  require('../main/db') as typeof import('../main/db');
const { CloudSyncService, DEFAULT_CLOUD_SERVER_URL } =
  require('../main/services/cloud-sync') as typeof import('../main/services/cloud-sync');

async function run() {
  const originalFetch = globalThis.fetch;
  try {
    initDatabase();
    const db = getDatabase();
    const upsertSetting = db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    upsertSetting.run('cloud_registration_status', 'registered');
    upsertSetting.run('cloud_api_key', 'test-api-key');
    upsertSetting.run('cloud_services_disabled_by_user', 'false');
    upsertSetting.run('cloud_deletion_status', '');
    upsertSetting.run('email', 'owner@example.com');
    upsertSetting.run('cloud_server_url', DEFAULT_CLOUD_SERVER_URL);

    let upstreamCalls = 0;
    globalThis.fetch = (async () => {
      upstreamCalls++;
      throw new Error('the block must stop every outbound call before fetch');
    }) as typeof fetch;

    const service = new CloudSyncService();

    // No URL is trusted for recovery under the block, not even the legacy default.
    assert.equal(
      service.isTrustedRecoveryServerUrl(),
      false,
      'DEFAULT_CLOUD_SERVER_URL is not trusted under the block',
    );
    assert.equal(
      service.isTrustedRecoveryServerUrl('https://evil.example.com/'),
      false,
      'a custom URL is not trusted under the block',
    );
    assert.equal(
      service.isEmailRecoveryAvailable(),
      false,
      'email recovery reads as unavailable under the block',
    );

    // Every recovery entry point rejects before any outbound call.
    await assert.rejects(() => service.requestPasswordReset(), /Password recovery/);
    await assert.rejects(() => service.getPasswordResetStatus('reset-id'), /Password recovery/);
    await assert.rejects(() => service.redeemPasswordReset('reset-id'), /Password recovery/);
    assert.equal(upstreamCalls, 0, 'recovery entry points make no outbound call');

    console.log('✅ Cloud password recovery blocked-contract tests passed');
  } finally {
    globalThis.fetch = originalFetch;
    try {
      closeDatabase();
    } catch {}
    Module._load = originalLoad;
    fs.rmSync(testDir, { recursive: true, force: true });
  }
}

run().catch((error) => {
  try {
    closeDatabase();
  } catch {}
  Module._load = originalLoad;
  fs.rmSync(testDir, { recursive: true, force: true });
  console.error(error);
  process.exit(1);
});
