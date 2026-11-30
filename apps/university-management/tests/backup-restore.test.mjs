import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(ROOT, "../..");

test("local backup and restore verify database integrity and preserve rollback copy", async () => {
  const temp = await mkdtemp(resolve(tmpdir(),"ums-backup-XXXXXX"));
  const dataDir = resolve(temp,"data");
  const dbPath = resolve(dataDir,"university.sqlite");
  await mkdir(dataDir,{recursive:true});
  const backupPath = resolve(temp,"backup.sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys=ON");
  db.exec("CREATE TABLE _ums_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  for (const name of (await readdir(resolve(ROOT,"migrations"))).filter(n=>n.endsWith(".sql")).sort()) {
    db.exec(await readFile(resolve(ROOT,"migrations",name),"utf8"));
    db.prepare("INSERT INTO _ums_migrations(name) VALUES(?)").run(name);
  }
  db.prepare("INSERT INTO institutions(id,code,name) VALUES(?,?,?)").run("keep-me","KEEP","Keep Me University");
  db.close();
  const env = {...process.env,UMS_DATA_DIR:dataDir};
  try {
    const backup = spawnSync(process.execPath,["--experimental-sqlite",resolve(ROOT,"scripts/backup-db.mjs"),backupPath],{cwd:REPO,env,encoding:"utf8"});
    assert.equal(backup.status,0,backup.stderr || backup.stdout);
    const mutate = new DatabaseSync(dbPath);
    mutate.prepare("INSERT INTO institutions(id,code,name) VALUES(?,?,?)").run("temporary","TEMP","Temporary University");
    mutate.close();
    const restore = spawnSync(process.execPath,["--experimental-sqlite",resolve(ROOT,"scripts/restore-db.mjs"),backupPath],{cwd:REPO,env,encoding:"utf8"});
    assert.equal(restore.status,0,restore.stderr || restore.stdout);
    const restored = new DatabaseSync(dbPath);
    assert.equal(restored.prepare("SELECT COUNT(*) AS n FROM institutions").get().n,1);
    assert.equal(restored.prepare("SELECT code FROM institutions").get().code,"KEEP");
    restored.close();
    const files = await readdir(dataDir);
    assert.ok(files.some(name=>name.includes(".before-restore-")));
  } finally { await rm(temp,{recursive:true,force:true}); }
});
