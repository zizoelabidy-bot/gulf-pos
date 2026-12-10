/**
 * Order gateway client: migration 132, config (https only, token encrypted and
 * write-only), menu snapshot, pull -> POS orders (website + aggregator relay),
 * POS-side pricing, dedupe, transient failure stays queued, status push.
 *
 * Usage: node tests/run-electron-node-test.cjs tests/order-gateway.test.ts
 */
const Module = require('module');
const originalLoad = Module._load;
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gulf-gateway-'));
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === 'electron')
    return { app: { isPackaged: true, getPath: () => testDir, getVersion: () => 'test' },
      safeStorage: {
        isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'mock',
        encryptString: (v: string) => Buffer.from(v.split('').reverse().join('')),
        decryptString: (v: Buffer) => v.toString().split('').reverse().join(''),
      } };
  return originalLoad.apply(this, arguments as any);
};
const { initDatabase, getDatabase, closeDatabase, MIGRATIONS } = require('../main/db');
const gw = require('../main/services/order-gateway');
const agg = require('../main/services/aggregators/service');
const { assertOrThrow, assertEqualOrThrow, getResults, resetCounters } = require('./helpers/test-setup');

resetCounters();
initDatabase();
const db = getDatabase();
db.exec("INSERT OR IGNORE INTO settings (key, value) VALUES ('country', 'KW'), ('currency', 'KWD')");
assertEqualOrThrow(MIGRATIONS[MIGRATIONS.length - 1].version, 133, 'migration 133 is last');
db.exec(`INSERT INTO categories (id, name, sort_order) VALUES ('c1', 'Coffee', 1), ('c2', 'مخبوزات', 2)`);
db.exec(`INSERT INTO products (id, category_id, name, price, sort_order) VALUES
  ('p1','c1','Latte',1.25,1), ('p2','c1','Spanish Latte',1.5,2), ('p3','c2','Croissant',0.9,1)`);
db.exec(`INSERT INTO products (id, category_id, name, price, is_active) VALUES ('p9','c1','Hidden',9,0)`);

// config validation
assertOrThrow(!gw.saveGatewayConfig({ baseUrl: 'http://evil.example' }).ok, 'plain http refused');
assertOrThrow(!gw.saveGatewayConfig({ baseUrl: 'https://u:p@x.example' }).ok, 'credentials in url refused');
assertOrThrow(!gw.saveGatewayConfig({ enabled: true }).ok, 'cannot enable without address, store and token');
assertOrThrow(!gw.saveGatewayConfig({ storeId: 'A!' }).ok, 'bad store id refused');
assertOrThrow(gw.saveGatewayConfig({ baseUrl: 'https://gw.test/', storeId: 'cafe-one', token: 'TOKEN-SECRET-123', enabled: true, deliveryEnabled: true, deliveryFee: 0.5, minOrder: 2, restaurantName: 'Cafe One' }).ok, 'valid config saved');
const view = gw.getGatewayConfigView();
assertOrThrow(view.tokenSet === true && !JSON.stringify(view).includes('TOKEN-SECRET-123'), 'token write-only in views');
assertEqualOrThrow(view.orderPageUrl, 'https://gw.test/s/cafe-one', 'order page url');
assertOrThrow(db.prepare('SELECT token_enc FROM order_gateway_config').get().token_enc.startsWith('enc1.'), 'token encrypted at rest');

// menu snapshot
const snap: any = gw.buildMenuSnapshot();
assertEqualOrThrow(snap.categories.length, 2, 'two categories');
assertEqualOrThrow(snap.categories[0].items.length, 2, 'inactive product not published');
assertEqualOrThrow(snap.categories[1].name_ar, 'مخبوزات', 'arabic name goes to name_ar');
assertEqualOrThrow(snap.delivery.fee, 0.5, 'delivery fee published');
assertEqualOrThrow(snap.tax_rate, 0, 'tax rate published (default 0: no VAT in Kuwait)');

// mock gateway
const calls: any[] = [];
let queue: any[] = [];
let failAck = false;
gw.__setFetchForTests(async (url: string, init: any) => {
  const u = new URL(url);
  calls.push({ method: init.method, path: u.pathname, auth: init.headers.authorization, store: init.headers['x-store-id'], body: init.body ? JSON.parse(init.body) : null });
  const reply = (status: number, j: unknown) => ({ status, json: async () => j });
  if (u.pathname === '/v1/pos/pull') return reply(200, { items: queue });
  if (u.pathname === '/v1/pos/ack') { if (failAck) return reply(500, {}); queue = queue.filter(q => !JSON.parse(init.body).ids.includes(q.id)); return reply(200, { acked: 1 }); }
  return reply(200, { ok: true });
});
(async () => {
  assertOrThrow((await gw.publishMenu()).ok, 'menu publishes');
  const put = calls.find(c => c.path === '/v1/pos/menu');
  assertOrThrow(put.method === 'PUT' && put.auth === 'Bearer TOKEN-SECRET-123' && put.store === 'cafe-one', 'menu publish uses store id and bearer token');

  const web = (ref: string, over: any = {}) => ({ ref, mode: 'pickup', payment: 'cash', customer: { name: 'Sara', phone: '+96599998888', address: null }, note: 'extra hot',
    lines: [{ id: 'p1', name: 'Latte', qty: 2, unit_fils: 1 }, { id: 'p3', name: 'x', qty: 1, unit_fils: 1 }], fee_fils: 0, ...over });
  queue = [
    { id: 1, source: 'web', headers: '{}', body: JSON.stringify(web('WABC123')) },
    { id: 2, source: 'web', headers: '{}', body: JSON.stringify(web('WABC123')) },
    { id: 3, source: 'web', headers: '{}', body: JSON.stringify(web('WDEL456', { mode: 'delivery', customer: { name: 'Omar', phone: '+96511112222', address: 'Block 3, St 4' } })) },
    { id: 4, source: 'web', headers: '{}', body: JSON.stringify(web('WBAD789', { lines: [{ id: 'nope', name: 'x', qty: 1, unit_fils: 1 }] })) },
    { id: 5, source: 'web', headers: '{}', body: JSON.stringify(web('WBAD790', { lines: [{ id: 'p1', name: 'x', qty: 0, unit_fils: 1 }] })) },
    { id: 6, source: 'talabat', headers: '{"webhookhmacauth":"bad"}', body: '{"order":{}}' },
    { id: 7, source: 'unknown', headers: '{}', body: '{}' },
  ];
  const out = await gw.pollOnce();
  assertEqualOrThrow(out.pulled, 7, 'pulled seven');
  assertEqualOrThrow(out.acked, 7, 'all handled items acked (bad ones are dropped and logged)');
  const o1 = db.prepare("SELECT * FROM orders WHERE external_order_id = 'WABC123'").get();
  assertEqualOrThrow(o1.online_platform, 'website', 'website platform tag');
  assertEqualOrThrow(o1.total, 3.4, 'priced from POS products (2 x 1.250 + 0.900), gateway unit_fils ignored');
  assertEqualOrThrow(db.prepare("SELECT COUNT(*) AS c FROM orders WHERE external_order_id = 'WABC123'").get().c, 1, 'duplicate delivery makes one order');
  assertOrThrow(o1.special_instructions.includes('WEBSITE ORDER (cash)') && o1.special_instructions.includes('+96599998888'), 'note carries customer and cash marker');
  const o2 = db.prepare("SELECT * FROM orders WHERE external_order_id = 'WDEL456'").get();
  assertEqualOrThrow(o2.total, 3.9, 'delivery fee added from POS config');
  const feeLine = db.prepare("SELECT * FROM order_items WHERE order_id = ? AND product_id = 'fee:delivery'").get(o2.id);
  assertEqualOrThrow(feeLine.total, 0.5, 'delivery fee line');
  assertEqualOrThrow(o1.tax_amount, 0, 'default tax rate is 0 (no VAT in Kuwait)');
  assertOrThrow(gw.saveGatewayConfig({ taxRate: 5 }).ok, 'tax rate saves');
  assertEqualOrThrow(gw.getGatewayConfigView().taxRate, 5, 'tax rate stored');
  gw.saveGatewayConfig({ taxRate: 999 });
  assertEqualOrThrow(gw.getGatewayConfigView().taxRate, 5, 'out of range tax rate ignored');
  assertOrThrow(gw.ingestWebOrder(web('WTAX001', { mode: 'delivery' })).ok, 'order with tax');
  const ot = db.prepare("SELECT * FROM orders WHERE external_order_id = 'WTAX001'").get();
  assertEqualOrThrow(ot.tax_amount, 0.17, 'tax is 5% of items (3.400), not of the fee');
  assertEqualOrThrow(ot.total, 4.07, 'items + tax + delivery fee');
  assertEqualOrThrow(gw.buildMenuSnapshot().tax_rate, 5, 'menu snapshot carries the tax rate so the website quote matches the POS total');
  gw.saveGatewayConfig({ taxRate: 0 });
  assertEqualOrThrow(db.prepare("SELECT COUNT(*) AS c FROM orders WHERE external_order_id IN ('WBAD789','WBAD790')").get().c, 0, 'unknown product / bad qty make no order');
  const kinds = agg.listEvents(50).map((e: any) => e.kind);
  assertOrThrow(kinds.includes('order_rejected') && kinds.includes('order_received'), 'events logged');

  // transient DB failure stays queued
  db.exec("CREATE TEMP TRIGGER fail_gw BEFORE INSERT ON orders WHEN NEW.external_order_id = 'WFAIL1' BEGIN SELECT RAISE(ABORT, 'forced'); END");
  queue = [{ id: 10, source: 'web', headers: '{}', body: JSON.stringify(web('WFAIL1')) }];
  const o3 = await gw.pollOnce();
  db.exec('DROP TRIGGER fail_gw');
  assertEqualOrThrow(o3.acked, 0, 'failed item not acked, stays queued');
  const o4 = await gw.pollOnce();
  assertEqualOrThrow(o4.acked, 1, 'retry succeeds once the failure clears');

  // status push
  calls.length = 0;
  db.prepare("UPDATE orders SET status = 'ready' WHERE external_order_id = 'WABC123'").run();
  const pushed = await gw.pushStatuses();
  assertOrThrow(pushed >= 2, 'statuses pushed');
  const st = calls.filter(c => c.path === '/v1/pos/status').find(c => c.body.ref === 'WABC123');
  assertEqualOrThrow(st.body.status, 'ready', 'ready status sent');
  calls.length = 0;
  assertEqualOrThrow(await gw.pushStatuses(), 0, 'no resend when unchanged');

  // wrong token -> error surfaced, nothing created
  gw.__setFetchForTests(async () => ({ status: 401, json: async () => ({}) }));
  let threw = false; try { await gw.pollOnce(); } catch (e: any) { threw = /rejected/.test(e.message); }
  assertOrThrow(threw, 'bad token surfaces a clear error');
  assertEqualOrThrow((await gw.testGateway()).ok, false, 'test connection reports failure');

  // disabled: no network
  gw.saveGatewayConfig({ enabled: false });
  calls.length = 0; gw.__setFetchForTests(async (...a: any[]) => { calls.push(1); return { status: 200, json: async () => ({ items: [] }) }; });
  assertEqualOrThrow((await gw.pollOnce()).pulled, 0, 'disabled does nothing');
  assertEqualOrThrow(calls.length, 0, 'no network when disabled');

  closeDatabase();
  const { passed, failed } = getResults();
  console.log(`\nOrder gateway client: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
