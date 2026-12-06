import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,cpSync,readdirSync,readFileSync,writeFileSync,renameSync,rmSync,lstatSync,statSync,chmodSync} from 'node:fs';
import {dirname,resolve,relative,join} from 'node:path';

const data=resolve(process.env.LPK_DATA_DIR||'var/lpk');
const sources=['private-assets','private-documents'].map(name=>({name,path:resolve(data,name)}));
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const target=resolve(process.argv[2]||resolve('backups/lpk','private-files-'+stamp));
const staged=target+'.tmp-'+process.pid;
if(!sources.some(x=>existsSync(x.path))){process.stderr.write('No private asset/document directories found.\n');process.exit(1);}
if(existsSync(target)||existsSync(staged)){process.stderr.write('Backup destination already exists; refusing to overwrite.\n');process.exit(1);}
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const entries=[];
function walk(root,dir){for(const name of readdirSync(dir)){const file=join(dir,name),rel=relative(root,file),meta=lstatSync(file);if(meta.isSymbolicLink())throw Error('Symbolic links are not allowed in private-file backups: '+rel);if(meta.isDirectory())walk(root,file);else if(meta.isFile())entries.push({path:rel,sha256:digest(file),size:meta.size});else throw Error('Unsupported filesystem entry: '+rel);}}
try{
 mkdirSync(dirname(target),{recursive:true,mode:0o700});mkdirSync(staged,{recursive:true,mode:0o700});
 for(const item of sources){if(!existsSync(item.path))continue;cpSync(item.path,join(staged,item.name),{recursive:true,errorOnExist:true});walk(staged,join(staged,item.name));}
 writeFileSync(join(staged,'manifest.json'),JSON.stringify({format:'nusatech-lpk-private-files-v1',createdAt:new Date().toISOString(),files:entries},null,2),{mode:0o600,flag:'wx'});
 chmodSync(staged,0o700);renameSync(staged,target);
 process.stdout.write('Private files backup created: '+target+' ('+entries.length+' files, SHA-256 manifest)\n');
}catch(error){try{rmSync(staged,{recursive:true,force:true});}catch{}process.stderr.write(String(error?.message||error)+'\n');process.exitCode=1;}
