import { DatabaseSync } from "node:sqlite";
import { mkdir, access } from "node:fs/promises";
import { resolve } from "node:path";

const dataDir = resolve(process.env.GARMENT_DATA_DIR || "./var/garment");
const source = resolve(dataDir, "garment.sqlite");
const backupDir = resolve(process.argv[2] || process.env.GARMENT_BACKUP_DIR || "./backups/garment");
await mkdir(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const destination = resolve(backupDir, "garment-" + stamp + ".sqlite");
if (destination === source) throw new Error("Backup destination must differ from the live database.");

const db = new DatabaseSync(source);
try {
  const integrity = db.prepare("PRAGMA integrity_check").get();
  if (integrity?.integrity_check !== "ok") throw new Error("Source database integrity check failed.");
  const violations = db.prepare("PRAGMA foreign_key_check").all();
  if (violations.length) throw new Error("Source database has foreign-key violations: " + JSON.stringify(violations));
  const escaped = destination.replaceAll("'", "''");
  db.exec("VACUUM INTO '" + escaped + "'");
} finally {
  db.close();
}
const snapshot = new DatabaseSync(destination);
try {
  const integrity = snapshot.prepare("PRAGMA integrity_check").get();
  if (integrity?.integrity_check !== "ok") throw new Error("Backup integrity check failed.");
  const violations = snapshot.prepare("PRAGMA foreign_key_check").all();
  if (violations.length) throw new Error("Backup has foreign-key violations: " + JSON.stringify(violations));
} finally {
  snapshot.close();
}
await access(destination);
process.stdout.write("Backup verified: " + destination + "\n");
