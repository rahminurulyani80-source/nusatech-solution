import {DatabaseSync} from 'node:sqlite';
import {existsSync,mkdirSync,chmodSync,unlinkSync,renameSync,openSync,closeSync,rmSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {dirname,resolve} from 'node:path';
const data=resolve(process.env.LPK_DATA_DIR||'var/lpk'),source=resolve(data,'lpk.sqlite');
if(!existsSync(source)){process.stderr.write('LPK database not found: '+source+'\\n');process.exit(1);}
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const target=resolve(process.argv[2]||resolve('backups/lpk','lpk-'+stamp+'.sqlite'));
if(target===source){process.stderr.write('Backup target must differ from the live database.\\n');process.exit(1);}
if(existsSync(target)){process.stderr.write('Backup target already exists; refusing to overwrite: '+target+'\\n');process.exit(1);}
mkdirSync(dirname(target),{recursive:true,mode:0o700});
// Serialize backup attempts for the same destination and keep the temporary
// snapshot on the same filesystem so publication can use an atomic rename.
const lock=target+'.lock',staged=target+'.tmp-'+randomUUID();
let lockFd=null,db=null;
try{
 lockFd=openSync(lock,'wx',0o600);
 if(existsSync(target))throw Error('Backup target already exists; refusing to overwrite: '+target);
 db=new DatabaseSync(source);
 const check=db.prepare('PRAGMA integrity_check').get(),fk=db.prepare('PRAGMA foreign_key_check').all();
 if(check.integrity_check!=='ok'||fk.length)throw Error('Database integrity/foreign-key check failed.');
 // VACUUM INTO takes a consistent SQLite snapshot, including committed WAL pages.
 const sqlLiteral="'"+staged.replace(/'/g,"''")+"'";
 db.exec('VACUUM INTO '+sqlLiteral);
 db.close();db=null;
 chmodSync(staged,0o600);
 const verify=new DatabaseSync(staged,{readOnly:true});
 const result=verify.prepare('PRAGMA integrity_check').get(),violations=verify.prepare('PRAGMA foreign_key_check').all();
 verify.close();
 if(result.integrity_check!=='ok'||violations.length)throw Error('Backup integrity/foreign-key verification failed.');
 if(existsSync(target))throw Error('Backup target appeared during snapshot; refusing to overwrite: '+target);
 renameSync(staged,target);
 process.stdout.write('Backup verified: '+target+'\\n');
}catch(error){
 try{db?.close();}catch{}
 try{if(existsSync(staged))unlinkSync(staged);}catch{}
 process.stderr.write(String(error?.message||error)+'\\n');process.exitCode=1;
}finally{
 try{if(lockFd!==null)closeSync(lockFd);}catch{}
 try{if(lockFd!==null)rmSync(lock,{force:true});}catch{}
}
