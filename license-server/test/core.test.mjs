import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { handle, b64urlEncode } from '../src/core.mjs';

const issuer = crypto.generateKeyPairSync('ed25519');
const act = crypto.generateKeyPairSync('ed25519');
const env = {
  ISSUER_PUBLIC_KEY: issuer.publicKey.export({ type: 'spki', format: 'pem' }),
  ACTIVATION_PRIVATE_KEY: b64urlEncode(act.privateKey.export({ type: 'pkcs8', format: 'der' })),
  ADMIN_TOKEN: 'x'.repeat(40),
};
function mkKey(over = {}) {
  const p = Buffer.from(JSON.stringify({ lic_id: 'GL-T1', customer: 'T', type: 'annual', max_devices: 2, ...over }));
  return `GPL1.${b64urlEncode(p)}.${b64urlEncode(crypto.sign(null, p, issuer.privateKey))}`;
}
function memStore() {
  const dev = new Map(), ov = new Map();
  const n = l => [...dev.keys()].filter(k => k.startsWith(l + '|')).length;
  return {
    async getOverride(l) { return ov.get(l) || null; },
    async setOverride(l, patch) { ov.set(l, { max_devices: null, revoked: false, ...ov.get(l), ...patch }); },
    async countDevices(l) { return n(l); },
    async listDevices(l) { return [...dev.keys()].filter(k => k.startsWith(l + '|')); },
    async touchDevice(l, f) { return dev.has(l + '|' + f); },
    async removeDevice(l, f) { return dev.delete(l + '|' + f); },
    async registerDevice(l, f, max) {
      if (dev.has(l + '|' + f)) return { status: 'existing', used: n(l) };
      if (n(l) >= max) return { status: 'full', used: n(l) };
      dev.set(l + '|' + f, 1); return { status: 'added', used: n(l) };
    },
  };
}
const fp = c => c.repeat(32);
const post = (store, path, body, headers = {}) => handle(new Request('https://x.test' + path, { method: 'POST', body: JSON.stringify(body), headers }), env, store);
const store = memStore();
const key = mkKey();
let r = await post(store, '/v1/activate', { key, fingerprint: fp('a') });
assert.equal(r.status, 200);
const j = await r.json();
const [, pl, sg] = j.receipt.split('.');
assert.ok(crypto.verify(null, Buffer.from(pl, 'base64url'), act.publicKey, Buffer.from(sg, 'base64url')), 'receipt verifies with node crypto');
assert.equal(JSON.parse(Buffer.from(pl, 'base64url')).fp, fp('a'));
assert.equal((await post(store, '/v1/activate', { key, fingerprint: fp('a') })).status, 200, 'same device again is idempotent');
assert.equal((await post(store, '/v1/activate', { key, fingerprint: fp('b') })).status, 200);
r = await post(store, '/v1/activate', { key, fingerprint: fp('c') });
assert.equal(r.status, 403); assert.equal((await r.json()).code, 'limit');
assert.equal((await post(store, '/v1/check', { key, fingerprint: fp('c') })).status, 403, 'check refuses unregistered');
assert.equal((await post(store, '/v1/check', { key, fingerprint: fp('a') })).status, 200);
// free a slot
assert.equal((await (await post(store, '/v1/deactivate', { key, fingerprint: fp('a') })).json()).removed, true);
assert.equal((await post(store, '/v1/activate', { key, fingerprint: fp('c') })).status, 200, 'slot freed by deactivate');
// admin
assert.equal((await post(store, '/v1/admin/free', { lic_id: 'GL-T1', fingerprint: fp('b') })).status, 401, 'admin needs token');
const adm = { authorization: 'Bearer ' + env.ADMIN_TOKEN };
assert.equal((await post(store, '/v1/admin/free', { lic_id: 'GL-T1', fingerprint: fp('b') }, adm)).status, 200);
await post(store, '/v1/admin/limit', { lic_id: 'GL-T1', max_devices: 3 }, adm);
assert.equal((await post(store, '/v1/activate', { key, fingerprint: fp('d') })).status, 200);
assert.equal((await post(store, '/v1/activate', { key, fingerprint: fp('e') })).status, 200, 'raised limit applies');
assert.equal((await post(store, '/v1/activate', { key, fingerprint: fp('f') })).status, 403);
await post(store, '/v1/admin/revoke', { lic_id: 'GL-T1' }, adm);
r = await post(store, '/v1/check', { key, fingerprint: fp('c') });
assert.equal((await r.json()).code, 'revoked');
// forged and malformed
const forged = key.slice(0, -4) + 'AAAA';
assert.equal((await post(store, '/v1/activate', { key: forged, fingerprint: fp('a') })).status, 403);
assert.equal((await post(store, '/v1/activate', { key: mkKey({ max_devices: 0 }), fingerprint: fp('a') })).status, 400);
assert.equal((await post(store, '/v1/activate', { key: mkKey({ lic_id: 'Z' }), fingerprint: 'nothex' })).status, 400);
console.log('license-server: all tests passed');
