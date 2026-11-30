import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const required = ["UMS_ADMIN_INSTITUTION_CODE","UMS_ADMIN_INSTITUTION_NAME","UMS_ADMIN_EMAIL","UMS_ADMIN_NAME","UMS_ADMIN_PASSWORD"];
for (const key of required) {
  if (!process.env[key]) throw new Error("Missing required environment variable: " + key);
}
const code = process.env.UMS_ADMIN_INSTITUTION_CODE.trim().toUpperCase();
const email = process.env.UMS_ADMIN_EMAIL.trim().toLowerCase();
const password = process.env.UMS_ADMIN_PASSWORD;
if (!/^[A-Z0-9_-]{2,24}$/.test(code)) throw new Error("Institution code must be 2-24 letters, digits, underscore or hyphen.");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("A valid administrator email is required.");
if (password.length < 14 || password.length > 256) throw new Error("Administrator password must contain 14-256 characters.");
const root = resolve(import.meta.dirname || new URL(".", import.meta.url).pathname, "..");
const repo = resolve(root, "../..");
const dataDir = resolve(process.env.UMS_DATA_DIR || resolve(repo, "var/university"));
await mkdir(dataDir, { recursive:true });
const db = new DatabaseSync(resolve(dataDir, "university.sqlite"));
db.exec("PRAGMA foreign_keys=ON");
const migrations = db.prepare("SELECT name FROM _ums_migrations").all().map(x=>x.name);
if (!migrations.includes("0001_core.sql") || !migrations.includes("0002_auth_sessions.sql")) {
  throw new Error("Initialize the University database by starting the local server before bootstrapping the administrator.");
}
const existing = db.prepare("SELECT id FROM institutions WHERE code=?").get(code);
if (existing) throw new Error("Institution already exists; refusing to overwrite or reset an existing administrator.");
const salt = randomBytes(16).toString("hex");
const passwordHash = "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
const institutionId = randomBytes(16).toString("hex");
const userId = randomBytes(16).toString("hex");
const roleId = randomBytes(16).toString("hex");
let transactionStarted = false;
try {
  db.exec("BEGIN IMMEDIATE");
  transactionStarted = true;
  db.prepare("INSERT INTO institutions(id,code,name) VALUES(?,?,?)").run(institutionId,code,process.env.UMS_ADMIN_INSTITUTION_NAME.trim());
  db.prepare("INSERT INTO users(id,institution_id,email,full_name,password_hash,status,must_change_password) VALUES(?,?,?,?,?,'ACTIVE',0)")
    .run(userId,institutionId,email,process.env.UMS_ADMIN_NAME.trim(),passwordHash);
  db.prepare("INSERT INTO roles(id,institution_id,code,name) VALUES(?,?,'UNIVERSITY_ADMIN','University Administrator')").run(roleId,institutionId);
  db.prepare("INSERT INTO role_permissions(institution_id,role_id,permission_code) SELECT ?,?,code FROM permissions")
    .run(institutionId,roleId);
  db.prepare("INSERT INTO user_roles(institution_id,user_id,role_id) VALUES(?,?,?)").run(institutionId,userId,roleId);
  db.exec("COMMIT");
  transactionStarted = false;
} catch (error) {
  if (transactionStarted) db.exec("ROLLBACK");
  throw error;
} finally {
  db.close();
}
process.stdout.write("University administrator created. Institution: " + code + "; login: " + email + "\n");
