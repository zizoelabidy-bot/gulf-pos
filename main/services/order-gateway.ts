/**
 * GULF POS - order gateway client.
 *
 * The POS sits behind the restaurant's router, so aggregators and website
 * customers cannot reach it. A small public relay (order-gateway/) queues their
 * requests; this client pulls them over outbound HTTPS, verifies aggregator
 * signatures with the POS's own secrets, creates POS orders, publishes the menu
 * and reports order status back. Aggregator secrets never leave the POS.
 */
import { generateOrderNumber, getDatabase } from '../db';
import { encryptConfigValue, decryptConfigValue } from './aggregators/crypto';
import { ingestWebhook, logEvent } from './aggregators/service';
import { PLATFORM_KEYS } from './aggregators/adapters';

export const GATEWAY_PLATFORM = 'website';
const round3 = (n: number) => Math.round(n * 1000) / 1000;

interface ConfigRow {
  enabled: number; base_url: string | null; store_id: string | null; token_enc: string | null;
  accepting_orders: number; pickup_enabled: number; delivery_enabled: number;
  delivery_fee: number; tax_rate: number; min_order: number; restaurant_name: string | null;
  last_poll_at: string | null; last_menu_at: string | null; last_error: string | null;
}

export interface GatewayConfigView {
  enabled: boolean; baseUrl: string; storeId: string; tokenSet: boolean;
  acceptingOrders: boolean; pickupEnabled: boolean; deliveryEnabled: boolean;
  deliveryFee: number; taxRate: number; minOrder: number; restaurantName: string;
  lastPollAt: string | null; lastMenuAt: string | null; lastError: string | null;
  orderPageUrl: string | null;
}

function row(): ConfigRow {
  return getDatabase().prepare('SELECT * FROM order_gateway_config WHERE id = 1').get() as ConfigRow;
}

export function normalizeBaseUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  let u: URL;
  try { u = new URL(v.trim()); } catch { return null; }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return null;
  if (u.username || u.password || u.search || u.hash) return null;
  return u.origin;
}

export function getGatewayConfigView(): GatewayConfigView {
  const r = row();
  return {
    enabled: !!r.enabled, baseUrl: r.base_url ?? '', storeId: r.store_id ?? '', tokenSet: !!r.token_enc,
    acceptingOrders: !!r.accepting_orders, pickupEnabled: !!r.pickup_enabled, deliveryEnabled: !!r.delivery_enabled,
    deliveryFee: r.delivery_fee, taxRate: r.tax_rate ?? 0, minOrder: r.min_order, restaurantName: r.restaurant_name ?? '',
    lastPollAt: r.last_poll_at, lastMenuAt: r.last_menu_at, lastError: r.last_error,
    orderPageUrl: r.base_url && r.store_id ? `${r.base_url}/s/${r.store_id}` : null,
  };
}

export interface GatewayConfigInput {
  enabled?: boolean; baseUrl?: string; storeId?: string; token?: string;
  acceptingOrders?: boolean; pickupEnabled?: boolean; deliveryEnabled?: boolean;
  deliveryFee?: number; taxRate?: number; minOrder?: number; restaurantName?: string;
}

export function saveGatewayConfig(input: GatewayConfigInput): { ok: boolean; message: string } {
  const db = getDatabase();
  const cur = row();
  let baseUrl = cur.base_url;
  if (input.baseUrl !== undefined) {
    if (input.baseUrl === '') baseUrl = null;
    else {
      const n = normalizeBaseUrl(input.baseUrl);
      if (!n) return { ok: false, message: 'Gateway address must be an https:// address.' };
      baseUrl = n;
    }
  }
  let storeId = cur.store_id;
  if (input.storeId !== undefined) {
    const s = input.storeId.trim().toLowerCase();
    if (s && !/^[a-z0-9][a-z0-9-]{2,40}$/.test(s)) return { ok: false, message: 'Store ID: 3 to 41 characters, a-z, 0-9 and dash.' };
    storeId = s || null;
  }
  const money = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1000 ? round3(v) : d);
  const rate = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 30 ? Math.round(v * 100) / 100 : d);
  const tokenEnc = input.token ? encryptConfigValue(input.token.trim()) : cur.token_enc;
  const enabled = input.enabled ?? !!cur.enabled;
  if (enabled && (!baseUrl || !storeId || !tokenEnc)) return { ok: false, message: 'Gateway address, store ID and access token are required before enabling.' };
  db.prepare(
    `UPDATE order_gateway_config SET enabled = ?, base_url = ?, store_id = ?, token_enc = ?, accepting_orders = ?,
       pickup_enabled = ?, delivery_enabled = ?, delivery_fee = ?, tax_rate = ?, min_order = ?, restaurant_name = ?,
       last_error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = 1`
  ).run(
    enabled ? 1 : 0, baseUrl, storeId, tokenEnc, (input.acceptingOrders ?? !!cur.accepting_orders) ? 1 : 0,
    (input.pickupEnabled ?? !!cur.pickup_enabled) ? 1 : 0, (input.deliveryEnabled ?? !!cur.delivery_enabled) ? 1 : 0,
    money(input.deliveryFee, cur.delivery_fee), rate(input.taxRate, cur.tax_rate ?? 0), money(input.minOrder, cur.min_order),
    input.restaurantName !== undefined ? input.restaurantName.trim().slice(0, 80) || null : cur.restaurant_name,
  );
  return { ok: true, message: 'Saved' };
}

type FetchFn = typeof fetch;
let fetchImpl: FetchFn = (...a) => fetch(...a);
export function __setFetchForTests(f: FetchFn | null): void { fetchImpl = f ?? ((...a) => fetch(...a)); }

async function call(method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> {
  const r = row();
  const token = decryptConfigValue(r.token_enc);
  if (!r.base_url || !r.store_id || !token) throw new Error('Gateway is not configured');
  const res = await fetchImpl(`${r.base_url}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'x-store-id': r.store_id, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  let json: any = null;
  try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status, json };
}

function setError(msg: string | null): void {
  getDatabase().prepare('UPDATE order_gateway_config SET last_error = ? WHERE id = 1').run(msg);
}

const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

/** Menu published to the public order page. Only active products are listed. */
export function buildMenuSnapshot(): Record<string, unknown> {
  const db = getDatabase();
  const r = row();
  const cats = db.prepare(`SELECT id, name FROM categories WHERE COALESCE(is_active,1) = 1 ORDER BY COALESCE(sort_order,0), name`).all() as { id: string; name: string }[];
  const prods = db.prepare(`SELECT id, category_id, name, price, COALESCE(is_active,1) AS is_active FROM products WHERE COALESCE(is_active,1) = 1 ORDER BY COALESCE(sort_order,0), name`).all() as
    { id: string; category_id: string | null; name: string; price: number }[];
  const nm = (n: string) => (hasArabic(n) ? { name_en: '', name_ar: n } : { name_en: n, name_ar: '' });
  const categories = cats.map(c => ({
    ...nm(c.name),
    items: prods.filter(p => p.category_id === c.id).map(p => ({ id: p.id, ...nm(p.name), price: round3(p.price), available: true })),
  })).filter(c => c.items.length > 0);
  return {
    restaurant: r.restaurant_name || undefined,
    accepting_orders: !!r.accepting_orders,
    pickup: !!r.pickup_enabled,
    delivery: { enabled: !!r.delivery_enabled, fee: r.delivery_fee, min_order: r.min_order },
    // Per-store tax rate (percent of item prices). Default 0: Kuwait has no VAT in 2026.
    // The gateway quotes with this rate so the customer sees the same total the POS computes.
    tax_rate: r.tax_rate ?? 0,
    categories,
  };
}

export async function publishMenu(): Promise<{ ok: boolean; message: string }> {
  try {
    const snap = buildMenuSnapshot();
    const res = await call('PUT', '/v1/pos/menu', snap);
    if (res.status !== 200) { setError(`Menu publish failed (${res.status})`); return { ok: false, message: `Menu publish failed (${res.status})` }; }
    getDatabase().prepare('UPDATE order_gateway_config SET last_menu_at = CURRENT_TIMESTAMP, last_error = NULL WHERE id = 1').run();
    return { ok: true, message: 'Menu published' };
  } catch (e) {
    const m = e instanceof Error ? e.message : 'Network error';
    setError(m); return { ok: false, message: m };
  }
}

export async function testGateway(): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await call('GET', '/v1/pos/pull?limit=1');
    if (res.status === 200) { setError(null); return { ok: true, message: 'Connected' }; }
    if (res.status === 401) return { ok: false, message: 'Store ID or access token rejected' };
    return { ok: false, message: `Gateway answered ${res.status}` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Network error' };
  }
}

interface WebOrder {
  ref: string; mode: 'pickup' | 'delivery'; customer: { name: string; phone: string; address: string | null };
  note: string | null; lines: { id: string; name: string; qty: number; unit_fils: number }[]; fee_fils: number;
}

/** Create a POS order from a website order. Prices come from the POS product list, not from the gateway. */
export function ingestWebOrder(w: WebOrder): { ok: boolean; duplicate?: boolean; reason?: string; orderNumber?: string } {
  const db = getDatabase();
  if (!w || typeof w.ref !== 'string' || !/^[A-Za-z0-9]{3,20}$/.test(w.ref) || !Array.isArray(w.lines) || !w.lines.length) return { ok: false, reason: 'invalid' };
  const r = row();
  return db.transaction(() => {
    const existing = db.prepare('SELECT order_number FROM orders WHERE online_platform = ? AND external_order_id = ?').get(GATEWAY_PLATFORM, w.ref) as { order_number: string } | undefined;
    if (existing) return { ok: true, duplicate: true, orderNumber: existing.order_number };
    const items: { id: string; name: string; qty: number; price: number }[] = [];
    for (const l of w.lines) {
      if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 50) return { ok: false, reason: 'invalid' };
      const p = db.prepare('SELECT id, name, price FROM products WHERE id = ? AND COALESCE(is_active,1) = 1').get(l.id) as { id: string; name: string; price: number } | undefined;
      if (!p) return { ok: false, reason: 'unknown_product' };
      items.push({ id: p.id, name: p.name, qty: l.qty, price: round3(p.price) });
    }
    const delivery = w.mode === 'delivery';
    const fee = delivery ? round3(r.delivery_fee) : 0;
    const subtotal = round3(items.reduce((a, i) => a + round3(i.price * i.qty), 0));
    // Kuwait has no VAT or sales tax (2026); the per-store rate defaults to 0. Tax is added on top of item prices, not on the delivery fee.
    const taxRate = r.tax_rate ?? 0;
    const tax = round3(subtotal * taxRate / 100);
    const total = round3(subtotal + tax + fee);
    const cust = w.customer || { name: '', phone: '', address: null };
    const note = [
      'WEBSITE ORDER (cash)', delivery ? 'Delivery' : 'Pickup',
      `Customer: ${String(cust.name).slice(0, 80)}`, `Phone: ${String(cust.phone).slice(0, 20)}`,
      delivery && cust.address ? `Address: ${String(cust.address).slice(0, 300)}` : null,
      w.note ? `Note: ${String(w.note).slice(0, 300)}` : null,
    ].filter(Boolean).join(' | ');
    const orderNumber = generateOrderNumber();
    const info = db.prepare(
      `INSERT INTO orders (order_number, type, status, special_instructions, subtotal, tax_amount, total, online_platform, external_order_id)
       VALUES (?, 'online', 'pending', ?, ?, ?, ?, ?, ?)`
    ).run(orderNumber, note, subtotal, tax, total, GATEWAY_PLATFORM, w.ref);
    const orderId = Number(info.lastInsertRowid);
    const ins = db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, subtotal, tax_amount, total, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    );
    for (const i of items) { const t = round3(i.price * i.qty); const it = round3(t * taxRate / 100); ins.run(orderId, i.id, i.name, i.price, i.qty, t, it, round3(t + it)); }
    if (fee > 0) ins.run(orderId, 'fee:delivery', 'Delivery fee', fee, 1, fee, 0, fee);
    logEvent(GATEWAY_PLATFORM, 'order_received', w.ref, `POS order ${orderNumber}, ${items.length} lines, total ${total} KWD (tax ${tax}), cash`);
    return { ok: true, orderNumber };
  }).immediate();
}

interface InboxItem { id: number; source: string; headers: string; body: string }

/** One pull cycle. Items that fail for a transient reason (database error) stay queued. */
export async function pollOnce(): Promise<{ pulled: number; acked: number }> {
  const r = row();
  if (!r.enabled) return { pulled: 0, acked: 0 };
  const res = await call('GET', '/v1/pos/pull?limit=20');
  if (res.status !== 200) throw new Error(res.status === 401 ? 'Store ID or access token rejected' : `Gateway answered ${res.status}`);
  const items: InboxItem[] = Array.isArray(res.json?.items) ? res.json.items : [];
  const done: number[] = [];
  for (const it of items) {
    try {
      if (it.source === 'web') {
        const out = ingestWebOrder(JSON.parse(it.body));
        if (!out.ok) logEvent(GATEWAY_PLATFORM, 'order_rejected', null, `Website order refused: ${out.reason}`);
        done.push(it.id);
      } else if ((PLATFORM_KEYS as readonly string[]).includes(it.source)) {
        const headers: Record<string, string> = {};
        try { for (const [k, v] of Object.entries(JSON.parse(it.headers || '{}'))) if (typeof v === 'string') headers[k.toLowerCase()] = v; } catch { /* none */ }
        let payload: unknown = null;
        try { payload = JSON.parse(it.body); } catch { /* ingest logs unmapped */ }
        ingestWebhook(it.source, payload, headers, it.body);
        done.push(it.id);
      } else done.push(it.id);
    } catch (e) {
      logEvent(GATEWAY_PLATFORM, 'poll_item_error', null, e instanceof Error ? e.message.slice(0, 200) : 'error');
    }
  }
  if (done.length) await call('POST', '/v1/pos/ack', { ids: done });
  return { pulled: items.length, acked: done.length };
}

const STATUS_MAP: Record<string, string> = {
  pending: 'received', preparing: 'preparing', ready: 'ready', served: 'completed', completed: 'completed', cancelled: 'rejected',
};

/** Push website-order status changes so the customer can look up their order. */
export async function pushStatuses(): Promise<number> {
  const db = getDatabase();
  const rows = db.prepare(
    `SELECT o.external_order_id AS ref, o.status AS status, s.status AS sent
       FROM orders o LEFT JOIN order_gateway_status_sent s ON s.ref = o.external_order_id
      WHERE o.online_platform = ? AND o.created_at >= datetime('now', '-3 days')`
  ).all(GATEWAY_PLATFORM) as { ref: string; status: string; sent: string | null }[];
  let n = 0;
  for (const r of rows) {
    const mapped = STATUS_MAP[r.status];
    if (!mapped || mapped === r.sent) continue;
    const res = await call('POST', '/v1/pos/status', { ref: r.ref, status: mapped });
    if (res.status === 200) {
      db.prepare('INSERT INTO order_gateway_status_sent (ref, status) VALUES (?, ?) ON CONFLICT(ref) DO UPDATE SET status = excluded.status, sent_at = CURRENT_TIMESTAMP').run(r.ref, mapped);
      n++;
    }
  }
  return n;
}

let timer: NodeJS.Timeout | null = null;
let busy = false;
let cycles = 0;

export async function gatewayCycle(): Promise<void> {
  if (busy) return;
  const r = row();
  if (!r.enabled) return;
  busy = true;
  try {
    await pollOnce();
    await pushStatuses();
    cycles++;
    if (cycles === 1 || cycles % 60 === 0) await publishMenu(); // first cycle, then about every 5 minutes
    getDatabase().prepare('UPDATE order_gateway_config SET last_poll_at = CURRENT_TIMESTAMP, last_error = NULL WHERE id = 1').run();
  } catch (e) {
    setError(e instanceof Error ? e.message.slice(0, 200) : 'Network error');
  } finally { busy = false; }
}

export function startOrderGateway(): void {
  if (timer) return;
  timer = setInterval(() => { void gatewayCycle(); }, 5000);
  timer.unref?.();
}
export function stopOrderGateway(): void { if (timer) clearInterval(timer); timer = null; }
