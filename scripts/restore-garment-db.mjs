import { DatabaseSync } from "node:sqlite";
import { mkdir, copyFile, access } from "node:fs/promises";
import { resolve } from "node:path";

const [backupArg, targetArg, flag] = process.argv.slice(2);
if (!backupArg || !targetArg) {
  process.stderr.write("Usage: npm run restore:garment-db -- <backup-file> <target-data-directory> [--replace]\n");
  process.exit(2);
}
const backup = resolve(backupArg);
const targetDir = resolve(targetArg);
const destination = resolve(targetDir, "garment.sqlite");
const replace = flag === "--replace";
await access(backup);
await mkdir(targetDir, { recursive: true });

const sourceDb = new DatabaseSync(backup);
try {
  const integrity = sourceDb.prepare("PRAGMA integrity_check").get();
  if (integrity?.integrity_check !== "ok") throw new Error("Backup integrity check failed.");
  const violations = sourceDb.prepare("PRAGMA foreign_key_check").all();
  if (violations.length) throw new Error("Backup has foreign-key violations: " + JSON.stringify(violations));
} finally {
  sourceDb.close();
}
if (!replace) {
  try { await access(destination); throw new Error("Target database already exists. Choose a new directory or pass --replace after stopping the server."); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}
await copyFile(backup, destination, replace ? 0 : 1);
const restored = new DatabaseSync(destination);
try {
  const integrity = restored.prepare("PRAGMA integrity_check").get();
  if (integrity?.integrity_check !== "ok") throw new Error("Restored database integrity check failed.");
  const violations = restored.prepare("PRAGMA foreign_key_check").all();
  if (violations.length) throw new Error("Restored database has foreign-key violations: " + JSON.stringify(violations));
} finally {
  restored.close();
}
process.stdout.write("Restore verified: " + destination + "\n");
