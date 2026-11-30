import Database from 'better-sqlite3';
import { readdir, readFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = resolve(process.env.UNIVERSITY_DB_PATH || resolve(root, 'storage/university.sqlite'));
await mkdir(dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
  migration TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);
const applied = db.prepare('SELECT migration FROM schema_migrations');
const mark = db.prepare('INSERT INTO schema_migrations(migration) VALUES (?)');
for (const folder of ['database/migrations', 'database/seeders']) {
  const dir = resolve(root, folder);
  let names = [];
  try { names = (await readdir(dir)).filter(n => n.endsWith('.sql')).sort(); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const name of names) {
    const key = folder + '/' + name;
    if (applied.all().some(row => row.migration === key)) continue;
    const sql = await readFile(resolve(dir, name), 'utf8');
    const tx = db.transaction(() => { db.exec(sql); mark.run(key); });
    tx();
    console.log('Applied', key);
  }
}
db.close();
console.log('Database initialized:', dbPath);
