import {DatabaseSync} from 'node:sqlite';
import {copyFileSync,existsSync,mkdirSync,rmSync,chmodSync,renameSync} from 'node:fs';
import {resolve,dirname} from 'node:path';

const source=resolve(process.argv[2]||'');
if(!process.argv[2]||!existsSync(source)){
 process.stderr.write('Usage: npm run restore:lpk-db -- /path/to/backup.sqlite\\n');
 process.exit(1);
}
const data=resolve(process.env.LPK_DATA_DIR||'var/lpk'),target=resolve(data,'lpk.sqlite');
if(source===target){
 process.stderr.write('Restore source must be a backup file, not the live database.\\n');
 process.exit(1);
}
let checkDb;
try{
 checkDb=new DatabaseSync(source,{readOnly:true});
 const integrity=checkDb.prepare('PRAGMA integrity_check').get(),fk=checkDb.prepare('PRAGMA foreign_key_check').all();
 if(integrity.integrity_check!=='ok'||fk.length)throw Error('Backup is not valid; restore cancelled.');
} catch(error){
 try{checkDb?.close();}catch{}
 process.stderr.write(String(error?.message||error)+'\\n');
 process.exit(1);
}
checkDb.close();

mkdirSync(data,{recursive:true,mode:0o700});
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const staged=resolve(data,'.lpk-restore-'+stamp+'.tmp');
let safety=null;
try{
 // Stage and verify the replacement before touching the current database.
 copyFileSync(source,staged);
 chmodSync(staged,0o600);
 const stagedDb=new DatabaseSync(staged,{readOnly:true});
 const stagedIntegrity=stagedDb.prepare('PRAGMA integrity_check').get(),stagedFk=stagedDb.prepare('PRAGMA foreign_key_check').all();
 stagedDb.close();
 if(stagedIntegrity.integrity_check!=='ok'||stagedFk.length)throw Error('Staged restore verification failed; current database was not replaced.');
 if(existsSync(target)){
  safety=target+'.pre-restore-'+stamp;
  copyFileSync(target,safety);
  chmodSync(safety,0o600);
  process.stdout.write('Safety copy: '+safety+'\\n');
 }
 // Operator must stop the service first; replace the database atomically.
 rmSync(target+'-wal',{force:true});
 rmSync(target+'-shm',{force:true});
 renameSync(staged,target);
 chmodSync(target,0o600);
 const restored=new DatabaseSync(target,{readOnly:true});
 const result=restored.prepare('PRAGMA integrity_check').get(),violations=restored.prepare('PRAGMA foreign_key_check').all();
 restored.close();
 if(result.integrity_check!=='ok'||violations.length){
  if(safety){copyFileSync(safety,target);chmodSync(target,0o600);}
  throw Error('Restored database verification failed; previous database safety copy was restored where available.');
 }
 process.stdout.write('Restore verified: '+target+'\\n');
} catch(error){
 try{if(existsSync(staged))rmSync(staged,{force:true});}catch{}
 process.stderr.write(String(error?.message||error)+'\\n');
 process.exit(1);
}
