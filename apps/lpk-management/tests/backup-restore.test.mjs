import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync,existsSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
test('LPK database backup and restore preserve verified records',()=>{
 const dir=mkdtempSync(join(tmpdir(),'lpk-backup-test-')),data=join(dir,'data'),backup=join(dir,'backup.sqlite'),dbPath=join(data,'lpk.sqlite');
 const env={...process.env,LPK_DATA_DIR:data};
 try{
  execFileSync(process.execPath,['--experimental-sqlite','-e',`const {DatabaseSync}=require('node:sqlite');const fs=require('node:fs');fs.mkdirSync(process.env.LPK_DATA_DIR,{recursive:true});const db=new DatabaseSync(process.env.LPK_DATA_DIR+'/lpk.sqlite');db.exec(fs.readFileSync('apps/lpk-management/migrations/001_initial.sql','utf8'));db.prepare('INSERT INTO programs(code,name) VALUES(?,?)').run('TEST','Record Original');db.close();`],{cwd:process.cwd(),env});
  execFileSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/backup-db.mjs',backup],{cwd:process.cwd(),env,stdio:'pipe'});
  let db=new DatabaseSync(dbPath);db.prepare("UPDATE programs SET name='Changed' WHERE code='TEST'").run();db.close();
  execFileSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/restore-db.mjs',backup],{cwd:process.cwd(),env,stdio:'pipe'});
  db=new DatabaseSync(dbPath);assert.equal(db.prepare("SELECT name FROM programs WHERE code='TEST'").get().name,'Record Original');db.close();
  assert.ok(readdirSync(data).some(name=>name.startsWith('lpk.sqlite.pre-restore-')),'restore should retain a safety copy');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
