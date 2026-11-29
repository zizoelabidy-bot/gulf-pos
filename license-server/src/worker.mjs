import { handle } from './core.mjs';

function d1Store(db) {
  return {
    async getOverride(lic) {
      const r = await db.prepare('SELECT max_devices, revoked FROM license_overrides WHERE lic_id = ?').bind(lic).first();
      return r ? { max_devices: r.max_devices, revoked: !!r.revoked } : null;
    },
    async setOverride(lic, patch, now) {
      const cur = (await db.prepare('SELECT max_devices, revoked FROM license_overrides WHERE lic_id = ?').bind(lic).first()) || { max_devices: null, revoked: 0 };
      const max = 'max_devices' in patch ? patch.max_devices : cur.max_devices;
      const rev = 'revoked' in patch ? (patch.revoked ? 1 : 0) : cur.revoked;
      await db.prepare('INSERT INTO license_overrides (lic_id, max_devices, revoked, updated_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(lic_id) DO UPDATE SET max_devices = ?2, revoked = ?3, updated_at = ?4')
        .bind(lic, max, rev, now).run();
    },
    async countDevices(lic) {
      const r = await db.prepare('SELECT COUNT(*) AS n FROM devices WHERE lic_id = ?').bind(lic).first();
      return r.n;
    },
    async listDevices(lic) {
      const r = await db.prepare('SELECT fingerprint, first_seen, last_seen, app_version FROM devices WHERE lic_id = ? ORDER BY first_seen').bind(lic).all();
      return r.results;
    },
    async touchDevice(lic, fp, now, ver) {
      const r = await db.prepare('UPDATE devices SET last_seen = ?, app_version = COALESCE(?, app_version) WHERE lic_id = ? AND fingerprint = ?').bind(now, ver, lic, fp).run();
      return r.meta.changes > 0;
    },
    async removeDevice(lic, fp) {
      const r = await db.prepare('DELETE FROM devices WHERE lic_id = ? AND fingerprint = ?').bind(lic, fp).run();
      return r.meta.changes > 0;
    },
    async registerDevice(lic, fp, max, now, ver) {
      if (await this.touchDevice(lic, fp, now, ver)) return { status: 'existing', used: await this.countDevices(lic) };
      // Single statement keeps the limit check and the insert atomic.
      const r = await db.prepare(
        'INSERT INTO devices (lic_id, fingerprint, first_seen, last_seen, app_version) SELECT ?1, ?2, ?3, ?3, ?4 WHERE (SELECT COUNT(*) FROM devices WHERE lic_id = ?1) < ?5 ON CONFLICT(lic_id, fingerprint) DO NOTHING',
      ).bind(lic, fp, now, ver, max).run();
      const used = await this.countDevices(lic);
      return { status: r.meta.changes > 0 ? 'added' : (await this.touchDevice(lic, fp, now, ver)) ? 'existing' : 'full', used };
    },
  };
}

export default {
  fetch(request, env) {
    return handle(request, env, d1Store(env.DB));
  },
};
