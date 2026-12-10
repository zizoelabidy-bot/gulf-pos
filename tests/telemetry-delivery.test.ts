import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

// GULF POS contract: legacy flopos.com telemetry is HARD-BLOCKED. No event may
// ever be delivered, even with telemetry_enabled=true and valid tenant data.

const Module = require('module');
const originalLoad = Module._load;
const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gulf-telemetry-'));

Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === 'electron') {
    return {
      app: {
        isPackaged: true,
        getPath: () => testDir,
        getVersion: () => '1.7.0-test',
      },
    };
  }
  return originalLoad.apply(this, arguments as any);
};

const { initDatabase, getDatabase, closeDatabase, now } = require('../main/db');
const { sendEvent, isTelemetrySuppressed } = require('../main/services/telemetry');

async function main() {
  process.env.FLO_TELEMETRY_DEV = '1';
  initDatabase();
  const db = getDatabase();
  const set = db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);
  // Everything that used to enable delivery is deliberately set:
  set.run('telemetry_enabled', 'true', now());
  set.run('country', 'AR', now());
  set.run('currency', 'usd', now());
  set.run('country_confirmed_at', new Date().toISOString(), now());

  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  try {
    assert.equal(isTelemetrySuppressed(), true, 'legacy telemetry is hard-blocked in GULF POS');
    assert.equal(await sendEvent('app_launch'), false, 'app_launch is never delivered');
    assert.equal(await sendEvent('daily_ping'), false, 'daily_ping is never delivered');
    assert.equal(fetchCalls, 0, 'no network request is ever made to the legacy telemetry endpoint');
    console.log('telemetry hard-block contract: all checks passed');
  } finally {
    globalThis.fetch = originalFetch;
    closeDatabase();
    fs.rmSync(testDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
