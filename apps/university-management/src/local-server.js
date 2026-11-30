import { createServer } from "node:http";
import { readFile, mkdir, readdir } from "node:fs/promises";
import { resolve, extname, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(ROOT, "../..");
const DATA_DIR = resolve(process.env.UMS_DATA_DIR || resolve(REPO, "var/university"));
const DB_PATH = resolve(DATA_DIR, "university.sqlite");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 8788);
const SESSION_HOURS = 8;
const MAX_BODY = 16 * 1024;
await mkdir(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
db.exec("CREATE TABLE IF NOT EXISTS _ums_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
const migrationDir = resolve(ROOT, "migrations");
for (const name of (await readdir(migrationDir)).filter(n => /^\\d+_[a-z0-9_-]+\\.sql$/i.test(n)).sort()) {
  if (db.prepare("SELECT 1 FROM _ums_migrations WHERE name=?").get(name)) continue;
  const sql = await readFile(resolve(migrationDir, name), "utf8");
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
const hash = value => createHash("sha256").update(value).digest("hex");
const failures = new Map();
const send = (res, status, payload, headers = {}) => {
  res.writeHead(status, {
    "content-type":"application/json; charset=utf-8",
    "cache-control":"no-store",
    "x-content-type-options":"nosniff",
    "x-frame-options":"DENY",
    "referrer-policy":"no-referrer",
    "content-security-policy":"default-src 'none'; frame-ancestors 'none'",
    ...headers
  });
  res.end(JSON.stringify(payload));
};
const readJson = req => new Promise((resolveBody, reject) => {
  let body = "";
  req.on("data", chunk => {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY) {
      reject(Object.assign(new Error("body_too_large"), { status:413 }));
      req.destroy();
    }
  });
  req.on("end", () => {
    try { resolveBody(body ? JSON.parse(body) : {}); }
    catch { reject(Object.assign(new Error("invalid_json"), { status:400 })); }
  });
  req.on("error", reject);
});
const cookieValue = (req, name) => {
  const part = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
};
const sessionFor = req => {
  const token = cookieValue(req, "ums_session");
  if (!token) return null;
  return db.prepare(`SELECT s.id AS session_id,s.csrf_hash,s.expires_at,u.id,u.institution_id,u.email,u.full_name,u.campus_id,u.auth_version,i.code AS institution_code,i.name AS institution_name
    FROM auth_sessions s JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id
    JOIN institutions i ON i.id=u.institution_id
    WHERE s.token_hash=? AND s.expires_at>? AND u.status='ACTIVE'`).get(hash(token), new Date().toISOString()) || null;
};
const permissionsFor = (institutionId, userId) => db.prepare(`SELECT DISTINCT rp.permission_code AS code
  FROM user_roles ur JOIN role_permissions rp ON rp.institution_id=ur.institution_id AND rp.role_id=ur.role_id
  WHERE ur.institution_id=? AND ur.user_id=? ORDER BY rp.permission_code`).all(institutionId, userId).map(x => x.code);
const csrfValid = (session, req) => {
  const supplied = req.headers["x-csrf-token"];
  return typeof supplied === "string" && timingSafeEqual(Buffer.from(hash(supplied)), Buffer.from(session.csrf_hash));
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/health" && req.method === "GET") {
      const count = db.prepare("SELECT COUNT(*) AS n FROM _ums_migrations").get().n;
      return send(res, 200, { status:"ok", application:"university-management", migrations:count });
    }
    if (url.pathname === "/api/auth/login" && req.method === "POST") {
      const data = await readJson(req);
      const institutionCode = String(data.institutionCode || "").trim().toUpperCase();
      const email = String(data.email || "").trim().toLowerCase();
      const password = typeof data.password === "string" ? data.password : "";
      const key = String(req.socket.remoteAddress || "unknown") + ":" + institutionCode + ":" + email;
      const attempt = failures.get(key) || { count:0, until:0 };
      if (attempt.until > Date.now()) return send(res, 429, { error:"too_many_attempts" }, { "retry-after":String(Math.ceil((attempt.until-Date.now())/1000)) });
      if (!institutionCode || !email || !password || password.length > 1024) return send(res, 400, { error:"invalid_credentials" });
      const user = db.prepare(`SELECT u.*,i.code AS institution_code,i.name AS institution_name
        FROM users u JOIN institutions i ON i.id=u.institution_id
        WHERE i.code=? AND lower(u.email)=? LIMIT 1`).get(institutionCode, email);
      let valid = false;
      if (user && user.status === "ACTIVE" && user.password_hash.startsWith("scrypt$")) {
        const [, salt, expectedHex] = user.password_hash.split("$");
        try {
          const expected = Buffer.from(expectedHex, "hex");
          const actual = scryptSync(password, salt, expected.length);
          valid = expected.length === actual.length && timingSafeEqual(expected, actual);
        } catch { valid = false; }
      }
      if (!valid) {
        attempt.count += 1;
        if (attempt.count >= 5) { attempt.count = 0; attempt.until = Date.now() + 15 * 60 * 1000; }
        failures.set(key, attempt);
        return send(res, 401, { error:"invalid_credentials" });
      }
      failures.delete(key);
      const token = randomBytes(32).toString("base64url");
      const csrf = randomBytes(32).toString("base64url");
      const sessionId = randomBytes(16).toString("hex");
      const expires = new Date(Date.now() + SESSION_HOURS * 3600 * 1000).toISOString();
      db.prepare("DELETE FROM auth_sessions WHERE expires_at<=?").run(new Date().toISOString());
      db.prepare("DELETE FROM auth_sessions WHERE institution_id=? AND user_id=?").run(user.institution_id,user.id);
      db.prepare("INSERT INTO auth_sessions(id,institution_id,user_id,token_hash,csrf_hash,expires_at) VALUES(?,?,?,?,?,?)")
        .run(sessionId, user.institution_id, user.id, hash(token), hash(csrf), expires);
      db.prepare("UPDATE users SET last_login_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(user.institution_id,user.id);
      return send(res, 200, {
        user:{ id:user.id,email:user.email,name:user.full_name,institution:{ code:user.institution_code,name:user.institution_name },campusId:user.campus_id },
        permissions:permissionsFor(user.institution_id,user.id),
        csrfToken:csrf,
        expiresAt:expires
      }, { "set-cookie":`ums_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS*3600}${req.socket.encrypted ? "; Secure" : ""}` });
    }
    if (url.pathname === "/api/auth/csrf" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      const csrfToken = randomBytes(32).toString("base64url");
      db.prepare("UPDATE auth_sessions SET csrf_hash=?,last_seen_at=CURRENT_TIMESTAMP WHERE id=?").run(hash(csrfToken),session.session_id);
      return send(res, 200, { csrfToken });
    }
    if (url.pathname === "/api/auth/me" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      return send(res, 200, {
        user:{ id:session.id,email:session.email,name:session.full_name,institution:{code:session.institution_code,name:session.institution_name},campusId:session.campus_id },
        permissions:permissionsFor(session.institution_id,session.id),
        expiresAt:session.expires_at
      });
    }
    if (url.pathname === "/api/auth/logout" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      if (!csrfValid(session, req)) return send(res, 403, { error:"csrf_failed" });
      db.prepare("DELETE FROM auth_sessions WHERE id=?").run(session.session_id);
      return send(res, 200, { ok:true }, { "set-cookie":"ums_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });
    }
    if (url.pathname.startsWith("/api/")) {
      return send(res, 501, { error:"api_not_implemented" });
    }
    const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const publicRoot = resolve(ROOT, "public");
    const file = resolve(publicRoot, "." + pathname);
    if (!file.startsWith(publicRoot + sep)) return send(res, 404, { error:"not_found" });
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type":mime[extname(file)] || "application/octet-stream",
      "x-content-type-options":"nosniff",
      "content-security-policy":"default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      "referrer-policy":"strict-origin-when-cross-origin"
    });
    res.end(body);
  } catch (error) {
    const status = error.status || (error.code === "ENOENT" ? 404 : 500);
    send(res, status, { error:status === 404 ? "not_found" : status === 413 ? "body_too_large" : status === 400 ? "invalid_json" : "internal_error" });
  }
});
server.listen(PORT, HOST, () => {
  process.stdout.write("University Management local server: http://" + HOST + ":" + PORT + "\\n");
  process.stdout.write("SQLite database: " + DB_PATH + "\\n");
});
const shutdown = () => server.close(() => { db.close(); process.exit(0); });
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
