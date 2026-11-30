import { DatabaseSync } from "node:sqlite";
import { copyFile, mkdir, stat } from "node:fs/promises";
import { resolve, dirname } from "node:path";

const repo = resolve(import.meta.dirname, "../../..");
const dataDir = resolve(process.env.UMS_DATA_DIR || resolve(repo,"var/university"));
const source = resolve(dataDir,"university.sqlite");
const stamp = new Date().toISOString().replaceAll(":","").replaceAll(".","");
const destination = resolve(process.argv[2] || resolve(repo,"var/backups/university-"+stamp+".sqlite"));
await stat(source);
await mkdir(dirname(destination),{recursive:true});
try { await stat(destination); throw new Error("Backup destination already exists; refusing to overwrite."); }
catch(error) { if (error.code !== "ENOENT") throw error; }
const db = new DatabaseSync(source);
try {
  db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  const result = db.prepare("PRAGMA integrity_check").all();
  if (result.length !== 1 || result[0].integrity_check !== "ok") throw new Error("Source database integrity check failed.");
  if (db.prepare("PRAGMA foreign_key_check").all().length) throw new Error("Source database has foreign-key violations.");
} finally { db.close(); }
await copyFile(source,destination);
const check = new DatabaseSync(destination);
try {
  if (check.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw new Error("Backup verification failed.");
} finally { check.close(); }
process.stdout.write("Verified backup created: "+destination+"\n");
