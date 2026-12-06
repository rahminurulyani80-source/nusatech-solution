import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,copyFileSync,readdirSync,readFileSync,renameSync,rmSync,lstatSync,chmodSync} from 'node:fs';
import {resolve,join,relative,sep,dirname} from 'node:path';

const supplied=process.argv[2];
if(!supplied){process.stderr.write('Usage: npm run restore:lpk-private-files -- /path/to/private-files-backup\n');process.exit(1);}
const source=resolve(supplied),manifestPath=join(source,'manifest.json');
const fail=message=>{process.stderr.write(message+'\n');process.exit(1);};
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
function assertRealDirectory(path,label){let info;try{info=lstatSync(path);}catch{fail(label+' is missing.');}if(info.isSymbolicLink()||!info.isDirectory())fail(label+' must be a real directory, not a symlink.');}
function walkTree(root,dir,files){for(const name of readdirSync(dir)){const file=join(dir,name),meta=lstatSync(file),rel=relative(root,file).split(sep).join('/');if(meta.isSymbolicLink())fail('Symbolic links are not allowed: '+rel);if(meta.isDirectory())walkTree(root,file,files);else if(meta.isFile())files.add(rel);else fail('Unsupported filesystem entry: '+rel);}}
assertRealDirectory(source,'Backup directory');
for(const name of ['private-assets','private-documents'])assertRealDirectory(join(source,name),name+' directory');
let manifest;
try{const meta=lstatSync(manifestPath);if(meta.isSymbolicLink()||!meta.isFile())fail('Backup manifest must be a regular file.');manifest=JSON.parse(readFileSync(manifestPath,'utf8'));}catch(error){if(error?.message==='Backup manifest must be a regular file.')throw error;fail('Backup manifest missing or invalid.');}
if(manifest.format!=='nusatech-lpk-private-files-v1'||!Array.isArray(manifest.files))fail('Unsupported private-files backup format.');
const seen=new Set(),actual=new Set();
for(const name of ['private-assets','private-documents'])walkTree(source,join(source,name),actual);
for(const item of manifest.files){
 if(!item||typeof item.path!=='string'||item.path.includes(String.fromCharCode(92))||item.path.startsWith('/')||item.path.split('/').some(part=>!part||part==='.'||part==='..')||!['private-assets','private-documents'].includes(item.path.split('/')[0]))fail('Unsafe path in backup manifest.');
 if(seen.has(item.path))fail('Duplicate path in backup manifest: '+item.path);seen.add(item.path);
 if(!Number.isSafeInteger(item.size)||item.size<0||typeof item.sha256!=='string'||!/^[a-f0-9]{64}$/.test(item.sha256))fail('Invalid file metadata in backup manifest: '+item.path);
 const current=join(source,...item.path.split('/'));let meta;try{meta=lstatSync(current);}catch{fail('Backup file missing: '+item.path);}
 if(meta.isSymbolicLink()||!meta.isFile())fail('Backup entry is not a regular file: '+item.path);
 if(digest(current)!==item.sha256||meta.size!==item.size)fail('Backup file verification failed: '+item.path);
}
for(const file of actual)if(!seen.has(file))fail('Unmanifested file in backup: '+file);
for(const file of seen)if(!actual.has(file))fail('Manifest file missing from backup tree: '+file);
const data=resolve(process.env.LPK_DATA_DIR||'var/lpk'),stamp=new Date().toISOString().replace(/[:.]/g,'-'),stage=resolve(data,'.private-restore-'+stamp),safety=resolve(data,'.private-before-restore-'+stamp);
mkdirSync(data,{recursive:true,mode:0o700});
for(const path of [stage,safety]){try{lstatSync(path);fail('Restore staging or safety-copy destination already exists; refusing to overwrite.');}catch(error){if(error?.code!=='ENOENT')throw error;}}
const names=['private-assets','private-documents'];
function copyVerifiedTree(from,to){mkdirSync(to,{recursive:true,mode:0o700});for(const name of readdirSync(from)){const src=join(from,name),dst=join(to,name),meta=lstatSync(src);if(meta.isSymbolicLink())throw Error('Symbolic link found while copying: '+src);if(meta.isDirectory())copyVerifiedTree(src,dst);else if(meta.isFile()){mkdirSync(dirname(dst),{recursive:true,mode:0o700});copyFileSync(src,dst);}else throw Error('Unsupported filesystem entry: '+src);}}
function pathExists(path){try{lstatSync(path);return true;}catch(error){if(error?.code==='ENOENT')return false;throw error;}}
function assertSafeLiveTree(path){let meta;try{meta=lstatSync(path);}catch(error){if(error?.code==='ENOENT')return;throw error;}if(meta.isSymbolicLink()||!meta.isDirectory())throw Error('Live directory must be a real directory: '+path);for(const name of readdirSync(path)){const child=join(path,name),entry=lstatSync(child);if(entry.isSymbolicLink())throw Error('Live private tree contains a symbolic link: '+child);if(entry.isDirectory())assertSafeLiveTree(child);else if(!entry.isFile())throw Error('Live private tree contains unsupported entry: '+child);}}
for(const name of names)assertSafeLiveTree(join(data,name));
try{
 mkdirSync(stage,{recursive:true,mode:0o700});mkdirSync(safety,{recursive:true,mode:0o700});
 for(const name of names){const current=join(data,name);copyVerifiedTree(join(source,name),join(stage,name));if(pathExists(current))copyVerifiedTree(current,join(safety,name));}
 for(const name of names){const current=join(data,name),incoming=join(stage,name);if(pathExists(current))rmSync(current,{recursive:true,force:true});renameSync(incoming,current);}
 rmSync(stage,{recursive:true,force:true});process.stdout.write('Private files restored and SHA-256 verified. Safety copy: '+safety+'\n');
}catch(error){
 for(const name of names){const current=join(data,name),old=join(safety,name);try{if(pathExists(current))rmSync(current,{recursive:true,force:true});if(pathExists(old))renameSync(old,current);}catch{}}
 try{rmSync(stage,{recursive:true,force:true});}catch{}
 process.stderr.write(String(error?.message||error)+'\n');process.exit(1);
}
