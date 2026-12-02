import {DatabaseSync} from 'node:sqlite';
import {copyFileSync,existsSync,mkdirSync,chmodSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
const data=resolve(process.env.LPK_DATA_DIR||'var/lpk'),source=resolve(data,'lpk.sqlite');
if(!existsSync(source)){process.stderr.write('LPK database not found: '+source+'\\n');process.exit(1);}
const db=new DatabaseSync(source);const check=db.prepare('PRAGMA integrity_check').get();const fk=db.prepare('PRAGMA foreign_key_check').all();db.close();
if(check.integrity_check!=='ok'||fk.length){process.stderr.write('Database integrity/foreign-key check failed.\\n');process.exit(1);}
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const target=resolve(process.argv[2]||resolve('backups/lpk','lpk-'+stamp+'.sqlite'));
mkdirSync(dirname(target),{recursive:true,mode:0o700});copyFileSync(source,target);chmodSync(target,0o600);
const verify=new DatabaseSync(target);const result=verify.prepare('PRAGMA integrity_check').get();verify.close();
if(result.integrity_check!=='ok'){process.stderr.write('Backup verification failed.\\n');process.exit(1);}
process.stdout.write('Backup verified: '+target+'\\n');