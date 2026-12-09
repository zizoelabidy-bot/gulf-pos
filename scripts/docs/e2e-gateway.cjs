// Local end-to-end: demo POS (dist build) + the real relay code (order-gateway/src/core.mjs) behind a fetch shim.
const fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const demoDir = path.join(os.tmpdir(), 'gulf-e2e-' + Date.now()); fs.mkdirSync(demoDir, { recursive: true });
process.env.PORT = '3101'; process.env.KDS_PORT = '3102'; process.env.SERVER_APP_PORT = '3103';
process.env.JWT_SECRET = 'e2e-secret'; process.env.NODE_ENV = 'test'; process.env.FLO_WHATSAPP_SOCKET_DISABLED = '1';
process.env.FLO_AUTH_RATE_LIMIT_MAX = '10000'; process.env.FLO_SETTINGS_READ_RATE_LIMIT_MAX = '100000'; process.env.FLO_SETTINGS_WRITE_RATE_LIMIT_MAX = '10000';
const ol = Module._load;
Module._load = function (r) { if (r === 'electron') return { app: { isPackaged: true, getPath: () => demoDir, getVersion: () => '1.7.0' }, safeStorage: { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'mock', encryptString: (v) => Buffer.from(v.split('').reverse().join('')), decryptString: (v) => v.toString().split('').reverse().join('') } }; return ol.apply(this, arguments); };
(async () => {
  const { handle } = await import('../../order-gateway/src/core.mjs');
  const ADMIN = 'a'.repeat(40);
  const stores = new Map(), inbox = [], menus = new Map(), st = new Map(); let seq = 0;
  const store = {
    async getStore(id) { return stores.get(id) || null; }, async createStore(id, hash) { stores.set(id, { store_id: id, token_hash: hash, enabled: 1 }); },
    async pendingCount(id) { return inbox.filter(r => r.store_id === id && !r.acked).length; },
    async enqueue(id, s, h, b) { inbox.push({ id: ++seq, store_id: id, source: s, headers: h, body: b, acked: 0 }); return seq; },
    async pull(id, n) { return inbox.filter(r => r.store_id === id && !r.acked).slice(0, n); },
    async ack(id, ids) { let c = 0; for (const r of inbox) if (r.store_id === id && ids.includes(r.id) && !r.acked) { r.acked = 1; c++; } return c; },
    async putMenu(id, m) { menus.set(id, JSON.parse(m)); }, async getMenu(id) { return menus.get(id) || null; },
    async setStatus(id, ref, s) { st.set(id + '|' + ref, { status: s, updated_at: 'x' }); }, async getStatus(id, ref) { return st.get(id + '|' + ref) || null; },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (u, init) => String(u).startsWith('https://relay.test') ? handle(new Request(u, init), { ADMIN_TOKEN: ADMIN }, store) : realFetch(u, init);
  const rq = async (m, p, body, h = {}) => { const r = await fetch('https://relay.test' + p, { method: m, body: body ? JSON.stringify(body) : undefined, headers: h }); return { s: r.status, j: await r.json().catch(() => ({})) }; };

  const { initDatabase, getDatabase } = require('../../dist/main/db');
  const { startServer } = require('../../dist/main/server');
  const { startKdsServer } = require('../../dist/main/kds-server');
  const { seedBlueHarborCafe } = require('./seed-blue-harbor.cjs');
  initDatabase(); seedBlueHarborCafe(); await startServer(); await startKdsServer();
  const gw = require('../../dist/main/services/order-gateway');
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

  const c = await rq('POST', '/v1/admin/stores', { store_id: 'e2e-test-store', name: 'E2E' }, { authorization: 'Bearer ' + ADMIN });
  ok(c.s === 201, 'relay: store created');
  const cfg = gw.saveGatewayConfig({ baseUrl: 'https://relay.test', storeId: 'e2e-test-store', token: c.j.token, enabled: true, deliveryEnabled: true, deliveryFee: 0.5, minOrder: 2, restaurantName: 'Blue Harbor Cafe (demo)' });
  ok(cfg.ok, 'pos: config saved');
  ok((await gw.testGateway()).ok, 'pos: test connection');
  ok((await gw.publishMenu()).ok, 'pos: menu published');
  const menu = (await rq('GET', '/v1/shop/e2e-test-store/menu')).j;
  const items = (menu.categories || []).flatMap(x => x.items || []);
  ok(items.length > 0, 'relay: public menu has ' + items.length + ' items');
  const it = items[0];
  const o = await rq('POST', '/v1/shop/e2e-test-store/orders', { mode: 'delivery', items: [{ id: it.id, qty: 2 }], name: 'Test Customer', phone: '+96590000000', address: 'Block 1, Street 2 (demo)', note: 'e2e' });
  ok(o.s === 201, 'shop: order accepted ' + JSON.stringify(o.j));
  const p = await gw.pollOnce();
  ok(p.pulled === 1 && p.acked === 1, 'pos: pulled and acked ' + JSON.stringify(p));
  const db = getDatabase();
  const po = db.prepare("SELECT * FROM orders WHERE external_order_id = ?").get(o.j.ref);
  ok(!!po && Math.abs(po.total - o.j.total) < 0.0005, `pos order total ${po && po.total} equals customer total ${o.j.total}`);
  // Tax: with a per-store rate set, the website quote must match the POS total.
  gw.saveGatewayConfig({ taxRate: 5 });
  ok((await gw.publishMenu()).ok, 'pos: menu republished with tax rate');
  const mt = (await rq('GET', '/v1/shop/e2e-test-store/menu')).j;
  ok(mt.tax_rate === 5, 'relay: public menu carries tax rate');
  const ot = await rq('POST', '/v1/shop/e2e-test-store/orders', { mode: 'delivery', items: [{ id: it.id, qty: 2 }], name: 'Tax Customer', phone: '+96590000001', address: 'Block 1, Street 2 (demo)' });
  ok(ot.s === 201 && ot.j.tax > 0, 'shop: taxed order accepted ' + JSON.stringify(ot.j));
  await gw.pollOnce();
  const pt = db.prepare("SELECT * FROM orders WHERE external_order_id = ?").get(ot.j.ref);
  ok(!!pt && Math.abs(pt.total - ot.j.total) < 0.0005 && Math.abs(pt.tax_amount - ot.j.tax) < 0.0005, `tax matches: customer ${ot.j.total} (tax ${ot.j.tax}) = POS ${pt && pt.total} (tax ${pt && pt.tax_amount})`);
  gw.saveGatewayConfig({ taxRate: 0 });
  db.prepare("UPDATE orders SET status = 'ready' WHERE id = ?").run(po.id);
  ok((await gw.pushStatuses()) >= 1, 'pos: status pushed');
  const s2 = await rq('GET', `/v1/shop/e2e-test-store/orders/${o.j.ref}`);
  ok(s2.j.status === 'ready', 'customer sees status: ' + s2.j.status);
  ok((await rq('GET', '/v1/pos/pull', null, { authorization: 'Bearer wrong', 'x-store-id': 'e2e-test-store' })).s === 401, 'relay: wrong token refused');
  console.log('READY'); 
  if (process.argv.includes('--exit')) process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
