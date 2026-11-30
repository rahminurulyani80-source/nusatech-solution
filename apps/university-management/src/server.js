import http from 'node:http';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = resolve(process.env.UNIVERSITY_DB_PATH || resolve(root, 'storage/university.sqlite'));
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8788);
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

const send = (res, status, payload) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  });
  res.end(JSON.stringify(payload));
};
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/api/health') {
    try {
      const row = db.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get();
      return send(res, 200, { ok: true, service: 'university-management', migrations: row.count });
    } catch {
      return send(res, 503, { ok: false, error: 'database_not_initialized' });
    }
  }
  return send(res, 404, { error: 'not_found' });
});
server.listen(port, host, () => console.log(`University Management listening on http://${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  server.close(() => { db.close(); process.exit(0); });
});
