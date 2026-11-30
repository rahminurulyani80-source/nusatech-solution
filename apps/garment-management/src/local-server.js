import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { resolve, extname, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import worker from "./index.js";

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = resolve(APP_ROOT, "../..");
const DATA_DIR = resolve(process.env.GARMENT_DATA_DIR || resolve(REPO_ROOT, "var/garment"));
const DB_PATH = resolve(DATA_DIR, "garment.sqlite");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const AUTH_SECRET = process.env.AUTH_SECRET || "";

await mkdir(DATA_DIR, { recursive: true });
if (AUTH_SECRET.length < 32) {
  console.error("AUTH_SECRET must be set to at least 32 random characters. Generate one with: openssl rand -base64 48");
  process.exit(1);
}

const sqlite = new DatabaseSync(DB_PATH);
sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
sqlite.exec("CREATE TABLE IF NOT EXISTS _garment_local_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
const migrationDir = resolve(APP_ROOT, "migrations");
const migrations = [
  "0001_initial.sql", "0002_auth_sessions.sql", "0003_style_archive.sql",
  "0004_warehouse_lifecycle.sql", "0005_production_qc_packing_shipment.sql",
  "0006_procurement_bom.sql", "0007_finished_goods_inventory.sql", "0008_password_change_required.sql", "0009_auth_token_version.sql"
];
for (const name of migrations) {
  const applied = sqlite.prepare("SELECT name FROM _garment_local_migrations WHERE name = ?").get(name);
  if (applied) continue;
  const sql = await readFile(resolve(migrationDir, name), "utf8");
  sqlite.exec("BEGIN IMMEDIATE");
  try {
    sqlite.exec(sql);
    sqlite.prepare("INSERT INTO _garment_local_migrations(name) VALUES (?)").run(name);
    sqlite.exec("COMMIT");
  } catch (error) {
    sqlite.exec("ROLLBACK");
    throw new Error("Migration " + name + " failed: " + error.message);
  }
}
sqlite.exec(await readFile(resolve(APP_ROOT, "seeders/0001_permissions.sql"), "utf8"));

function d1Statement(sql) {
  let params = [];
  return {
    bind(...values) { params = values; return this; },
    first() { return sqlite.prepare(sql).get(...params) ?? null; },
    all() { return { results: sqlite.prepare(sql).all(...params) }; },
    run() {
      const result = sqlite.prepare(sql).run(...params);
      return { success: true, meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };
    }
  };
}
const DB = {
  prepare: d1Statement,
  batch(statements) {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const results = statements.map(statement => statement.run());
      sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  }
};

const MIME = {
  ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png",
  ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp", ".ico":"image/x-icon"
};
const ASSETS = {
  async fetch(request) {
    const url = new URL(request.url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/garment/";
    if (pathname === "/garment") pathname = "/garment/";
    const relative = (pathname.endsWith("/") ? pathname + "index.html" : pathname).replace(/^\/+/, "");
    const file = resolve(APP_ROOT, "public", relative);
    if (!file.startsWith(resolve(APP_ROOT, "public") + sep)) return new Response("Not found", { status: 404 });
    try {
      const body = await readFile(file);
      return new Response(body, { headers: { "content-type": MIME[extname(file)] || "application/octet-stream" } });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }
};

const env = { DB, AUTH_SECRET, ASSETS };
const server = createServer(async (req, res) => {
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024 * 1024) { res.writeHead(413).end("Payload too large"); return; }
      chunks.push(chunk);
    }
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(key, value.join(", "));
      else if (value !== undefined) headers.set(key, value);
    }
    const request = new Request("http://" + (req.headers.host || "localhost") + req.url, {
      method: req.method,
      headers,
      ...(body && req.method !== "GET" && req.method !== "HEAD" ? { body, duplex: "half" } : {})
    });
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    if (req.method === "HEAD" || !response.body) { res.end(); return; }
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error("Request failed:", error);
    if (!res.headersSent) res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "internal_server_error" }));
  }
});
server.listen(PORT, HOST, () => {
  console.log("Garment Management local server: http://" + HOST + ":" + PORT + "/garment/");
  console.log("SQLite database: " + DB_PATH);
  console.log("Migrations: " + migrations.length + " applied/verified");
});
process.on("SIGINT", () => { server.close(); sqlite.close(); });
process.on("SIGTERM", () => { server.close(); sqlite.close(); });
