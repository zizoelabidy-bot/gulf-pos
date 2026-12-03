import { handle } from './core.mjs';
import { PAGE } from './page.mjs';

function d1Store(db) {
  const now = () => new Date().toISOString();
  return {
    async getStore(id) { return await db.prepare('SELECT store_id, token_hash, enabled FROM stores WHERE store_id=?').bind(id).first(); },
    async createStore(id, hash, name) { await db.prepare('INSERT INTO stores (store_id, token_hash, name, created_at) VALUES (?,?,?,?)').bind(id, hash, name, now()).run(); },
    async pendingCount(id) { const r = await db.prepare('SELECT COUNT(*) AS n FROM inbox WHERE store_id=? AND acked=0').bind(id).first(); return r ? r.n : 0; },
    async enqueue(id, source, headers, body) {
      const r = await db.prepare('INSERT INTO inbox (store_id, source, headers, body, received_at) VALUES (?,?,?,?,?)').bind(id, source, headers, body, now()).run();
      return r.meta.last_row_id;
    },
    async pull(id, limit) {
      const r = await db.prepare('SELECT id, source, headers, body, received_at FROM inbox WHERE store_id=? AND acked=0 ORDER BY id LIMIT ?').bind(id, limit).all();
      return r.results;
    },
    async ack(id, ids) {
      let n = 0;
      for (const i of ids) { const r = await db.prepare('UPDATE inbox SET acked=1 WHERE store_id=? AND id=? AND acked=0').bind(id, i).run(); n += r.meta.changes || 0; }
      return n;
    },
    async putMenu(id, menu) { await db.prepare('INSERT INTO menus (store_id, menu, updated_at) VALUES (?,?,?) ON CONFLICT(store_id) DO UPDATE SET menu=excluded.menu, updated_at=excluded.updated_at').bind(id, menu, now()).run(); },
    async getMenu(id) { const r = await db.prepare('SELECT menu FROM menus WHERE store_id=?').bind(id).first(); return r ? JSON.parse(r.menu) : null; },
    async setStatus(id, ref, status) { await db.prepare('INSERT INTO order_status (store_id, ref, status, updated_at) VALUES (?,?,?,?) ON CONFLICT(store_id, ref) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at').bind(id, ref, status, now()).run(); },
    async getStatus(id, ref) { return await db.prepare('SELECT status, updated_at FROM order_status WHERE store_id=? AND ref=?').bind(id, ref).first(); },
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && /^\/s\/[a-z0-9-]+\/?$/.test(url.pathname)) {
      return new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'" } });
    }
    return handle(request, env, d1Store(env.DB));
  },
};
