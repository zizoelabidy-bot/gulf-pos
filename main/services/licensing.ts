/**
 * GULF POS commercial licensing service.
 *
 * License keys are Ed25519-signed JSON tokens issued by the separate
 * GULF CCTV License Admin app (admin-app/ in this repo). The private
 * signing key never ships with the client; only the public key below.
 *
 * Token format: GPL1.<base64url(payload-json)>.<base64url(signature)>
 * Payload: {
 *   lic_id, customer, type: 'perpetual'|'annual'|'trial',
 *   issued_at, expires_at: string|null,
 *   max_devices: number, max_branches: number,
 *   modules: string[] ('*' = all),
 *   devices: string[] (1..max_devices fingerprints; max_devices is chosen by the issuer per key)
 * }
 *
 * Expiry policy (per product directive): expired licenses never delete or
 * lock away data. Reports, exports and viewing stay available; new sales
 * are blocked after a grace period.
 */
import crypto from 'crypto';
import os from 'os';
import type Database from 'better-sqlite3';

// PRODUCTION public key. The matching private key is the GULF POS License
// Signing Key held in Zizo's Instinct vault (saved 2026-11-26); it never
// touches this repository or the client build. Rotation: generate a new
// keypair, store the new private key in the vault, replace this constant,
// and ship an update; old keys stay valid until they expire or are re-issued.
const EMBEDDED_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA7lmcnKGiE+4WO4D5CKaNAc9w2z5QxXT2gP0BICAMFbQ=
-----END PUBLIC KEY-----`;

// Test-only override: honored solely when GULF_LICENSE_TEST=1, so the test
// suite can sign keys with a throwaway keypair. Never set in production.
function publicKeyPem(): string {
  if ((process as NodeJS.Process & { type?: string }).type !== 'browser' &&
      process.env.GULF_LICENSE_TEST === '1' && process.env.GULF_LICENSE_PUBLIC_KEY_PEM) {
    return process.env.GULF_LICENSE_PUBLIC_KEY_PEM;
  }
  return EMBEDDED_PUBLIC_KEY_PEM;
}

// Public key of the GULF POS activation service. It verifies the device
// receipts that service returns. The private key lives only in the service
// secrets and in Zizo's vault, never in this repository.
const ACTIVATION_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAUMLr2hHB+v34xZkBvA8iErVYeJ6JJYPvX8hqu1o8gIU=
-----END PUBLIC KEY-----`;

// Activation service address. Empty on purpose until the owner approves the
// production service: released builds do not call anything. Staging and tests
// set GULF_LICENSE_SERVER_URL.
export const DEFAULT_LICENSE_SERVER_URL = '';

export function licenseServerUrl(): string {
  return (process.env.GULF_LICENSE_SERVER_URL || DEFAULT_LICENSE_SERVER_URL).replace(/\/+$/, '');
}

function activationPublicKeyPem(): string {
  if (process.env.GULF_LICENSE_TEST === '1' && process.env.GULF_ACTIVATION_PUBLIC_KEY_PEM) {
    return process.env.GULF_ACTIVATION_PUBLIC_KEY_PEM;
  }
  return ACTIVATION_PUBLIC_KEY_PEM;
}

export const TRIAL_DAYS = 14;
export const GRACE_DAYS = 7;
/** Days a new online key may run before its first successful activation. */
export const ONLINE_ACTIVATION_GRACE_DAYS = 7;

export type LicenseType = 'perpetual' | 'annual' | 'trial';
export type LicenseStatus =
  | 'active' // signed license, within validity
  | 'trial' // built-in local trial, no key needed
  | 'grace' // expired but within grace period, writes still allowed
  | 'expired'; // read-only: reports/export allowed, new sales blocked

export interface LicensePayload {
  lic_id: string;
  customer: string;
  type: LicenseType;
  issued_at: string;
  expires_at: string | null;
  max_devices: number;
  max_branches: number;
  modules: string[];
  devices: string[];
  /** 'online': the key has no fingerprints; each PC binds itself through the activation service. */
  activation?: 'online';
}

export interface LicenseState {
  status: LicenseStatus;
  can_write: boolean;
  payload: LicensePayload | null;
  trial_ends_at: string | null;
  grace_ends_at: string | null;
  device_fingerprint: string;
  message: string | null;
  /** Online keys only: slots and re-check info. */
  online?: { receipt_valid: boolean; pending_since: string | null; recheck_by: string | null; needs_recheck: boolean; denied: string | null };
}

export class LicenseError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Buffer {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64');
}

function metaGet(db: Database.Database, key: string): string | null {
  const row = db.prepare('SELECT value FROM license_meta WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

function metaSet(db: Database.Database, key: string, value: string): void {
  db.prepare(
    'INSERT INTO license_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export function deviceFingerprint(db: Database.Database): string {
  let salt = metaGet(db, 'device_salt');
  if (!salt) {
    salt = crypto.randomBytes(16).toString('hex');
    metaSet(db, 'device_salt', salt);
  }
  const basis = `${salt}|${os.hostname()}|${os.platform()}|${os.arch()}`;
  return crypto.createHash('sha256').update(basis).digest('hex').slice(0, 32);
}

export function verifyToken(token: string): LicensePayload {
  if (typeof token !== 'string' || token.length > 32768) throw new LicenseError('Invalid license key format');
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'GPL1' || !/^[A-Za-z0-9_-]+$/.test(parts[1]) || !/^[A-Za-z0-9_-]+$/.test(parts[2])) {
    throw new LicenseError('Invalid license key format');
  }
  const payloadBytes = fromB64url(parts[1]);
  const signature = fromB64url(parts[2]);
  if (signature.length !== 64) throw new LicenseError('License key signature is invalid', 403);
  let payload: LicensePayload;
  try {
    payload = JSON.parse(payloadBytes.toString('utf8'));
  } catch {
    throw new LicenseError('Invalid license key payload');
  }
  const ok = crypto.verify(null, payloadBytes, publicKeyPem(), signature);
  if (!ok) throw new LicenseError('License key signature is invalid', 403);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new LicenseError('Invalid license payload');
  for (const field of ['lic_id', 'customer', 'type', 'issued_at'] as const) {
    if (typeof payload[field] !== 'string' || !payload[field].trim() || payload[field].length > 256) {
      throw new LicenseError(`License key has invalid ${field}`);
    }
  }
  if (!['perpetual', 'annual', 'trial'].includes(payload.type)) {
    throw new LicenseError('License key has an unknown type');
  }
  const issued = Date.parse(payload.issued_at);
  if (!Number.isFinite(issued) || issued > Date.now() + 5 * 60_000) throw new LicenseError('Invalid license issue date');
  if (payload.type === 'perpetual' ? payload.expires_at !== null :
    typeof payload.expires_at !== 'string' || !Number.isFinite(Date.parse(payload.expires_at)) ||
    Date.parse(payload.expires_at) <= issued) throw new LicenseError('Invalid license expiry');
  if (![payload.max_devices, payload.max_branches].every(v => Number.isSafeInteger(v) && v > 0 && v <= 10000)) {
    throw new LicenseError('Invalid license limits');
  }
  if (!Array.isArray(payload.modules) || !payload.modules.length || payload.modules.length > 128 ||
      payload.modules.some(m => typeof m !== 'string' || !/^(?:\*|[a-z0-9_-]{1,64})$/.test(m))) {
    throw new LicenseError('Invalid license modules');
  }
  // Fingerprint keys list 1..max_devices PCs. Online keys list none: each PC binds
  // itself through the activation service, which counts devices against max_devices.
  // A key with no fingerprints and no online flag (valid anywhere) is refused.
  if (payload.activation !== undefined && payload.activation !== 'online') {
    throw new LicenseError('License key has an unknown activation mode');
  }
  const online = payload.activation === 'online';
  if (!Array.isArray(payload.devices) || (online ? payload.devices.length !== 0 : payload.devices.length < 1) || payload.devices.length > payload.max_devices ||
      new Set(payload.devices).size !== payload.devices.length ||
      payload.devices.some(d => typeof d !== 'string' || !/^[a-f0-9]{32}$/.test(d))) {
    throw new LicenseError('Invalid license device bindings');
  }
  return payload;
}

function daysFrom(dateIso: string, days: number): string {
  const d = new Date(dateIso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function logEvent(
  db: Database.Database,
  kind: string,
  licId: string | null,
  detail: string | null,
): void {
  db.prepare(
    'INSERT INTO license_events (id, kind, lic_id, detail, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(crypto.randomUUID(), kind, licId, detail, new Date().toISOString());
}

function activeActivation(db: Database.Database): { token: string; payload: string; activated_at: string } | null {
  const row = db
    .prepare(
      "SELECT token, payload, activated_at FROM license_activations WHERE status = 'active' ORDER BY activated_at DESC LIMIT 1",
    )
    .get() as { token: string; payload: string; activated_at: string } | undefined;
  return row || null;
}

function ensureTrialStarted(db: Database.Database): string {
  let started = metaGet(db, 'trial_started_at');
  if (!started) {
    started = new Date().toISOString();
    metaSet(db, 'trial_started_at', started);
    logEvent(db, 'trial_started', null, null);
  }
  return started;
}

export interface DeviceReceipt {
  v: 1;
  lic_id: string;
  fp: string;
  max_devices: number;
  issued_at: string;
  recheck_by: string;
}

/** Verifies a GPD1 device receipt from the activation service. */
export function verifyReceipt(receipt: string): DeviceReceipt {
  const parts = typeof receipt === 'string' ? receipt.trim().split('.') : [];
  if (parts.length !== 3 || parts[0] !== 'GPD1' || !/^[A-Za-z0-9_-]+$/.test(parts[1]) || !/^[A-Za-z0-9_-]+$/.test(parts[2])) {
    throw new LicenseError('Invalid device receipt');
  }
  const bytes = fromB64url(parts[1]);
  const sig = fromB64url(parts[2]);
  if (sig.length !== 64 || !crypto.verify(null, bytes, activationPublicKeyPem(), sig)) {
    throw new LicenseError('Device receipt signature is invalid', 403);
  }
  let r: DeviceReceipt;
  try { r = JSON.parse(bytes.toString('utf8')); } catch { throw new LicenseError('Invalid device receipt'); }
  if (!r || r.v !== 1 || typeof r.lic_id !== 'string' || typeof r.fp !== 'string' ||
      !Number.isFinite(Date.parse(r.issued_at)) || !Number.isFinite(Date.parse(r.recheck_by))) {
    throw new LicenseError('Invalid device receipt');
  }
  return r;
}

function currentReceipt(db: Database.Database, payload: LicensePayload, fp: string): DeviceReceipt | null {
  const raw = metaGet(db, 'device_receipt');
  if (!raw) return null;
  try {
    const r = verifyReceipt(raw);
    return r.lic_id === payload.lic_id && r.fp === fp ? r : null;
  } catch {
    return null;
  }
}

function onlineInfo(db: Database.Database, payload: LicensePayload, fp: string, activatedAt: string): NonNullable<LicenseState['online']> {
  const r = currentReceipt(db, payload, fp);
  return {
    receipt_valid: !!r,
    pending_since: r ? null : activatedAt,
    recheck_by: r ? r.recheck_by : null,
    needs_recheck: r ? Date.now() >= Date.parse(r.recheck_by) : true,
    denied: metaGet(db, 'online_denied'),
  };
}

export function getLicenseState(db: Database.Database): LicenseState {
  const state = baseLicenseState(db);
  const activation = state.payload ? activeActivation(db) : null;
  if (activation && state.payload && state.payload.activation === 'online') {
    state.online = onlineInfo(db, state.payload, state.device_fingerprint, activation.activated_at);
  }
  return state;
}

/** Returns a blocking/limited state for an online key, or null when the key is fully good. */
function onlineGate(db: Database.Database, payload: LicensePayload, fp: string, activatedAt: string): LicenseState | null {
  const denied = metaGet(db, 'online_denied');
  const base = { payload, trial_ends_at: null, device_fingerprint: fp };
  if (denied) {
    return { ...base, status: 'expired', can_write: false, grace_ends_at: null, message: denied };
  }
  if (currentReceipt(db, payload, fp)) return null;
  const graceEnd = daysFrom(activatedAt, ONLINE_ACTIVATION_GRACE_DAYS);
  if (new Date() > new Date(graceEnd)) {
    return { ...base, status: 'expired', can_write: false, grace_ends_at: null,
      message: 'This key was never activated online. Connect to the internet once to activate it. Reports and export remain available.' };
  }
  return { ...base, status: 'grace', can_write: true, grace_ends_at: graceEnd,
    message: `Waiting for first online activation. Connect to the internet before ${graceEnd.slice(0, 10)}.` };
}

function baseLicenseState(db: Database.Database): LicenseState {
  const fp = deviceFingerprint(db);
  const now = new Date();
  const activation = activeActivation(db);
  if (activation) {
    let payload: LicensePayload;
    try {
      payload = verifyToken(activation.token);
      if (payload.activation !== 'online' && !payload.devices.includes(fp)) throw new LicenseError('License device mismatch');
    } catch {
      return {
        status: 'expired',
        can_write: false,
        payload: null,
        trial_ends_at: null,
        grace_ends_at: null,
        device_fingerprint: fp,
        message: 'Stored license key failed verification',
      };
    }
    if (payload.activation === 'online') {
      const gate = onlineGate(db, payload, fp, activation.activated_at);
      if (gate && gate.status === 'expired') return gate;
      if (gate) {
        // Pending first activation: keep selling during the grace window unless the key itself expired.
        const k = payload.expires_at ? new Date(daysFrom(payload.expires_at, GRACE_DAYS)) : null;
        if (!k || new Date() <= k) return gate;
      }
    }
    if (payload.expires_at) {
      const expiry = new Date(payload.expires_at);
      const graceEnd = daysFrom(payload.expires_at, GRACE_DAYS);
      if (now > new Date(graceEnd)) {
        return {
          status: 'expired',
          can_write: false,
          payload,
          trial_ends_at: null,
          grace_ends_at: null,
          device_fingerprint: fp,
          message: 'License expired; reports and export remain available',
        };
      }
      if (now > expiry) {
        return {
          status: 'grace',
          can_write: true,
          payload,
          trial_ends_at: null,
          grace_ends_at: graceEnd,
          device_fingerprint: fp,
          message: `License expired; grace period ends ${graceEnd.slice(0, 10)}`,
        };
      }
    }
    return {
      status: 'active',
      can_write: true,
      payload,
      trial_ends_at: null,
      grace_ends_at: null,
      device_fingerprint: fp,
      message: null,
    };
  }
  // A previously deactivated paid installation does not get a fresh trial.
  if (db.prepare("SELECT 1 FROM license_activations WHERE status = 'deactivated' LIMIT 1").get()) {
    return { status: 'expired', can_write: false, payload: null, trial_ends_at: null,
      grace_ends_at: null, device_fingerprint: fp, message: 'License deactivated; activate a replacement key' };
  }
  // No activated key: built-in trial.
  const started = ensureTrialStarted(db);
  const trialEnd = daysFrom(started, TRIAL_DAYS);
  if (now <= new Date(trialEnd)) {
    return {
      status: 'trial',
      can_write: true,
      payload: null,
      trial_ends_at: trialEnd,
      grace_ends_at: null,
      device_fingerprint: fp,
      message: `Trial ends ${trialEnd.slice(0, 10)}`,
    };
  }
  return {
    status: 'expired',
    can_write: false,
    payload: null,
    trial_ends_at: trialEnd,
    grace_ends_at: null,
    device_fingerprint: fp,
    message: 'Trial ended; reports and export remain available. Activate a license key to continue selling.',
  };
}

function storeActivation(db: Database.Database, token: string, payload: LicensePayload, fp: string, detail: string): void {
  const previous = activeActivation(db);
  db.transaction(() => {
    if (previous) {
      db.prepare(
        "UPDATE license_activations SET status = 'replaced', deactivated_at = ? WHERE status = 'active'",
      ).run(new Date().toISOString());
    }
    db.prepare(
      `INSERT INTO license_activations (id, lic_id, token, payload, device_fingerprint, status, activated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?)`,
    ).run(crypto.randomUUID(), payload.lic_id, token, JSON.stringify(payload), fp, new Date().toISOString());
    logEvent(db, 'activated', payload.lic_id, detail);
  })();
}

function assertNotExpired(db: Database.Database, payload: LicensePayload): void {
  if (payload.expires_at && new Date() > new Date(daysFrom(payload.expires_at, GRACE_DAYS))) {
    logEvent(db, 'activate_rejected_expired', payload.lic_id, null);
    throw new LicenseError('This license key has already expired');
  }
}

/** Activates a fingerprint-list key (fully offline). Online keys use activateLicenseOnline. */
export function activateLicense(db: Database.Database, token: string): LicenseState {
  const payload = verifyToken(token);
  if (payload.activation === 'online') {
    throw new LicenseError('This key activates online. Connect to the internet and try again.', 400);
  }
  const fp = deviceFingerprint(db);
  if (!payload.devices.includes(fp)) {
    logEvent(db, 'activate_rejected_device', payload.lic_id, `fingerprint ${fp} not bound`);
    throw new LicenseError(
      'This license key is not registered for this computer. Contact GULF CCTV to add this computer to your key or to receive a replacement key.',
      403,
    );
  }
  if (db.prepare("SELECT 1 FROM license_activations WHERE lic_id = ? AND status = 'deactivated' LIMIT 1").get(payload.lic_id)) {
    throw new LicenseError('This license was deactivated on this installation; request a replacement key', 403);
  }
  assertNotExpired(db, payload);
  storeActivation(db, token, payload, fp, `type=${payload.type} customer=${payload.customer}`);
  return getLicenseState(db);
}

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ status: number; json(): Promise<any> }>;

interface ServiceReply { kind: 'ok' | 'denied' | 'unreachable' | 'error'; status: number; body: any }

async function callService(path: string, body: Record<string, unknown>, fetchImpl?: FetchLike): Promise<ServiceReply> {
  const base = licenseServerUrl();
  if (!base) return { kind: 'error', status: 503, body: { error: 'Online activation is not available in this build yet. Contact GULF CCTV.' } };
  const f: FetchLike = fetchImpl || ((globalThis as any).fetch as FetchLike);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const res = await f(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    let json: any = null;
    try { json = await res.json(); } catch { /* non-JSON */ }
    if (res.status === 200 && json) return { kind: 'ok', status: 200, body: json };
    if (res.status === 403 || res.status === 400) return { kind: 'denied', status: res.status, body: json || {} };
    return { kind: 'unreachable', status: res.status, body: json || {} };
  } catch {
    return { kind: 'unreachable', status: 0, body: {} };
  } finally {
    clearTimeout(timer);
  }
}

function acceptReceipt(db: Database.Database, payload: LicensePayload, fp: string, receipt: unknown): void {
  const r = verifyReceipt(String(receipt));
  if (r.lic_id !== payload.lic_id || r.fp !== fp) throw new LicenseError('Activation service returned a receipt for a different license or computer', 502);
  metaSet(db, 'device_receipt', String(receipt).trim());
  db.prepare("DELETE FROM license_meta WHERE key = 'online_denied'").run();
}

/** Activates any key. Online keys bind this PC through the activation service; fingerprint keys stay offline. */
export async function activateLicenseOnline(db: Database.Database, token: string, fetchImpl?: FetchLike): Promise<LicenseState> {
  const payload = verifyToken(token);
  if (payload.activation !== 'online') return activateLicense(db, token);
  const fp = deviceFingerprint(db);
  assertNotExpired(db, payload);
  const reply = await callService('/v1/activate', { key: token.trim(), fingerprint: fp, app_version: process.env.npm_package_version || null }, fetchImpl);
  if (reply.kind === 'error' || reply.kind === 'denied') {
    const message = reply.body?.error || 'Activation was refused';
    logEvent(db, 'activate_rejected_online', payload.lic_id, String(reply.body?.code || reply.status));
    throw new LicenseError(message, reply.kind === 'error' ? reply.status : 403);
  }
  db.prepare("DELETE FROM license_meta WHERE key IN ('device_receipt','online_denied')").run();
  if (reply.kind === 'ok') {
    acceptReceipt(db, payload, fp, reply.body.receipt);
    storeActivation(db, token.trim(), payload, fp, `online type=${payload.type} customer=${payload.customer} devices=${reply.body.devices_used}/${reply.body.max_devices}`);
  } else {
    // No internet: run in the activation grace window and retry in the background.
    storeActivation(db, token.trim(), payload, fp, `pending online activation customer=${payload.customer}`);
  }
  return getLicenseState(db);
}

/** Background job: finish a pending activation, or re-check a receipt that is due. Never throws; offline is silent. */
export async function licenseOnlineMaintenance(db: Database.Database, fetchImpl?: FetchLike): Promise<void> {
  try {
    const activation = activeActivation(db);
    if (!activation) return;
    const payload = verifyToken(activation.token);
    if (payload.activation !== 'online' || !licenseServerUrl()) return;
    const fp = deviceFingerprint(db);
    const receipt = currentReceipt(db, payload, fp);
    if (receipt && Date.now() < Date.parse(receipt.recheck_by)) return;
    const reply = await callService(receipt ? '/v1/check' : '/v1/activate', { key: activation.token, fingerprint: fp, app_version: process.env.npm_package_version || null }, fetchImpl);
    if (reply.kind === 'ok') {
      acceptReceipt(db, payload, fp, reply.body.receipt);
      logEvent(db, receipt ? 'recheck_ok' : 'activated_online', payload.lic_id, null);
    } else if (reply.kind === 'denied') {
      metaSet(db, 'online_denied', String(reply.body?.error || 'License refused by the activation service. Contact GULF CCTV.').slice(0, 300));
      logEvent(db, 'recheck_denied', payload.lic_id, String(reply.body?.code || reply.status));
    }
  } catch {
    // Swallow: maintenance must never break the app.
  }
}

let maintenanceTimer: ReturnType<typeof setInterval> | null = null;
export function startLicenseMaintenance(getDb: () => Database.Database): void {
  if (maintenanceTimer) return;
  const run = () => { try { void licenseOnlineMaintenance(getDb()); } catch { /* db not ready */ } };
  setTimeout(run, 30_000).unref?.();
  maintenanceTimer = setInterval(run, 6 * 60 * 60 * 1000);
  maintenanceTimer.unref?.();
}

export interface DeactivateResult { transfer_receipt: string; online_freed?: boolean; online_message?: string }

export async function deactivateLicenseOnline(db: Database.Database, fetchImpl?: FetchLike): Promise<DeactivateResult> {
  const activation = activeActivation(db);
  if (!activation) throw new LicenseError('No active license to deactivate', 404);
  const payload = verifyToken(activation.token);
  const fp = deviceFingerprint(db);
  let freed: boolean | undefined;
  let msg: string | undefined;
  if (payload.activation === 'online') {
    const reply = await callService('/v1/deactivate', { key: activation.token, fingerprint: fp }, fetchImpl);
    freed = reply.kind === 'ok';
    if (!freed) msg = 'Could not reach the activation service. This computer was deactivated here, but the slot is only freed after GULF CCTV removes it. Contact GULF CCTV.';
  }
  const out = deactivateLicense(db);
  db.prepare("DELETE FROM license_meta WHERE key IN ('device_receipt','online_denied')").run();
  return { ...out, online_freed: freed, online_message: msg };
}

export function deactivateLicense(db: Database.Database): { transfer_receipt: string } {
  const activation = activeActivation(db);
  if (!activation) throw new LicenseError('No active license to deactivate', 404);
  const payload = verifyToken(activation.token);
  const fp = deviceFingerprint(db);
  db.transaction(() => {
    db.prepare(
      "UPDATE license_activations SET status = 'deactivated', deactivated_at = ? WHERE status = 'active'",
    ).run(new Date().toISOString());
    logEvent(db, 'deactivated', payload.lic_id, null);
  })();
  // Offline transfer receipt is a local claim, NOT independently verifiable
  // revocation proof. The issuer must review it manually.
  let receiptKey = metaGet(db, 'receipt_key');
  if (!receiptKey) {
    receiptKey = crypto.randomBytes(32).toString('hex');
    metaSet(db, 'receipt_key', receiptKey);
  }
  const body = `${payload.lic_id}|${fp}|${new Date().toISOString()}`;
  const mac = crypto.createHmac('sha256', receiptKey).update(body).digest('hex');
  return { transfer_receipt: `GPLR1.${b64url(Buffer.from(body))}.${mac.slice(0, 24)}` };
}

export function moduleEnabled(db: Database.Database, module: string): boolean {
  const state = getLicenseState(db);
  if (!state.can_write) return false;
  if (state.status === 'trial') return true;
  if (!state.payload) return state.status !== 'expired';
  const mods = state.payload.modules;
  return mods.includes('*') || mods.includes(module);
}

export function requireActiveLicense(db: Database.Database): void {
  const state = getLicenseState(db);
  if (!state.can_write) {
    throw new LicenseError(state.message || 'License expired', 402);
  }
}
