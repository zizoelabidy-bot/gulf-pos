// GULF POS order gateway. A thin public relay: the POS runs behind the
// restaurant's router, so aggregators and website customers cannot reach it.
// The gateway queues raw requests; the POS pulls them over outbound HTTPS,
// verifies platform signatures with its own secrets, and pushes status back.
// The gateway never holds aggregator secrets, payment data or card numbers.

export const MAX_BODY = 256 * 1024;
export const MAX_PENDING = 500;
export const PLATFORMS = new Set(['talabat', 'keeta', 'deliveroo', 'jahez']);

const enc = new TextEncoder();
export const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function sha256(s) { return b64url(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
function ctEq(a, b) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const json = (status, obj, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };

const STORE_RE = /^[a-z0-9][a-z0-9-]{2,40}$/;

/** Recompute the order from the published menu. Never trust client prices. Amounts in fils (1 KWD = 1000). */
export function priceWebOrder(menu, input) {
  if (!menu || menu.accepting_orders === false) return { error: 'closed', message: 'Online ordering is closed right now.' };
  const byId = new Map();
  for (const c of menu.categories || []) for (const it of c.items || []) byId.set(String(it.id), it);
  const lines = [];
  let subtotal = 0;
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 60) return { error: 'items', message: 'Add at least one item.' };
  for (const l of input.items) {
    const it = byId.get(String(l && l.id));
    const qty = Number(l && l.qty);
    if (!it || !Number.isInteger(qty) || qty < 1 || qty > 50) return { error: 'items', message: 'Invalid item.' };
    if (it.available === false) return { error: 'unavailable', message: `${it.name_en || it.name_ar || it.id} is not available.` };
    const fils = Math.round(Number(it.price) * 1000);
    if (!Number.isFinite(fils) || fils < 0) return { error: 'items', message: 'Invalid menu price.' };
    subtotal += fils * qty;
    lines.push({ id: String(it.id), name: it.name_en || it.name_ar || String(it.id), qty, unit_fils: fils });
  }
  const mode = input.mode === 'delivery' ? 'delivery' : 'pickup';
  const d = menu.delivery || {};
  let fee = 0;
  if (mode === 'delivery') {
    if (!d.enabled) return { error: 'mode', message: 'Delivery is not offered.' };
    fee = Math.round(Number(d.fee || 0) * 1000);
    if (d.min_order && subtotal < Math.round(Number(d.min_order) * 1000)) return { error: 'min_order', message: `Minimum order is ${Number(d.min_order).toFixed(3)} KWD.` };
  } else if (menu.pickup === false) return { error: 'mode', message: 'Pickup is not offered.' };
  // Kuwait has no VAT in 2026, so the published rate defaults to 0. When the POS
  // publishes a per-store rate, tax is a % of item prices, never of the delivery fee.
  const rawRate = Number(menu.tax_rate);
  const taxRate = Number.isFinite(rawRate) && rawRate > 0 && rawRate <= 30 ? rawRate : 0;
  const tax = Math.round(subtotal * taxRate / 100);
  return { lines, subtotal_fils: subtotal, tax_fils: tax, fee_fils: fee, total_fils: subtotal + tax + fee, mode };
}

function cleanText(v, max) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : ''; }

export async function handle(request, env, store) {
  const url = new URL(request.url);
  const path = url.pathname;
  const m = request.method;
  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    if (m === 'GET' && path === '/v1/health') return json(200, { ok: true });

    // ---- admin: create store, returns the POS token once ----
    if (m === 'POST' && path === '/v1/admin/stores') {
      if (!adminOk(request, env)) return json(401, { error: 'Unauthorized' });
      const b = await readJson(request);
      const id = String(b.store_id || '').toLowerCase();
      if (!STORE_RE.test(id)) return json(400, { error: 'store_id must be 3-41 chars: a-z, 0-9, dash' });
      if (await store.getStore(id)) return json(409, { error: 'Store already exists' });
      const raw = crypto.getRandomValues(new Uint8Array(24));
      const token = b64url(raw);
      await store.createStore(id, await sha256(token), cleanText(b.name, 80));
      return json(201, { store_id: id, token });
    }

    // ---- public: aggregator webhook relay ----
    let mm = path.match(/^\/v1\/hook\/([a-z0-9-]+)\/([a-z]+)$/);
    if (m === 'POST' && mm) {
      const [, storeId, platform] = mm;
      if (!PLATFORMS.has(platform)) return json(404, { error: 'Unknown platform' });
      const s = await store.getStore(storeId);
      if (!s || !s.enabled) return json(404, { error: 'Unknown store' });
      const body = await request.text();
      if (body.length > MAX_BODY) return json(413, { error: 'Too large' });
      if (await store.pendingCount(storeId) >= MAX_PENDING) return json(503, { error: 'Busy' });
      const keep = {};
      for (const [k, v] of request.headers) {
        const lk = k.toLowerCase();
        if (lk === 'content-type' || lk.startsWith('x-') || lk === 'authorization' || lk === 'signature') keep[lk] = v;
      }
      const id = await store.enqueue(storeId, platform, JSON.stringify(keep), body);
      return json(202, { queued: true, id });
    }

    // ---- public: website ordering ----
    mm = path.match(/^\/v1\/shop\/([a-z0-9-]+)\/menu$/);
    if (m === 'GET' && mm) {
      const s = await store.getStore(mm[1]);
      if (!s || !s.enabled) return json(404, { error: 'Unknown store' }, CORS);
      const menu = await store.getMenu(mm[1]);
      if (!menu) return json(404, { error: 'Menu not published yet' }, CORS);
      return json(200, menu, { ...CORS, 'cache-control': 'public, max-age=30' });
    }
    mm = path.match(/^\/v1\/shop\/([a-z0-9-]+)\/orders$/);
    if (m === 'POST' && mm) {
      const storeId = mm[1];
      const s = await store.getStore(storeId);
      if (!s || !s.enabled) return json(404, { error: 'Unknown store' }, CORS);
      const b = await readJson(request);
      const name = cleanText(b.name, 80);
      const phone = cleanText(b.phone, 20).replace(/[^\d+]/g, '');
      if (name.length < 2) return json(400, { error: 'Enter your name.' }, CORS);
      if (!/^\+?\d{7,15}$/.test(phone)) return json(400, { error: 'Enter a valid phone number.' }, CORS);
      const menu = await store.getMenu(storeId);
      const priced = priceWebOrder(menu, b);
      if (priced.error) return json(422, { error: priced.message, code: priced.error }, CORS);
      const address = cleanText(b.address, 300);
      if (priced.mode === 'delivery' && address.length < 5) return json(400, { error: 'Enter the delivery address.' }, CORS);
      if (await store.pendingCount(storeId) >= MAX_PENDING) return json(503, { error: 'Busy, try again shortly.' }, CORS);
      const ref = 'W' + b64url(crypto.getRandomValues(new Uint8Array(5))).replace(/[-_]/g, 'x').toUpperCase();
      const order = {
        ref, mode: priced.mode, payment: 'cash', currency: 'KWD',
        customer: { name, phone, address: priced.mode === 'delivery' ? address : null },
        note: cleanText(b.note, 300) || null,
        lines: priced.lines, subtotal_fils: priced.subtotal_fils, tax_fils: priced.tax_fils, fee_fils: priced.fee_fils, total_fils: priced.total_fils,
      };
      await store.enqueue(storeId, 'web', '{}', JSON.stringify(order));
      await store.setStatus(storeId, ref, 'received');
      return json(201, { ref, subtotal: priced.subtotal_fils / 1000, tax: priced.tax_fils / 1000, fee: priced.fee_fils / 1000, total: priced.total_fils / 1000, payment: 'cash', status: 'received' }, CORS);
    }
    mm = path.match(/^\/v1\/shop\/([a-z0-9-]+)\/orders\/([A-Za-z0-9]+)$/);
    if (m === 'GET' && mm) {
      const st = await store.getStatus(mm[1], mm[2]);
      if (!st) return json(404, { error: 'Unknown order' }, CORS);
      return json(200, { ref: mm[2], status: st.status, updated_at: st.updated_at }, CORS);
    }

    // ---- POS (store token) ----
    if (path.startsWith('/v1/pos/')) {
      const storeId = request.headers.get('x-store-id') || '';
      const tok = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
      const s = storeId ? await store.getStore(storeId) : null;
      if (!s || !s.enabled || !tok || !ctEq(await sha256(tok), s.token_hash)) return json(401, { error: 'Unauthorized' });
      if (m === 'GET' && path === '/v1/pos/pull') {
        const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
        return json(200, { items: await store.pull(storeId, limit) });
      }
      if (m === 'POST' && path === '/v1/pos/ack') {
        const b = await readJson(request);
        const ids = Array.isArray(b.ids) ? b.ids.filter(Number.isInteger).slice(0, 100) : [];
        return json(200, { acked: await store.ack(storeId, ids) });
      }
      if (m === 'PUT' && path === '/v1/pos/menu') {
        const text = await request.text();
        if (text.length > MAX_BODY) return json(413, { error: 'Too large' });
        let menu; try { menu = JSON.parse(text); } catch { return json(400, { error: 'Invalid JSON' }); }
        if (!menu || !Array.isArray(menu.categories)) return json(400, { error: 'categories required' });
        await store.putMenu(storeId, JSON.stringify(menu));
        return json(200, { ok: true });
      }
      if (m === 'POST' && path === '/v1/pos/status') {
        const b = await readJson(request);
        if (!/^[A-Za-z0-9]{3,20}$/.test(String(b.ref || '')) || !['received', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'completed', 'rejected'].includes(b.status)) return json(400, { error: 'ref and valid status required' });
        await store.setStatus(storeId, b.ref, b.status);
        return json(200, { ok: true });
      }
    }
    return json(404, { error: 'Not found' });
  } catch (e) {
    if (e && e.code === 'bad_json') return json(400, { error: 'Invalid JSON' }, CORS);
    return json(500, { error: 'Server error' });
  }
}

function adminOk(request, env) {
  const tok = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  return !!env.ADMIN_TOKEN && env.ADMIN_TOKEN.length >= 24 && ctEq(tok, env.ADMIN_TOKEN);
}
async function readJson(request) {
  const t = await request.text();
  if (t.length > MAX_BODY) { const e = new Error('big'); e.code = 'bad_json'; throw e; }
  try { const v = JSON.parse(t || '{}'); return v && typeof v === 'object' ? v : {}; } catch { const e = new Error('bad'); e.code = 'bad_json'; throw e; }
}
