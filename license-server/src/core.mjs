// GULF POS activation service: core logic, independent of the host.
// It stores only: licence id, device fingerprint, first/last seen, app version.
// No customer, sales or store data is ever received.

const enc = new TextEncoder();
const FP_RE = /^[a-f0-9]{32}$/;
export const RECHECK_DAYS = 30;

export function b64urlEncode(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64urlDecode(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function pemToDer(pem) {
  const body = pem.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
  return Uint8Array.from(atob(body), c => c.charCodeAt(0));
}

export class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

/** Verifies a GPL1 licence key against the issuer public key and returns its payload. */
export async function verifyLicenceKey(token, issuerPublicKeyPem) {
  if (typeof token !== 'string' || token.length > 32768) throw new HttpError(400, 'bad_key', 'Invalid license key');
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'GPL1' || !/^[A-Za-z0-9_-]+$/.test(parts[1]) || !/^[A-Za-z0-9_-]+$/.test(parts[2])) {
    throw new HttpError(400, 'bad_key', 'Invalid license key');
  }
  const payloadBytes = b64urlDecode(parts[1]);
  const sig = b64urlDecode(parts[2]);
  const key = await crypto.subtle.importKey('spki', pemToDer(issuerPublicKeyPem), { name: 'Ed25519' }, false, ['verify']);
  if (sig.length !== 64 || !(await crypto.subtle.verify({ name: 'Ed25519' }, key, sig, payloadBytes))) {
    throw new HttpError(403, 'bad_signature', 'License key signature is invalid');
  }
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(payloadBytes)); } catch { throw new HttpError(400, 'bad_key', 'Invalid license key'); }
  if (!payload || typeof payload.lic_id !== 'string' || !payload.lic_id || payload.lic_id.length > 256) {
    throw new HttpError(400, 'bad_key', 'Invalid license key');
  }
  if (!Number.isSafeInteger(payload.max_devices) || payload.max_devices < 1 || payload.max_devices > 10000) {
    throw new HttpError(400, 'bad_key', 'Invalid license key');
  }
  return payload;
}

async function signReceipt(body, activationPrivateKeyB64) {
  const key = await crypto.subtle.importKey('pkcs8', b64urlDecode(activationPrivateKeyB64), { name: 'Ed25519' }, false, ['sign']);
  const payloadBytes = enc.encode(JSON.stringify(body));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key, payloadBytes));
  return `GPD1.${b64urlEncode(payloadBytes)}.${b64urlEncode(sig)}`;
}

function validFingerprint(fp) {
  if (typeof fp !== 'string' || !FP_RE.test(fp)) throw new HttpError(400, 'bad_fingerprint', 'Invalid device id');
  return fp;
}

async function newReceipt(env, payload, fp, max, nowMs) {
  const recheckBy = new Date(nowMs + RECHECK_DAYS * 864e5).toISOString();
  return signReceipt({ v: 1, lic_id: payload.lic_id, fp, max_devices: max, issued_at: new Date(nowMs).toISOString(), recheck_by: recheckBy }, env.ACTIVATION_PRIVATE_KEY);
}

async function effective(env, store, payload) {
  const o = await store.getOverride(payload.lic_id);
  if (o && o.revoked) throw new HttpError(403, 'revoked', 'This license has been revoked. Contact GULF CCTV.');
  return o && Number.isSafeInteger(o.max_devices) ? o.max_devices : payload.max_devices;
}

/** body: { key, fingerprint, app_version? }. mode: 'activate' | 'check'. */
export async function activate(env, store, body, nowMs = Date.now(), mode = 'activate') {
  const payload = await verifyLicenceKey(body?.key, env.ISSUER_PUBLIC_KEY);
  const fp = validFingerprint(body?.fingerprint);
  const max = await effective(env, store, payload);
  const version = typeof body.app_version === 'string' ? body.app_version.slice(0, 32) : null;
  const now = new Date(nowMs).toISOString();
  let used;
  if (mode === 'check') {
    const known = await store.touchDevice(payload.lic_id, fp, now, version);
    if (!known) throw new HttpError(403, 'not_registered', 'This computer is not registered for this license. Contact GULF CCTV.');
    used = await store.countDevices(payload.lic_id);
  } else {
    const r = await store.registerDevice(payload.lic_id, fp, max, now, version);
    if (r.status === 'full') {
      throw new HttpError(403, 'limit', `Device limit reached (${r.used} of ${max}). Free a slot or contact GULF CCTV.`);
    }
    used = r.used;
  }
  return { receipt: await newReceipt(env, payload, fp, max, nowMs), devices_used: used, max_devices: max };
}

export async function deactivate(env, store, body) {
  const payload = await verifyLicenceKey(body?.key, env.ISSUER_PUBLIC_KEY);
  const fp = validFingerprint(body?.fingerprint);
  const removed = await store.removeDevice(payload.lic_id, fp);
  return { removed, devices_used: await store.countDevices(payload.lic_id) };
}

function checkAdmin(env, request) {
  const h = request.headers.get('authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  const expected = env.ADMIN_TOKEN || '';
  if (expected.length < 24 || tok.length !== expected.length) throw new HttpError(401, 'unauthorized', 'Unauthorized');
  let diff = 0;
  for (let i = 0; i < tok.length; i++) diff |= tok.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) throw new HttpError(401, 'unauthorized', 'Unauthorized');
}

const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function handle(request, env, store, nowMs = Date.now()) {
  try {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === 'GET' && path === '/v1/health') return json(200, { ok: true });
    if (request.method === 'GET' && path === '/v1/admin/devices') {
      checkAdmin(env, request);
      const lic = url.searchParams.get('lic_id') || '';
      if (!lic) throw new HttpError(400, 'bad_request', 'lic_id required');
      return json(200, { lic_id: lic, devices: await store.listDevices(lic), override: await store.getOverride(lic) });
    }
    if (request.method !== 'POST') throw new HttpError(405, 'method', 'Method not allowed');
    const text = await request.text();
    if (text.length > 65536) throw new HttpError(413, 'too_large', 'Too large');
    let body;
    try { body = JSON.parse(text || '{}'); } catch { throw new HttpError(400, 'bad_request', 'Invalid JSON'); }
    switch (path) {
      case '/v1/activate': return json(200, await activate(env, store, body, nowMs, 'activate'));
      case '/v1/check': return json(200, await activate(env, store, body, nowMs, 'check'));
      case '/v1/deactivate': return json(200, await deactivate(env, store, body));
      case '/v1/admin/free': {
        checkAdmin(env, request);
        validFingerprint(body.fingerprint);
        return json(200, { removed: await store.removeDevice(String(body.lic_id || ''), body.fingerprint) });
      }
      case '/v1/admin/limit': {
        checkAdmin(env, request);
        const max = body.max_devices === null ? null : body.max_devices;
        if (max !== null && (!Number.isSafeInteger(max) || max < 1 || max > 10000)) throw new HttpError(400, 'bad_request', 'Invalid max_devices');
        await store.setOverride(String(body.lic_id || ''), { max_devices: max }, new Date(nowMs).toISOString());
        return json(200, { ok: true });
      }
      case '/v1/admin/revoke': {
        checkAdmin(env, request);
        await store.setOverride(String(body.lic_id || ''), { revoked: body.revoked !== false }, new Date(nowMs).toISOString());
        return json(200, { ok: true });
      }
      default: throw new HttpError(404, 'not_found', 'Not found');
    }
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message, code: e.code });
    return json(500, { error: 'Internal error', code: 'internal' });
  }
}
