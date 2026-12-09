/**
 * Cloud deletion under the GULF POS hard block.
 *
 * The owner decision (2026-12-09) hard-blocks the legacy flopos.com cloud, so
 * the deletion lifecycle can never run: every cloud entry point must reject
 * with the blocked error, make zero outbound calls, and leave local cloud
 * state untouched. The legacy upstream-scenario matrix this suite used to
 * cover is unreachable by design.
 */
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const Module = require('module');
const originalLoad = Module._load;
const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gulf-cloud-deletion-'));
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === 'electron') {
    return { app: { isPackaged: true, getPath: () => testDir, getVersion: () => 'test' } };
  }
  return originalLoad.apply(this, arguments as any);
};

const { closeDatabase, getDatabase, initDatabase } =
  require('../main/db') as typeof import('../main/db');
const { cloudSync } =
  require('../main/services/cloud-sync') as typeof import('../main/services/cloud-sync');

const BLOCKED = /not available in this release/;

function setting(db: ReturnType<typeof getDatabase>, key: string): string | undefined {
  return (db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined)?.value;
}

async function run() {
  const originalFetch = globalThis.fetch;
  try {
    initDatabase();
    const db = getDatabase();
    const settings = [
      ['cloud_server_url', 'http://127.0.0.1:39999'],
      ['cloud_api_key', 'old-api-key'],
      ['cloud_pos_hash', 'old-pos-hash'],
      ['cloud_device_secret', 'old-device-secret'],
      ['cloud_registration_status', 'registered'],
      ['cloud_sync_enabled', '1'],
      ['cloud_orders_enabled', '1'],
      ['cloud_reports_enabled', '1'],
      ['cloud_command_polling_enabled', '1'],
      ['cloud_services_disabled_by_user', 'false'],
    ];
    for (const [key, value] of settings) {
      db.prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(key, value);
    }

    let upstreamCalls = 0;
    globalThis.fetch = (async () => {
      upstreamCalls++;
      throw new Error('the block must stop every outbound call before fetch');
    }) as typeof fetch;

    // Deletion rejects before touching deletion state or the network.
    await assert.rejects(() => cloudSync.deleteCloudData(), BLOCKED);
    assert.equal(upstreamCalls, 0, 'deleteCloudData makes no outbound call');
    assert.equal(setting(db, 'cloud_deletion_status') ?? '', '', 'blocked deletion starts no local deletion state');
    assert.equal(setting(db, 'cloud_deletion_outcome') ?? '', '', 'blocked deletion records no outcome');
    assert.equal(setting(db, 'cloud_api_key'), 'old-api-key', 'blocked deletion keeps the stored credentials');
    assert.equal(
      setting(db, 'cloud_registration_status'),
      'registered',
      'blocked deletion keeps the registration state',
    );
    assert.equal(
      setting(db, 'cloud_services_disabled_by_user'),
      'false',
      'blocked deletion does not stop local services flags',
    );

    // Registration and connection tests are blocked too.
    // register() has its own block check; testConnection rejects downstream of
    // the block (reload leaves no settings, so services read as stopped).
    const BLOCKED_OR_STOPPED = /not available in this release|unavailable while Cloud services are stopped/;
    await assert.rejects(() => cloudSync.register(), BLOCKED_OR_STOPPED);
    await assert.rejects(() => cloudSync.testConnection(), BLOCKED_OR_STOPPED);
    assert.equal(upstreamCalls, 0, 'register and testConnection make no outbound call');

    // A persisted pending deletion can be read locally but never refreshed remotely.
    db.prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES ('cloud_deletion_request_id', 'status-id', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run();
    db.prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES ('cloud_deletion_status_token', 'status-token', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run();
    db.prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES ('cloud_deletion_status', 'pending', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run();
    const local = await cloudSync.getDeletionRequestStatus({ allowRemote: false });
    assert.equal(
      (local as any)?.status,
      'pending',
      'local deletion tracking stays readable without the network',
    );
    await assert.rejects(
      () => cloudSync.getDeletionRequestStatus({ allowRemote: true }),
      BLOCKED,
      'remote deletion status refresh is blocked',
    );
    assert.equal(upstreamCalls, 0, 'remote status refresh makes no outbound call');
    assert.equal(
      setting(db, 'cloud_deletion_status'),
      'pending',
      'blocked remote refresh leaves the local deletion state untouched',
    );

    console.log('✅ Cloud deletion blocked-contract tests passed');
  } finally {
    globalThis.fetch = originalFetch;
    cloudSync.stop();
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
