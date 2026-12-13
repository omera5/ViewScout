import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export function createDb(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dir, 'radar.db'))
  db.exec(
    'PRAGMA cache_size=-2048; PRAGMA secure_delete=ON; ' +
    'CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT); ' +
    'CREATE TABLE IF NOT EXISTS clips(id TEXT PRIMARY KEY,t INTEGER,data TEXT); ' +
    'CREATE TABLE IF NOT EXISTS recent_cache(cid TEXT PRIMARY KEY,t INTEGER,data TEXT)'
  )
  const get = (k, d) => JSON.parse(db.prepare('SELECT v FROM kv WHERE k=?').get(k)?.v ?? 'null') ?? d
  const set = (k, v) => db.prepare('REPLACE INTO kv VALUES(?,?)').run(k, JSON.stringify(v))
  const clean = () => {
    const cutoff = Date.now() - 29 * 86400000
    const keep = new Set([...get('stars', []), ...get('hidden', [])])
    for (const r of db.prepare('SELECT id FROM clips WHERE t<?').all(cutoff)) {
      if (!keep.has(r.id)) db.prepare('DELETE FROM clips WHERE id=?').run(r.id)
    }
  }
  return { db, get, set, clean }
}
