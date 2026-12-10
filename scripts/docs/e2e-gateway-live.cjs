// LIVE end-to-end smoke test: demo POS (dist build) against the DEPLOYED relay.
// Unlike e2e-gateway.cjs (which shims the relay in-process), this talks to the real
// Cloudflare Worker + D1. It creates a throwaway demo store, publishes the Al Safina
// demo menu, places cash orders (incl. the tax path), pulls/acks them into the POS,
// and pushes a status back. All data is fictional demo data.
//
// Usage (never prints the admin token):
//   GULF_ADMIN_TOKEN_FILE=/path/to/token-file node scripts/docs/e2e-gateway-live.cjs --exit
// Optional: GULF_RELAY_URL overrides https://gulfpos-orders.gulfteccctv.workers.dev
const fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const BASE = process.env.GULF_RELAY_URL || 'https://gulfpos-orders.gulfteccctv.workers.dev';
const tokenFile = process.env.GULF_ADMIN_TOKEN_FILE;
if (!tokenFile) { console.error('GULF_ADMIN_TOKEN_FILE is required'); process.exit(2); }
const ADMIN = fs.readFileSync(tokenFile, 'utf8').trim();
const demoDir = path.join(os.tmpdir(), 'gulf-e2e-live-' + Date.now()); fs.mkdirSync(demoDir, { recursive: true });
process.env.PORT = '3201'; process.env.KDS_PORT = '3202'; process.env.SERVER_APP_PORT = '3203';
process.env.JWT_SECRET = 'e2e-live-secret'; process.env.NODE_ENV = 'test'; process.env.FLO_WHATSAPP_SOCKET_DISABLED = '1';
process.env.FLO_AUTH_RATE_LIMIT_MAX = '10000'; process.env.FLO_SETTINGS_READ_RATE_LIMIT_MAX = '100000'; process.env.FLO_SETTINGS_WRITE_RATE_LIMIT_MAX = '10000';
const ol = Module._load;
Module._load = function (r) { if (r === 'electron') return { app: { isPackaged: true, getPath: () => demoDir, getVersion: () => '1.7.1' }, safeStorage: { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'mock', encryptString: (v) => Buffer.from(v.split('').reverse().join('')), decryptString: (v) => v.toString().split('').reverse().join('') } }; return ol.apply(this, arguments); };
(async () => {
  const rq = async (m, p, body, h = {}) => { const r = await fetch(BASE + p, { method: m, body: body ? JSON.stringify(body) : undefined, headers: h }); return { s: r.status, j: await r.json().catch(() => ({})) }; };

  const { initDatabase, getDatabase } = require('../../dist/main/db');
  const { startServer } = require('../../dist/main/server');
  const { startKdsServer } = require('../../dist/main/kds-server');
  const { seedGulfDemoRestaurant } = require('../demo/seed-gulf-demo.cjs');
  initDatabase(); seedGulfDemoRestaurant(getDatabase()); await startServer(); await startKdsServer();
  const gw = require('../../dist/main/services/order-gateway');
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

  const storeId = 'demo-e2e-' + Date.now();
  const c = await rq('POST', '/v1/admin/stores', { store_id: storeId, name: 'Al Safina (live e2e demo)' }, { authorization: 'Bearer ' + ADMIN });
  ok(c.s === 201 && !!c.j.token, 'relay: live store created ' + storeId);
  const cfg = gw.saveGatewayConfig({ baseUrl: BASE, storeId, token: c.j.token, enabled: true, deliveryEnabled: true, deliveryFee: 0.5, minOrder: 0.5, restaurantName: 'Al Safina (live e2e demo)' });
  ok(cfg.ok, 'pos: config saved');
  ok((await gw.testGateway()).ok, 'pos: test connection to live relay');
  ok((await gw.publishMenu()).ok, 'pos: menu published to live relay');
  const menu = (await rq('GET', '/v1/shop/' + storeId + '/menu')).j;
  const items = (menu.categories || []).flatMap(x => x.items || []);
  ok(items.length > 0, 'relay: public menu has ' + items.length + ' items');
  const it = items[0];
  const o = await rq('POST', '/v1/shop/' + storeId + '/orders', { mode: 'delivery', items: [{ id: it.id, qty: 2 }], name: 'Test Customer (demo)', phone: '+96590000000', address: 'Block 1, Street 2 (demo)', note: 'live e2e' });
  ok(o.s === 201, 'shop: order accepted ' + JSON.stringify(o.j));
  const p = await gw.pollOnce();
  ok(p.pulled === 1 && p.acked === 1, 'pos: pulled and acked ' + JSON.stringify(p));
  const db = getDatabase();
  const po = db.prepare('SELECT * FROM orders WHERE external_order_id = ?').get(o.j.ref);
  ok(!!po && Math.abs(po.total - o.j.total) < 0.0005, `pos order total ${po && po.total} equals customer total ${o.j.total}`);
  // Tax path: with a per-store rate set, the website quote must match the POS total.
  gw.saveGatewayConfig({ taxRate: 5 });
  ok((await gw.publishMenu()).ok, 'pos: menu republished with tax rate');
  const mt = (await rq('GET', '/v1/shop/' + storeId + '/menu')).j;
  ok(mt.tax_rate === 5, 'relay: public menu carries tax rate');
  const ot = await rq('POST', '/v1/shop/' + storeId + '/orders', { mode: 'delivery', items: [{ id: it.id, qty: 2 }], name: 'Tax Customer (demo)', phone: '+96590000001', address: 'Block 1, Street 2 (demo)' });
  ok(ot.s === 201 && ot.j.tax > 0, 'shop: taxed order accepted ' + JSON.stringify(ot.j));
  await gw.pollOnce();
  const pt = db.prepare('SELECT * FROM orders WHERE external_order_id = ?').get(ot.j.ref);
  ok(!!pt && Math.abs(pt.total - ot.j.total) < 0.0005 && Math.abs(pt.tax_amount - ot.j.tax) < 0.0005, `tax matches: customer ${ot.j.total} (tax ${ot.j.tax}) = POS ${pt && pt.total} (tax ${pt && pt.tax_amount})`);
  // Leave the throwaway store clean: tax back to 0 and menu republished.
  gw.saveGatewayConfig({ taxRate: 0 });
  ok((await gw.publishMenu()).ok, 'pos: menu republished with tax reset to 0');
  db.prepare("UPDATE orders SET status = 'ready' WHERE id = ?").run(po.id);
  ok((await gw.pushStatuses()) >= 1, 'pos: status pushed');
  const s2 = await rq('GET', `/v1/shop/${storeId}/orders/${o.j.ref}`);
  ok(s2.j.status === 'ready', 'customer sees status: ' + s2.j.status);
  ok((await rq('GET', '/v1/pos/pull', null, { authorization: 'Bearer wrong', 'x-store-id': storeId })).s === 401, 'relay: wrong token refused');
  console.log('LIVE E2E DONE store=' + storeId);
  if (process.argv.includes('--exit')) process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
