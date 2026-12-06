import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,cpSync,readdirSync,readFileSync,renameSync,rmSync,statSync,chmodSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';

const source=resolve(process.argv[2]||'');
if(!process.argv[2]||!existsSync(source)){process.stderr.write('Usage: npm run restore:lpk-private-files -- /path/to/private-files-backup\n');process.exit(1);}
const manifestPath=join(source,'manifest.json');
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
let manifest;
try{manifest=JSON.parse(readFileSync(manifestPath,'utf8'));}catch{process.stderr.write('Backup manifest missing or invalid.\n');process.exit(1);}
if(manifest.format!=='nusatech-lpk-private-files-v1'||!Array.isArray(manifest.files)){process.stderr.write('Unsupported private-files backup format.\n');process.exit(1);}
for(const item of manifest.files){
 if(typeof item.path!=='string'||item.path.startsWith('/')||item.path.split(/[\\/]/).includes('..')||!['private-assets','private-documents'].includes(item.path.split(/[\\/]/)[0])){process.stderr.write('Unsafe path in backup manifest.\n');process.exit(1);}
 const file=resolve(source,item.path);
 if(!file.startsWith(source+'/')||!existsSync(file)||!statSync(file).isFile()||digest(file)!==item.sha256||statSync(file).size!==item.size){process.stderr.write('Backup file verification failed: '+item.path+'\n');process.exit(1);}
}
const data=resolve(process.env.LPK_DATA_DIR||'var/lpk'),stamp=new Date().toISOString().replace(/[:.]/g,'-'),stage=resolve(data,'.private-restore-'+stamp);
const names=['private-assets','private-documents'],safety=resolve(data,'.private-before-restore-'+stamp);
mkdirSync(data,{recursive:true,mode:0o700});
try{
 mkdirSync(stage,{recursive:true,mode:0o700});mkdirSync(safety,{recursive:true,mode:0o700});
 for(const name of names){const incoming=join(source,name),current=join(data,name);if(existsSync(incoming))cpSync(incoming,join(stage,name),{recursive:true});if(existsSync(current))cpSync(current,join(safety,name),{recursive:true});}
 for(const name of names){const current=join(data,name),incoming=join(stage,name);if(existsSync(current))rmSync(current,{recursive:true,force:true});if(existsSync(incoming))renameSync(incoming,current);}
 rmSync(stage,{recursive:true,force:true});process.stdout.write('Private files restored and SHA-256 verified. Safety copy: '+safety+'\n');
}catch(error){
 for(const name of names){const current=join(data,name),old=join(safety,name);try{if(existsSync(current))rmSync(current,{recursive:true,force:true});if(existsSync(old))renameSync(old,current);}catch{}}
 try{rmSync(stage,{recursive:true,force:true});}catch{}
 process.stderr.write(String(error?.message||error)+'\n');process.exit(1);
}
