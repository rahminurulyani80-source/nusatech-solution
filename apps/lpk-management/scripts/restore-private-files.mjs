import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,cpSync,readdirSync,readFileSync,renameSync,rmSync,lstatSync,chmodSync} from 'node:fs';
import {resolve,join,relative,sep} from 'node:path';

const supplied=process.argv[2];
if(!supplied){process.stderr.write('Usage: npm run restore:lpk-private-files -- /path/to/private-files-backup\\n');process.exit(1);}
const source=resolve(supplied),manifestPath=join(source,'manifest.json');
const fail=message=>{process.stderr.write(message+'\\n');process.exit(1);};
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
function assertRealDirectory(path,label){let info;try{info=lstatSync(path);}catch{fail(label+' is missing.');}if(info.isSymbolicLink()||!info.isDirectory())fail(label+' must be a real directory, not a symlink.');}
assertRealDirectory(source,'Backup directory');
assertRealDirectory(resolve(source,'private-assets'),'private-assets directory');
assertRealDirectory(resolve(source,'private-documents'),'private-documents directory');
let manifest;
try{const meta=lstatSync(manifestPath);if(meta.isSymbolicLink()||!meta.isFile())fail('Backup manifest must be a regular file.');manifest=JSON.parse(readFileSync(manifestPath,'utf8'));}catch(error){if(error?.message==='Backup manifest must be a regular file.')throw error;fail('Backup manifest missing or invalid.');}
if(manifest.format!=='nusatech-lpk-private-files-v1'||!Array.isArray(manifest.files))fail('Unsupported private-files backup format.');
const seen=new Set();
for(const item of manifest.files){
 if(!item||typeof item.path!=='string'||item.path.includes('\\\\')||item.path.startsWith('/')||item.path.split('/').some(part=>!part||part==='.'||part==='..')||!['private-assets','private-documents'].includes(item.path.split('/')[0]))fail('Unsafe path in backup manifest.');
 if(seen.has(item.path))fail('Duplicate path in backup manifest: '+item.path);seen.add(item.path);
 if(!Number.isSafeInteger(item.size)||item.size<0||typeof item.sha256!=='string'||!/^[a-f0-9]{64}$/.test(item.sha256))fail('Invalid file metadata in backup manifest: '+item.path);
 let current=source;
 const parts=item.path.split('/');
 for(let i=0;i<parts.length;i++){current=join(current,parts[i]);let meta;try{meta=lstatSync(current);}catch{fail('Backup file missing: '+item.path);}if(meta.isSymbolicLink())fail('Symbolic links are not allowed in restore source: '+item.path);if(i<parts.length-1&&!meta.isDirectory())fail('Invalid directory in backup: '+item.path);if(i===parts.length-1&&!meta.isFile())fail('Backup entry is not a regular file: '+item.path);}
 if(digest(current)!==item.sha256||lstatSync(current).size!==item.size)fail('Backup file verification failed: '+item.path);
}
const data=resolve(process.env.LPK_DATA_DIR||'var/lpk'),stamp=new Date().toISOString().replace(/[:.]/g,'-'),stage=resolve(data,'.private-restore-'+stamp),safety=resolve(data,'.private-before-restore-'+stamp);
mkdirSync(data,{recursive:true,mode:0o700});
if(existsSync(stage)||existsSync(safety))fail('Restore staging or safety-copy destination already exists; refusing to overwrite.');
const names=['private-assets','private-documents'];
try{
 mkdirSync(stage,{recursive:true,mode:0o700});mkdirSync(safety,{recursive:true,mode:0o700});
 for(const name of names){const incoming=join(source,name),current=join(data,name);if(existsSync(incoming))cpSync(incoming,join(stage,name),{recursive:true,errorOnExist:true});if(existsSync(current)){const meta=lstatSync(current);if(meta.isSymbolicLink()||!meta.isDirectory())throw Error('Live '+name+' must be a real directory, not a symlink.');cpSync(current,join(safety,name),{recursive:true,errorOnExist:true});}}
 for(const name of names){const current=join(data,name),incoming=join(stage,name);if(existsSync(current))rmSync(current,{recursive:true,force:true});if(existsSync(incoming))renameSync(incoming,current);}
 rmSync(stage,{recursive:true,force:true});process.stdout.write('Private files restored and SHA-256 verified. Safety copy: '+safety+'\\n');
}catch(error){
 for(const name of names){const current=join(data,name),old=join(safety,name);try{if(existsSync(current))rmSync(current,{recursive:true,force:true});if(existsSync(old))renameSync(old,current);}catch{}}
 try{rmSync(stage,{recursive:true,force:true});}catch{}
 process.stderr.write(String(error?.message||error)+'\\n');process.exit(1);
}
