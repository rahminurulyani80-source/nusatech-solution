import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,cpSync,readdirSync,readFileSync,writeFileSync,renameSync,rmSync,lstatSync,chmodSync} from 'node:fs';
import {dirname,resolve,relative,join,sep} from 'node:path';

const data=resolve(process.env.LPK_DATA_DIR||'var/lpk');
const names=['private-assets','private-documents'];
const sources=names.map(name=>({name,path:resolve(data,name)}));
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const target=resolve(process.argv[2]||resolve('backups/lpk','private-files-'+stamp));
const staged=target+'.tmp-'+process.pid;
const inside=(parent,child)=>{const rel=relative(parent,child);return rel===''||(!rel.startsWith('..'+sep)&&rel!=='..'&&!rel.startsWith(sep));};
const fail=message=>{process.stderr.write(message+'\n');process.exit(1);};
function assertRealDirectory(path,label){
 let info;
 try{info=lstatSync(path);}catch{fail(label+' is missing.');}
 if(info.isSymbolicLink()||!info.isDirectory())fail(label+' must be a real directory, not a symlink.');
}
const present=sources.filter(x=>existsSync(x.path)||(()=>{try{lstatSync(x.path);return true;}catch{return false;}})());
if(!present.length)fail('No private asset/document directories found.');
for(const item of present)assertRealDirectory(item.path,item.name);
if(present.some(item=>inside(item.path,target)||inside(target,item.path)))fail('Backup destination must be outside private asset/document source directories.');
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const entries=[];
function validateSourceTree(dir){
 for(const name of readdirSync(dir)){
  const file=join(dir,name),meta=lstatSync(file);
  if(meta.isSymbolicLink())throw Error('Symbolic links are not allowed in private-file backups: '+file);
  if(meta.isDirectory())validateSourceTree(file);
  else if(!meta.isFile())throw Error('Unsupported filesystem entry: '+file);
 }
}
function walk(root,dir){
 for(const name of readdirSync(dir)){
  const file=join(dir,name),rel=relative(root,file),meta=lstatSync(file);
  if(meta.isSymbolicLink())throw Error('Symbolic links are not allowed in private-file backups: '+rel);
  if(meta.isDirectory())walk(root,file);
  else if(meta.isFile())entries.push({path:rel.split(sep).join('/'),sha256:digest(file),size:meta.size});
  else throw Error('Unsupported filesystem entry: '+rel);
 }
}
try{
 mkdirSync(dirname(target),{recursive:true,mode:0o700});
 for(const candidate of [target,staged]){
  try{lstatSync(candidate);throw Error('Backup destination or staging path already exists; refusing to overwrite.');}
  catch(error){if(error?.code!=='ENOENT')throw error;}
 }
 mkdirSync(staged,{recursive:true,mode:0o700});
 for(const item of present)validateSourceTree(item.path);
 for(const item of sources){
  const destination=join(staged,item.name);
  if(present.some(source=>source.name===item.name))cpSync(item.path,destination,{recursive:true,errorOnExist:true});
  else mkdirSync(destination,{recursive:true,mode:0o700});
 }
 // Validate the complete staged tree again after copy, before publishing it.
 for(const item of present)walk(staged,join(staged,item.name));
 writeFileSync(join(staged,'manifest.json'),JSON.stringify({format:'nusatech-lpk-private-files-v1',createdAt:new Date().toISOString(),files:entries},null,2),{mode:0o600,flag:'wx'});
 chmodSync(staged,0o700);
 renameSync(staged,target);
 process.stdout.write('Private files backup created: '+target+' ('+entries.length+' files, SHA-256 manifest)\n');
}catch(error){
 try{rmSync(staged,{recursive:true,force:true});}catch{}
 process.stderr.write(String(error?.message||error)+'\n');
 process.exitCode=1;
}
