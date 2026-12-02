import {DatabaseSync} from 'node:sqlite';
import {copyFileSync,existsSync,mkdirSync,rmSync,chmodSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
const source=resolve(process.argv[2]||'');if(!process.argv[2]||!existsSync(source)){process.stderr.write('Usage: npm run restore:lpk-db -- /path/to/backup.sqlite\\n');process.exit(1);}
const checkDb=new DatabaseSync(source);const integrity=checkDb.prepare('PRAGMA integrity_check').get(),fk=checkDb.prepare('PRAGMA foreign_key_check').all();checkDb.close();
if(integrity.integrity_check!=='ok'||fk.length){process.stderr.write('Backup is not valid; restore cancelled.\\n');process.exit(1);}
const data=resolve(process.env.LPK_DATA_DIR||'var/lpk'),target=resolve(data,'lpk.sqlite');mkdirSync(data,{recursive:true,mode:0o700});
if(existsSync(target)){const safety=target+'.pre-restore-'+new Date().toISOString().replace(/[:.]/g,'-');copyFileSync(target,safety);chmodSync(safety,0o600);process.stdout.write('Safety copy: '+safety+'\\n');}
rmSync(target+'-wal',{force:true});rmSync(target+'-shm',{force:true});copyFileSync(source,target);chmodSync(target,0o600);
const restored=new DatabaseSync(target);const result=restored.prepare('PRAGMA integrity_check').get(),violations=restored.prepare('PRAGMA foreign_key_check').all();restored.close();
if(result.integrity_check!=='ok'||violations.length){process.stderr.write('Restored database verification failed. Restore from the safety copy.\\n');process.exit(1);}
process.stdout.write('Restore verified: '+target+'\\n');