import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,lstatSync,symlinkSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const backupScript='apps/lpk-management/scripts/backup-private-files.mjs';
const restoreScript='apps/lpk-management/scripts/restore-private-files.mjs';
function run(script,args,env){return spawnSync(process.execPath,[script,...args],{cwd:process.cwd(),env:{...process.env,...env},encoding:'utf8'});}
function temp(){return mkdtempSync(join(tmpdir(),'lpk-private-files-'));}

test('private-file backup manifest is unique and restore round-trips populated and empty roots',()=>{
 const root=temp(),data=join(root,'data'),backup=join(root,'backup');
 try{
  mkdirSync(join(data,'private-assets','nested'),{recursive:true});
  mkdirSync(join(data,'private-documents'),{recursive:true});
  writeFileSync(join(data,'private-assets','nested','logo.svg'),'<svg/>');
  const result=run(backupScript,[backup],{LPK_DATA_DIR:data});
  assert.equal(result.status,0,result.stderr);
  const manifest=JSON.parse(readFileSync(join(backup,'manifest.json'),'utf8'));
  assert.equal(manifest.files.length,1);
  assert.equal(manifest.files[0].path,'private-assets/nested/logo.svg');
  assert.equal(new Set(manifest.files.map(x=>x.path)).size,manifest.files.length,'manifest paths must be unique');
  writeFileSync(join(data,'private-assets','nested','logo.svg'),'changed');
  writeFileSync(join(data,'private-documents','temporary.txt'),'must be removed');
  const restored=run(restoreScript,[backup],{LPK_DATA_DIR:data});
  assert.equal(restored.status,0,restored.stderr);
  assert.equal(readFileSync(join(data,'private-assets','nested','logo.svg'),'utf8'),'<svg/>');
  assert.equal(existsSync(join(data,'private-documents','temporary.txt')),false);
  assert.ok(readdirSync(data).some(name=>name.startsWith('.private-before-restore-')),'restore must preserve a safety copy');
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('private-file backup rejects a symlink inside the original source tree',()=>{
 const root=temp(),data=join(root,'data'),backup=join(root,'backup');
 try{
  mkdirSync(join(data,'private-assets'),{recursive:true});
  mkdirSync(join(data,'private-documents'),{recursive:true});
  writeFileSync(join(root,'outside.txt'),'outside');
  symlinkSync(join(root,'outside.txt'),join(data,'private-assets','linked.txt'));
  const result=run(backupScript,[backup],{LPK_DATA_DIR:data});
  assert.notEqual(result.status,0,'symlink source must be rejected');
  assert.equal(existsSync(backup),false,'failed backup must not be published');
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('private-file restore rejects dangling symlink live roots without replacing them',()=>{
 const root=temp(),data=join(root,'data'),backup=join(root,'backup');
 try{
  mkdirSync(join(backup,'private-assets'),{recursive:true});
  mkdirSync(join(backup,'private-documents'),{recursive:true});
  writeFileSync(join(backup,'private-assets','asset.txt'),'verified');
  const hash=createHash('sha256').update('verified').digest('hex');
  writeFileSync(join(backup,'manifest.json'),JSON.stringify({format:'nusatech-lpk-private-files-v1',createdAt:new Date().toISOString(),files:[{path:'private-assets/asset.txt',sha256:hash,size:8}]}));
  mkdirSync(data,{recursive:true});
  symlinkSync(join(root,'missing-target'),join(data,'private-assets'));
  const result=run(restoreScript,[backup],{LPK_DATA_DIR:data});
  assert.notEqual(result.status,0,'dangling live symlink must be rejected');
  assert.ok(lstatSync(join(data,'private-assets')).isSymbolicLink(),'restore must not replace the symlink');
 }finally{rmSync(root,{recursive:true,force:true});}
});

