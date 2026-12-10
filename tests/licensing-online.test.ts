/**
 * Online activation: device limit counted by the activation service, receipts,
 * 7-day no-internet grace, 30-day re-check, revoke, deactivate frees a slot.
 * The service core (license-server/src/core.mjs) runs in-process behind a fake fetch.
 */
const Module = require('module');
const originalLoad = Module._load;
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gulf-licensing-online-'));
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === 'electron')
    return { app: { isPackaged: true, getPath: () => testDir, getVersion: () => 'test' } };
  return originalLoad.apply(this, arguments as any);
};

const issuer = crypto.generateKeyPairSync('ed25519');
const act = crypto.generateKeyPairSync('ed25519');
process.env.GULF_LICENSE_TEST = '1';
process.env.GULF_LICENSE_PUBLIC_KEY_PEM = issuer.publicKey.export({ type: 'spki', format: 'pem' });
process.env.GULF_ACTIVATION_PUBLIC_KEY_PEM = act.publicKey.export({ type: 'spki', format: 'pem' });
process.env.GULF_LICENSE_SERVER_URL = 'https://activation.test';

const { initDatabase, getDatabase, closeDatabase } = require('../main/db');
const L = require('../main/services/licensing');
const { assertOrThrow, assertEqualOrThrow, getResults } = require('./helpers/test-setup');

const b64 = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function key(over: Record<string, unknown> = {}): string {
  const body = Buffer.from(JSON.stringify({
    lic_id: 'GL-ON-1', customer: 'Online Cafe', type: 'annual', activation: 'online',
    issued_at: new Date(Date.now() - 864e5).toISOString(), expires_at: new Date(Date.now() + 365 * 864e5).toISOString(),
    max_devices: 1, max_branches: 1, modules: ['*'], devices: [], ...over,
  }));
  return `GPL1.${b64(body)}.${b64(crypto.sign(null, body, issuer.privateKey))}`;
}

(async () => {
  const core = await import('../license-server/src/core.mjs');
  const env = {
    ISSUER_PUBLIC_KEY: issuer.publicKey.export({ type: 'spki', format: 'pem' }),
    ACTIVATION_PRIVATE_KEY: b64(act.privateKey.export({ type: 'pkcs8', format: 'der' })),
    ADMIN_TOKEN: 'a'.repeat(40),
  };
  const dev = new Map<string, number>(); const ov = new Map<string, any>();
  const n = (l: string) => [...dev.keys()].filter(k => k.startsWith(l + '|')).length;
  const store = {
    async getOverride(l: string) { return ov.get(l) || null; },
    async setOverride(l: string, p: any) { ov.set(l, { max_devices: null, revoked: false, ...ov.get(l), ...p }); },
    async countDevices(l: string) { return n(l); },
    async listDevices(l: string) { return []; },
    async touchDevice(l: string, f: string) { return dev.has(l + '|' + f); },
    async removeDevice(l: string, f: string) { return dev.delete(l + '|' + f); },
    async registerDevice(l: string, f: string, max: number) {
      if (dev.has(l + '|' + f)) return { status: 'existing', used: n(l) };
      if (n(l) >= max) return { status: 'full', used: n(l) };
      dev.set(l + '|' + f, 1); return { status: 'added', used: n(l) };
    },
  };
  let offline = false;
  let clock = Date.now();
  const fakeFetch = async (url: string, init: any) => {
    if (offline) throw new Error('network down');
    const res = await core.handle(new Request(url, { method: init.method, body: init.body, headers: init.headers }), env, store, clock);
    return { status: res.status, json: () => res.json() };
  };

  await initDatabase();
  const db = getDatabase();
  const fp = L.deviceFingerprint(db);

  // 1. Fingerprint-less key without the online flag is refused.
  let threw = false;
  try { L.verifyToken(key({ activation: undefined })); } catch { threw = true; }
  assertOrThrow(threw, 'unbound key without online flag refused');

  // 2. Offline activation path refuses online keys; online path binds with a receipt.
  threw = false;
  try { L.activateLicense(db, key()); } catch { threw = true; }
  assertOrThrow(threw, 'sync activation refuses online key');
  let state = await L.activateLicenseOnline(db, key(), fakeFetch);
  assertEqualOrThrow(state.status, 'active', 'online key activates');
  assertOrThrow(state.online.receipt_valid, 'receipt stored and valid');
  assertEqualOrThrow(n('GL-ON-1'), 1, 'service counted one device');

  // 3. Receipt for another PC does not count: simulate by wiping salt-bound receipt.
  getDatabase().prepare("UPDATE license_meta SET value = 'GPD1.x.y' WHERE key = 'device_receipt'").run();
  state = L.getLicenseState(db);
  assertEqualOrThrow(state.status, 'grace', 'garbage receipt falls back to activation grace');
  await L.licenseOnlineMaintenance(db, fakeFetch);
  assertEqualOrThrow(L.getLicenseState(db).status, 'active', 'maintenance repairs receipt (same device is idempotent)');
  assertEqualOrThrow(n('GL-ON-1'), 1, 'still one device');

  // 4. Second PC over the limit is refused by the service (simulate by registering another fp).
  db.prepare("UPDATE license_activations SET status = 'deactivated'").run();
  db.prepare("DELETE FROM license_meta WHERE key = 'device_receipt'").run();
  dev.delete('GL-ON-1|' + fp);
  dev.set('GL-ON-1|' + 'c'.repeat(32), 1); // limit of 1 now held by another PC
  threw = false;
  try { await L.activateLicenseOnline(db, key(), fakeFetch); } catch (e: any) { threw = /Device limit/.test(e.message) && e.statusCode === 403; }
  assertOrThrow(threw, 'over the device limit refused');
  // Issuer frees a slot and raises the limit.
  await store.setOverride('GL-ON-1', { max_devices: 2 });
  state = await L.activateLicenseOnline(db, key(), fakeFetch);
  assertEqualOrThrow(state.status, 'active', 'raised limit lets this PC in');

  // 5. Deactivate frees the slot online.
  const before = n('GL-ON-1');
  const out = await L.deactivateLicenseOnline(db, fakeFetch);
  assertOrThrow(out.online_freed === true, 'online slot freed');
  assertEqualOrThrow(n('GL-ON-1'), before - 1, 'service count decreased');
  state = await L.activateLicenseOnline(db, key(), fakeFetch);
  assertEqualOrThrow(state.status, 'active', 'can reactivate after deactivation');

  // 6. No internet at first activation: 7-day grace, then blocked.
  db.prepare("UPDATE license_activations SET status = 'deactivated'").run();
  db.prepare("DELETE FROM license_meta WHERE key IN ('device_receipt','online_denied')").run();
  dev.clear();
  offline = true;
  state = await L.activateLicenseOnline(db, key({ lic_id: 'GL-ON-2' }), fakeFetch);
  assertEqualOrThrow(state.status, 'grace', 'offline first activation runs in grace');
  assertOrThrow(state.can_write, 'grace can sell');
  db.prepare("UPDATE license_activations SET activated_at = ? WHERE status = 'active'").run(new Date(Date.now() - 8 * 864e5).toISOString());
  state = L.getLicenseState(db);
  assertEqualOrThrow(state.status, 'expired', 'grace over without activation');
  assertOrThrow(!state.can_write, 'blocked after grace');
  offline = false;
  await L.licenseOnlineMaintenance(db, fakeFetch);
  assertEqualOrThrow(L.getLicenseState(db).status, 'active', 'activation completes once online');

  // 7. Re-check: due after 30 days, offline stays active, revoke blocks.
  const r = L.verifyReceipt(db.prepare("SELECT value FROM license_meta WHERE key = 'device_receipt'").get().value);
  assertOrThrow(Date.parse(r.recheck_by) - Date.now() > 29 * 864e5, 'receipt asks for a re-check in about 30 days');
  assertEqualOrThrow(L.getLicenseState(db).online.needs_recheck, false, 'not due yet');
  await store.setOverride('GL-ON-2', { revoked: true });
  clock = Date.now() + 31 * 864e5; // service clock; receipt becomes due
  const realNow = Date.now; Date.now = () => clock;
  assertEqualOrThrow(L.getLicenseState(db).online.needs_recheck, true, 'due after 30 days');
  offline = true;
  await L.licenseOnlineMaintenance(db, fakeFetch);
  assertEqualOrThrow(L.getLicenseState(db).status, 'active', 'offline re-check failure keeps working');
  offline = false;
  await L.licenseOnlineMaintenance(db, fakeFetch);
  state = L.getLicenseState(db);
  assertEqualOrThrow(state.status, 'expired', 'revoked key blocks selling');
  assertOrThrow(/revoked/i.test(state.message), 'message says revoked');
  Date.now = realNow;

  // 8. No server configured: clear error, nothing stored.
  process.env.GULF_LICENSE_SERVER_URL = '';
  threw = false;
  try { await L.activateLicenseOnline(db, key({ lic_id: 'GL-ON-3' }), fakeFetch); } catch (e: any) { threw = e.statusCode === 503; }
  assertOrThrow(threw, 'unconfigured service gives 503, no silent grace');

  closeDatabase();
  console.log(getResults());
})().catch(e => { console.error(e); process.exit(1); });
