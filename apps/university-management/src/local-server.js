import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { resolve, extname, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(ROOT, "../..");
const DATA_DIR = resolve(process.env.UMS_DATA_DIR || resolve(REPO, "var/university"));
const DB_PATH = resolve(DATA_DIR, "university.sqlite");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 8788);
await mkdir(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
db.exec("CREATE TABLE IF NOT EXISTS _ums_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
for (const name of ["0001_core.sql"]) {
  if (db.prepare("SELECT 1 FROM _ums_migrations WHERE name=?").get(name)) continue;
  const sql = await readFile(resolve(ROOT, "migrations", name), "utf8");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(sql);
    db.prepare("INSERT INTO _ums_migrations(name) VALUES(?)").run(name);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw new Error("University migration " + name + " failed: " + error.message);
  }
}
db.exec(await readFile(resolve(ROOT, "seeders/0001_permissions.sql"), "utf8"));

const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png" };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/health" && req.method === "GET") {
      const count = db.prepare("SELECT COUNT(*) AS n FROM _ums_migrations").get().n;
      res.writeHead(200, { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" });
      res.end(JSON.stringify({ status:"ok", application:"university-management", migrations:count }));
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      res.writeHead(501, { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" });
      res.end(JSON.stringify({ error:"api_not_implemented" }));
      return;
    }
    const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = resolve(ROOT, "public", "." + pathname);
    if (!file.startsWith(resolve(ROOT, "public") + sep)) {
      res.writeHead(404).end("Not found"); return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type":mime[extname(file)] || "application/octet-stream", "x-content-type-options":"nosniff" });
    res.end(body);
  } catch (error) {
    const status = error.code === "ENOENT" ? 404 : 500;
    res.writeHead(status, { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" });
    res.end(JSON.stringify({ error:status === 404 ? "not_found" : "internal_error" }));
  }
});
server.listen(PORT, HOST, () => {
  process.stdout.write("University Management local server: http://" + HOST + ":" + PORT + "\n");
  process.stdout.write("SQLite database: " + DB_PATH + "\n");
});
const shutdown = () => server.close(() => { db.close(); process.exit(0); });
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
