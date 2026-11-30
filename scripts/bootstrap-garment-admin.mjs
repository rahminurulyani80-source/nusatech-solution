import { DatabaseSync } from "node:sqlite";
import { webcrypto, randomUUID } from "node:crypto";
import { stdin, stdout, stderr } from "node:process";
import { resolve } from "node:path";

const [orgCode, orgName, email, fullName] = process.argv.slice(2);
if (![orgCode, orgName, email, fullName].every(value => typeof value === "string" && value.trim())) {
  stderr.write("Usage: npm run bootstrap:garment-admin -- ORG_CODE ORG_NAME ADMIN_EMAIL ADMIN_NAME < password.txt\n");
  process.exit(2);
}
if (!/^[A-Za-z0-9_-]{2,32}$/.test(orgCode)) throw new Error("ORG_CODE must be 2-32 letters, digits, _ or -.");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Invalid administrator email.");

const chunks = [];
for await (const chunk of stdin) chunks.push(chunk);
const password = Buffer.concat(chunks).toString("utf8").replace(/[\r\n]+$/, "");
if (password.length < 12 || password.length > 256) throw new Error("Password must be 12-256 characters.");

const salt = webcrypto.getRandomValues(new Uint8Array(16));
const material = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const derived = new Uint8Array(await webcrypto.subtle.deriveBits(
  { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, 256
));
const b64 = bytes => Buffer.from(bytes).toString("base64url");
const passwordHash = "pbkdf2-sha256$310000$" + b64(salt) + "$" + b64(derived);
const dbPath = resolve(process.env.GARMENT_DATA_DIR || "./var/garment", "garment.sqlite");
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON");
const orgId = randomUUID();
const userId = crypto.randomUUID();
const roleId = crypto.randomUUID();
try {
  db.exec("BEGIN IMMEDIATE");
  db.prepare("INSERT INTO organizations(id,name,code) VALUES(?,?,?)").run(orgId, orgName.trim(), orgCode);
  db.prepare("INSERT INTO users(id,organization_id,email,full_name,password_hash) VALUES(?,?,?,?,?)")
    .run(userId, orgId, email.trim().toLowerCase(), fullName.trim(), passwordHash);
  db.prepare("INSERT INTO roles(id,organization_id,code,name,is_system) VALUES(?,?, 'ORG_ADMIN','Organization Administrator',1)")
    .run(roleId, orgId);
  db.prepare("INSERT INTO user_roles(organization_id,user_id,role_id) VALUES(?,?,?)").run(orgId, userId, roleId);
  db.prepare("INSERT INTO role_permissions(organization_id,role_id,permission_code) SELECT ?,?,code FROM permissions")
    .run(orgId, roleId);
  db.exec("COMMIT");
  stdout.write("Administrator created successfully. Organization ID: " + orgId + "\nUser ID: " + userId + "\nEmail: " + email.trim().toLowerCase() + "\n");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
} finally {
  db.close();
}
