import { DatabaseSync } from "node:sqlite";
import { copyFile, mkdir, rm, stat } from "node:fs/promises";
import { resolve, dirname } from "node:path";

const repo = resolve(import.meta.dirname, "../../..");
const dataDir = resolve(process.env.UMS_DATA_DIR || resolve(repo,"var/university"));
const target = resolve(dataDir,"university.sqlite");
const source = resolve(process.argv[2] || "");
if (!process.argv[2]) throw new Error("Usage: npm run restore:university-db -- /absolute/path/to/backup.sqlite");
await stat(source);
await mkdir(dataDir,{recursive:true});
const verify = path => {
  const db = new DatabaseSync(path);
  try {
    const integrity = db.prepare("PRAGMA integrity_check").get().integrity_check;
    const foreignKeys = db.prepare("PRAGMA foreign_key_check").all();
    const hasCore = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='institutions'").get();
    if (integrity !== "ok" || foreignKeys.length || !hasCore) throw new Error("Database validation failed: "+path);
  } finally { db.close(); }
};
verify(source);
let rollback = null;
try {
  await stat(target);
  const current = new DatabaseSync(target);
  try {
    current.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    if (current.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw new Error("Current database is not healthy; restore aborted.");
  } finally { current.close(); }
  const stamp = new Date().toISOString().replaceAll(":","").replaceAll(".","");
  rollback = target+".before-restore-"+stamp;
  await copyFile(target,rollback);
} catch(error) {
  if (error.code !== "ENOENT") throw error;
}
await rm(target+"-wal",{force:true});
await rm(target+"-shm",{force:true});
try {
  await copyFile(source,target);
  verify(target);
} catch(error) {
  if (rollback) await copyFile(rollback,target);
  throw error;
}
process.stdout.write("Restore completed and integrity-checked: "+target+"\n");
if (rollback) process.stdout.write("Pre-restore safety copy: "+rollback+"\n");
