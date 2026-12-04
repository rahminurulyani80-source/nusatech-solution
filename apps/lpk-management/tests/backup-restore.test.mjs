import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync,existsSync,readdirSync,statSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
test('LPK backup captures committed WAL data and restore preserves verified records',()=>{
 const dir=mkdtempSync(join(tmpdir(),'lpk-backup-test-')),data=join(dir,'data'),backup=join(dir,'backup.sqlite'),dbPath=join(data,'lpk.sqlite');
 const env={...process.env,LPK_DATA_DIR:data};let db;mkdirSync(data,{recursive:true});
 try{
  db=new DatabaseSync(dbPath);db.exec("PRAGMA journal_mode=WAL;");db.exec("PRAGMA foreign_keys=ON;");db.exec(readFileSync('apps/lpk-management/migrations/001_initial.sql','utf8'));
  db.prepare('INSERT INTO programs(code,name) VALUES(?,?)').run('TEST','Record Original');
  assert.ok(existsSync(dbPath+'-wal'),'test fixture should have a live WAL file');
  execFileSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/backup-db.mjs',backup],{cwd:process.cwd(),env,stdio:'pipe'});
  assert.equal((new DatabaseSync(backup)).prepare("SELECT name FROM programs WHERE code='TEST'").get().name,'Record Original','backup must include committed records still present in WAL');
  assert.equal(statSync(backup).mode&0o777,0o600,'backup permissions must be owner-only');
  const overwrite=spawnSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/backup-db.mjs',backup],{cwd:process.cwd(),env,encoding:'utf8'});
  assert.notEqual(overwrite.status,0,'existing backup must never be overwritten');
  const selfRestore=spawnSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/restore-db.mjs',dbPath],{cwd:process.cwd(),env,encoding:'utf8'});assert.notEqual(selfRestore.status,0,'restore must reject the live database as its own source');
  const invalidBackup=join(dir,'invalid.sqlite');require('node:fs').writeFileSync(invalidBackup,'not a sqlite database');const invalidRestore=spawnSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/restore-db.mjs',invalidBackup],{cwd:process.cwd(),env,encoding:'utf8'});assert.notEqual(invalidRestore.status,0,'restore must reject a corrupt backup');
  db.prepare("UPDATE programs SET name='Changed' WHERE code='TEST'").run();db.close();db=null;
  execFileSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/restore-db.mjs',backup],{cwd:process.cwd(),env,stdio:'pipe'});
  db=new DatabaseSync(dbPath);assert.equal(db.prepare("SELECT name FROM programs WHERE code='TEST'").get().name,'Record Original');db.close();db=null;
  assert.ok(readdirSync(data).some(name=>name.startsWith('lpk.sqlite.pre-restore-')),'restore should retain a safety copy');
 }finally{try{db?.close();}catch{}rmSync(dir,{recursive:true,force:true});}
});
