import assert from 'node:assert/strict';
import { handle } from '../src/core.mjs';

const env = { ADMIN_TOKEN: 'a'.repeat(40) };
function mem() {
  const stores = new Map(), inbox = [], menus = new Map(), st = new Map(); let seq = 0;
  return {
    inbox,
    async getStore(id) { return stores.get(id) || null; },
    async createStore(id, hash) { stores.set(id, { store_id: id, token_hash: hash, enabled: 1 }); },
    async pendingCount(id) { return inbox.filter(r => r.store_id === id && !r.acked).length; },
    async enqueue(id, source, headers, body) { inbox.push({ id: ++seq, store_id: id, source, headers, body, acked: 0 }); return seq; },
    async pull(id, n) { return inbox.filter(r => r.store_id === id && !r.acked).slice(0, n); },
    async ack(id, ids) { let c = 0; for (const r of inbox) if (r.store_id === id && ids.includes(r.id) && !r.acked) { r.acked = 1; c++; } return c; },
    async putMenu(id, m) { menus.set(id, JSON.parse(m)); },
    async getMenu(id) { return menus.get(id) || null; },
    async setStatus(id, ref, s) { st.set(id + '|' + ref, { status: s, updated_at: 'x' }); },
    async getStatus(id, ref) { return st.get(id + '|' + ref) || null; },
  };
}
const s = mem();
const req = (method, path, body, headers = {}) => handle(new Request('https://g.test' + path, { method, body: body == null ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)), headers }), env, s);
const adm = { authorization: 'Bearer ' + env.ADMIN_TOKEN };

assert.equal((await req('POST', '/v1/admin/stores', { store_id: 'cafe-one' })).status, 401);
assert.equal((await req('POST', '/v1/admin/stores', { store_id: 'X!' }, adm)).status, 400);
let r = await req('POST', '/v1/admin/stores', { store_id: 'cafe-one', name: 'Cafe One' }, adm);
assert.equal(r.status, 201); const { token } = await r.json(); assert.ok(token.length >= 30);
assert.equal((await req('POST', '/v1/admin/stores', { store_id: 'cafe-one' }, adm)).status, 409);
const pos = { authorization: 'Bearer ' + token, 'x-store-id': 'cafe-one' };

// POS auth
assert.equal((await req('GET', '/v1/pos/pull')).status, 401);
assert.equal((await req('GET', '/v1/pos/pull', null, { authorization: 'Bearer nope', 'x-store-id': 'cafe-one' })).status, 401);
assert.equal((await req('GET', '/v1/pos/pull', null, pos)).status, 200);

// aggregator relay: raw body kept, unknown platform/store refused, secrets never needed
r = await req('POST', '/v1/hook/cafe-one/talabat', '{"order":1}', { 'content-type': 'application/json', 'x-signature': 'sig123', cookie: 'drop-me' });
assert.equal(r.status, 202);
assert.equal((await req('POST', '/v1/hook/cafe-one/nope', '{}')).status, 404);
assert.equal((await req('POST', '/v1/hook/ghost/talabat', '{}')).status, 404);
assert.equal((await req('POST', '/v1/hook/cafe-one/talabat', 'x'.repeat(300000))).status, 413);
let pulled = (await (await req('GET', '/v1/pos/pull', null, pos)).json()).items;
assert.equal(pulled.length, 1); assert.equal(pulled[0].body, '{"order":1}');
assert.ok(pulled[0].headers.includes('x-signature')); assert.ok(!pulled[0].headers.includes('cookie'));

// menu publish + public read
assert.equal((await req('GET', '/v1/shop/cafe-one/menu')).status, 404);
assert.equal((await req('PUT', '/v1/pos/menu', '{"x":1}', pos)).status, 400);
const menu = { restaurant: 'Cafe One', accepting_orders: true, pickup: true, delivery: { enabled: true, fee: 0.5, min_order: 2 },
  categories: [{ name_en: 'Drinks', name_ar: 'مشروبات', items: [
    { id: 'p1', name_en: 'Latte', name_ar: 'لاتيه', price: 1.25, available: true },
    { id: 'p2', name_en: 'Mocha', name_ar: 'موكا', price: 1.5, available: false }] }] };
assert.equal((await req('PUT', '/v1/pos/menu', menu, pos)).status, 200);
assert.equal((await req('GET', '/v1/shop/cafe-one/menu')).status, 200);

// web orders: server prices, never client prices
const good = { mode: 'pickup', name: 'Sara', phone: '+96599998888', items: [{ id: 'p1', qty: 2, price: 0.001 }] };
r = await req('POST', '/v1/shop/cafe-one/orders', good);
assert.equal(r.status, 201); const o = await r.json();
assert.equal(o.total, 2.5); assert.equal(o.payment, 'cash'); assert.match(o.ref, /^W[A-Z0-9]{4,}$/);
pulled = (await (await req('GET', '/v1/pos/pull?limit=10', null, pos)).json()).items;
const web = pulled.find(p => p.source === 'web'); const wo = JSON.parse(web.body);
assert.equal(wo.total_fils, 2500); assert.equal(wo.lines[0].unit_fils, 1250); assert.equal(wo.ref, o.ref);
// bad inputs
const bad = async (b, code) => { const x = await req('POST', '/v1/shop/cafe-one/orders', { ...good, ...b }); assert.ok(x.status >= 400 && x.status < 500, JSON.stringify(b)); if (code) assert.equal((await x.json()).code, code); };
await bad({ items: [{ id: 'p2', qty: 1 }] }, 'unavailable');
await bad({ items: [{ id: 'zz', qty: 1 }] }, 'items');
await bad({ items: [{ id: 'p1', qty: 0 }] });
await bad({ items: [{ id: 'p1', qty: 1.5 }] });
await bad({ items: [] });
await bad({ name: '' });
await bad({ phone: 'abc' });
await bad({ mode: 'delivery', address: '' });
await bad({ mode: 'delivery', address: 'Block 3, Street 4', items: [{ id: 'p1', qty: 1 }] }, 'min_order');
r = await req('POST', '/v1/shop/cafe-one/orders', { ...good, mode: 'delivery', address: 'Block 3, Street 4, House 5', items: [{ id: 'p1', qty: 2 }] });
assert.equal(r.status, 201); assert.equal((await r.json()).total, 3.0, 'fee 0.500 added');
// tax: % of item prices, published with the menu; never on the delivery fee
await req('PUT', '/v1/pos/menu', { ...menu, tax_rate: 5 }, pos);
r = await req('POST', '/v1/shop/cafe-one/orders', { ...good, items: [{ id: 'p1', qty: 2 }] });
assert.equal(r.status, 201); let tj = await r.json();
assert.equal(tj.subtotal, 2.5); assert.equal(tj.tax, 0.125); assert.equal(tj.fee, 0); assert.equal(tj.total, 2.625);
pulled = (await (await req('GET', '/v1/pos/pull?limit=10', null, pos)).json()).items;
const wot = JSON.parse(pulled[pulled.length - 1].body);
assert.equal(wot.tax_fils, 125); assert.equal(wot.total_fils, 2625);
r = await req('POST', '/v1/shop/cafe-one/orders', { ...good, mode: 'delivery', address: 'Block 3, Street 4, House 5', items: [{ id: 'p1', qty: 2 }] });
tj = await r.json();
assert.equal(tj.tax, 0.125, 'tax on items only'); assert.equal(tj.fee, 0.5); assert.equal(tj.total, 3.125, 'items + tax + fee');
await req('PUT', '/v1/pos/menu', { ...menu, tax_rate: 45 }, pos);
r = await req('POST', '/v1/shop/cafe-one/orders', good);
assert.equal((await r.json()).tax, 0, 'rate above 30 ignored, quote stays tax-free');
await req('PUT', '/v1/pos/menu', { ...menu, tax_rate: 'abc' }, pos);
r = await req('POST', '/v1/shop/cafe-one/orders', good);
assert.equal((await r.json()).tax, 0, 'non-numeric rate ignored');
await req('PUT', '/v1/pos/menu', menu, pos);
assert.equal((await req('POST', '/v1/shop/cafe-one/orders', '{not json')).status, 400);
// closed shop
await req('PUT', '/v1/pos/menu', { ...menu, accepting_orders: false }, pos);
await bad({}, 'closed');
await req('PUT', '/v1/pos/menu', menu, pos);

// ack + status
const ids = (await (await req('GET', '/v1/pos/pull', null, pos)).json()).items.map(i => i.id);
assert.equal((await (await req('POST', '/v1/pos/ack', { ids }, pos)).json()).acked, ids.length);
assert.equal((await (await req('GET', '/v1/pos/pull', null, pos)).json()).items.length, 0);
assert.equal((await req('POST', '/v1/pos/status', { ref: o.ref, status: 'ready' }, pos)).status, 200);
assert.equal((await req('POST', '/v1/pos/status', { ref: o.ref, status: 'weird' }, pos)).status, 400);
assert.equal((await (await req('GET', `/v1/shop/cafe-one/orders/${o.ref}`)).json()).status, 'ready');
assert.equal((await req('GET', '/v1/shop/cafe-one/orders/NOPE123')).status, 404);
// queue cap
for (let i = 0; i < 500; i++) s.inbox.push({ id: 9000 + i, store_id: 'cafe-one', source: 'x', body: '{}', acked: 0 });
assert.equal((await req('POST', '/v1/hook/cafe-one/talabat', '{}')).status, 503);
// store isolation
await req('POST', '/v1/admin/stores', { store_id: 'cafe-two' }, adm);
assert.equal((await req('GET', '/v1/pos/pull', null, { authorization: 'Bearer ' + token, 'x-store-id': 'cafe-two' })).status, 401, 'token is per store');
console.log('order-gateway: all tests passed');
