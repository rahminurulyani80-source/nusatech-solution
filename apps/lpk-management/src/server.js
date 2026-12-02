import http from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..'),DATA=resolve(process.env.LPK_DATA_DIR||resolve(ROOT,'../../var/lpk'));
mkdirSync(DATA,{recursive:true,mode:0o700});
const db=new DatabaseSync(resolve(DATA,'lpk.sqlite'));db.exec(readFileSync(resolve(ROOT,'migrations/001_initial.sql'),'utf8'));db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
const HOST=process.env.LPK_HOST||'127.0.0.1',PORT=Number(process.env.LPK_PORT||8789),COOKIE='lpk_session',DAY=86400000;
const hash=s=>createHash('sha256').update(s).digest('hex');
const send=(res,status,data,headers={})=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers});res.end(JSON.stringify(data));};
const body=req=>new Promise((ok,no)=>{let s='';req.on('data',c=>{s+=c;if(s.length>1e6)no(Error('Payload too large'));});req.on('end',()=>{try{ok(s?JSON.parse(s):{});}catch{no(Error('Invalid JSON'));}});req.on('error',no);});
const cookies=s=>Object.fromEntries((s||'').split(';').map(x=>x.trim().split('=').map(decodeURIComponent)).filter(x=>x.length===2));
const verify=(pw,stored)=>{const [salt,h]=stored.split(':');const a=scryptSync(pw,salt,64),b=Buffer.from(h,'hex');return a.length===b.length&&timingSafeEqual(a,b);};
const audit=(u,action,entity,id)=>db.prepare('INSERT INTO audit_log(user_id,action,entity,entity_id) VALUES(?,?,?,?)').run(u?.user_id||null,action,entity,id??null);
const admin=u=>['super_admin','lpk_admin'].includes(u.role);
const auth=req=>{const t=cookies(req.headers.cookie)[COOKIE];return t?db.prepare('SELECT s.*,u.id user_id,u.email,u.name,u.role,u.participant_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND expires_at>? AND u.active=1').get(hash(t),new Date().toISOString()):null;};
const staticFile=(res)=>{const p=resolve(ROOT,'public/index.html');res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});res.end(readFileSync(p));};
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&url.pathname==='/api/health')return send(res,200,{ok:true,app:'LPK Management'});
 if(req.method==='GET'&&url.pathname==='/')return staticFile(res);
 if(req.method==='POST'&&url.pathname==='/api/login'){
  const b=await body(req),u=db.prepare('SELECT * FROM users WHERE email=? COLLATE NOCASE AND active=1').get(String(b.email||'').trim());
  if(!u||!verify(String(b.password||''),u.password_hash))return send(res,401,{error:'Email atau password salah'});
  const token=randomBytes(32).toString('hex'),csrf=randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions(token_hash,user_id,csrf_token,expires_at) VALUES(?,?,?,?)').run(hash(token),u.id,csrf,new Date(Date.now()+8*DAY).toISOString());
  audit({user_id:u.id},'LOGIN','user',u.id);res.setHeader('set-cookie',COOKIE+'='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=691200');
  return send(res,200,{user:{id:u.id,name:u.name,email:u.email,role:u.role},csrfToken:csrf});
 }
 const u=auth(req);
 if(req.method==='POST'&&url.pathname==='/api/logout'){if(!u)return send(res,401,{error:'Login required'});if(req.headers['x-csrf-token']!==u.csrf_token)return send(res,403,{error:'CSRF invalid'});db.prepare('DELETE FROM sessions WHERE token_hash=?').run(u.token_hash);res.setHeader('set-cookie',COOKIE+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true});}
 if(!u)return send(res,401,{error:'Login required'});
 if(req.method!=='GET'&&req.headers['x-csrf-token']!==u.csrf_token)return send(res,403,{error:'CSRF invalid'});
 if(req.method==='GET'&&url.pathname==='/api/me')return send(res,200,{user:{id:u.user_id,name:u.name,email:u.email,role:u.role},csrfToken:u.csrf_token});
 if(req.method==='GET'&&url.pathname==='/api/dashboard'){const n=t=>db.prepare('SELECT COUNT(*) n FROM '+t).get().n;return send(res,200,{programs:n('programs'),participants:n('participants'),attendanceToday:db.prepare("SELECT COUNT(*) n FROM attendance WHERE class_date=date('now','localtime') AND status='present'").get().n,exams:n('exams'),certificates:n('certificates')});}
 if(req.method==='POST'&&url.pathname==='/api/users'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const b=await body(req),role=String(b.role||'');
  if(!b.email||!b.name||!b.password||String(b.password).length<14||!['lpk_admin','instructor','assessor','participant'].includes(role))return send(res,400,{error:'Email, nama, password minimal 14 karakter dan role valid wajib diisi'});
  if(u.role!=='super_admin'&&role==='lpk_admin')return send(res,403,{error:'Hanya super admin dapat membuat admin LPK'});
  const salt=randomBytes(16).toString('hex'),pw=salt+':'+scryptSync(String(b.password),salt,64).toString('hex');
  const participantId=role==='participant'?Number(b.participantId):null;
  if(role==='participant'&&!participantId)return send(res,400,{error:'Akun peserta wajib terhubung ke data peserta'});
  const r=db.prepare('INSERT INTO users(email,name,password_hash,role,participant_id) VALUES(?,?,?,?,?)').run(String(b.email).trim(),String(b.name).trim(),pw,role,participantId);
  audit(u,'CREATE','user',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});
 }
 if(req.method==='GET'&&url.pathname==='/api/programs')return send(res,200,{items:db.prepare('SELECT * FROM programs ORDER BY name').all()});
 if(req.method==='POST'&&url.pathname==='/api/programs'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.code||!b.name)return send(res,400,{error:'Kode dan nama wajib'});const r=db.prepare('INSERT INTO programs(code,name,description,duration_hours) VALUES(?,?,?,?)').run(b.code,b.name,b.description||'',Math.max(0,Number(b.durationHours)||0));audit(u,'CREATE','program',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 if(req.method==='GET'&&url.pathname==='/api/participants')return send(res,200,{items:db.prepare('SELECT p.*,pr.name program_name FROM participants p LEFT JOIN programs pr ON pr.id=p.program_id ORDER BY p.id DESC').all()});
 if(req.method==='POST'&&url.pathname==='/api/participants'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.registrationNo||!b.name)return send(res,400,{error:'Nomor registrasi dan nama wajib'});const r=db.prepare('INSERT INTO participants(registration_no,name,email,phone,program_id,status) VALUES(?,?,?,?,?,?)').run(b.registrationNo,b.name,b.email||'',b.phone||'',b.programId?Number(b.programId):null,b.status||'registered');audit(u,'CREATE','participant',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 if(req.method==='GET'&&url.pathname==='/api/attendance')return send(res,200,{items:db.prepare('SELECT a.*,p.registration_no,p.name FROM attendance a JOIN participants p ON p.id=a.participant_id ORDER BY class_date DESC LIMIT 500').all()});
 if(req.method==='POST'&&url.pathname==='/api/attendance'){if(!['super_admin','lpk_admin','instructor'].includes(u.role))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.participantId||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||!['present','late','sick','permission','absent'].includes(b.status))return send(res,400,{error:'Data kehadiran tidak valid'});db.prepare('INSERT INTO attendance(participant_id,class_date,status,note,recorded_by) VALUES(?,?,?,?,?) ON CONFLICT(participant_id,class_date) DO UPDATE SET status=excluded.status,note=excluded.note,recorded_by=excluded.recorded_by').run(Number(b.participantId),b.date,b.status,b.note||'',u.user_id);audit(u,'UPSERT','attendance',b.participantId);return send(res,201,{ok:true});}
 if(req.method==='GET'&&url.pathname==='/api/exams')return send(res,200,{items:db.prepare('SELECT e.*,p.name program_name,(SELECT COUNT(*) FROM questions q WHERE q.exam_id=e.id) question_count FROM exams e LEFT JOIN programs p ON p.id=e.program_id ORDER BY e.id DESC').all()});
 if(req.method==='POST'&&url.pathname==='/api/exams'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.title)return send(res,400,{error:'Judul wajib'});const r=db.prepare('INSERT INTO exams(program_id,title,duration_minutes,passing_score) VALUES(?,?,?,?)').run(b.programId?Number(b.programId):null,b.title,Number(b.durationMinutes)||60,Number(b.passingScore)||70);audit(u,'CREATE','exam',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 const qm=url.pathname.match(/^\/api\/exams\/(\d+)\/questions$/);
 if(req.method==='POST'&&qm){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.prompt||!['A','B','C','D'].includes(b.correctOption)||!b.optionA||!b.optionB||!b.optionC||!b.optionD)return send(res,400,{error:'Pertanyaan dan opsi A-D wajib'});const r=db.prepare('INSERT INTO questions(exam_id,prompt,option_a,option_b,option_c,option_d,correct_option,points,position) VALUES(?,?,?,?,?,?,?,?,?)').run(Number(qm[1]),b.prompt,b.optionA,b.optionB,b.optionC,b.optionD,b.correctOption,Math.max(1,Number(b.points)||1),Number(b.position)||0);audit(u,'CREATE','question',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 const pm=url.pathname.match(/^\/api\/exams\/(\d+)\/publish$/);
 if(req.method==='POST'&&pm){if(!admin(u))return send(res,403,{error:'Forbidden'});const id=Number(pm[1]),n=db.prepare('SELECT COUNT(*) n FROM questions WHERE exam_id=?').get(id).n;if(!n)return send(res,400,{error:'Minimal satu soal wajib'});db.prepare('UPDATE exams SET published=1 WHERE id=?').run(id);audit(u,'PUBLISH','exam',id);return send(res,200,{ok:true});}
 if(req.method==='POST'&&url.pathname==='/api/attempts'){const b=await body(req),exam=db.prepare('SELECT * FROM exams WHERE id=? AND published=1').get(Number(b.examId)),pid=Number(b.participantId);if(!exam||!db.prepare('SELECT id FROM participants WHERE id=?').get(pid))return send(res,404,{error:'Ujian/peserta tidak ditemukan'});if(u.role==='participant'&&u.participant_id!==pid)return send(res,403,{error:'Peserta hanya dapat mengikuti ujiannya sendiri'});const qs=db.prepare('SELECT id,prompt,option_a,option_b,option_c,option_d,points FROM questions WHERE exam_id=? ORDER BY position,id').all(exam.id);if(!qs.length)return send(res,400,{error:'Belum ada soal'});const r=db.prepare('INSERT INTO attempts(exam_id,participant_id) VALUES(?,?)').run(exam.id,pid);audit(u,'START','attempt',r.lastInsertRowid);return send(res,201,{attemptId:Number(r.lastInsertRowid),durationMinutes:exam.duration_minutes,questions:qs.map(q=>({id:q.id,prompt:q.prompt,options:{A:q.option_a,B:q.option_b,C:q.option_c,D:q.option_d}}))});}
 const sm=url.pathname.match(/^\/api\/attempts\/(\d+)\/submit$/);
 if(req.method==='POST'&&sm){const b=await body(req),id=Number(sm[1]),a=db.prepare('SELECT * FROM attempts WHERE id=? AND submitted_at IS NULL').get(id);if(!a)return send(res,404,{error:'Ujian tidak ditemukan/sudah dikirim'});if(u.role==='participant'&&u.participant_id!==a.participant_id)return send(res,403,{error:'Percobaan ujian bukan milik akun ini'});const e=db.prepare('SELECT * FROM exams WHERE id=?').get(a.exam_id);if(Date.now()-Date.parse(a.started_at+'Z')>e.duration_minutes*60000)return send(res,400,{error:'Waktu ujian habis'});const qs=db.prepare('SELECT id,correct_option,points FROM questions WHERE exam_id=?').all(a.exam_id);let score=0,total=0;const ins=db.prepare('INSERT INTO answers(attempt_id,question_id,selected_option,is_correct) VALUES(?,?,?,?)');for(const q of qs){total+=q.points;const ans=(b.answers||[]).find(x=>Number(x.questionId)===q.id),ok=ans?.option===q.correct_option;if(ok)score+=q.points;ins.run(id,q.id,ans?.option||null,ok?1:0);}const pct=total?Math.round(score/total*10000)/100:0,passed=pct>=e.passing_score?1:0;db.prepare('UPDATE attempts SET submitted_at=CURRENT_TIMESTAMP,score=?,passed=? WHERE id=?').run(pct,passed,id);audit(u,'SUBMIT','attempt',id);return send(res,200,{score:pct,passed:Boolean(passed),passingScore:e.passing_score});}
 if(req.method==='GET'&&url.pathname==='/api/results'){const sql='SELECT a.id,a.score,a.passed,a.started_at,a.submitted_at,e.title exam_title,p.registration_no,p.name participant_name FROM attempts a JOIN exams e ON e.id=a.exam_id JOIN participants p ON p.id=a.participant_id WHERE a.submitted_at IS NOT NULL';const items=u.role==='participant'?db.prepare(sql+' AND p.id=? ORDER BY a.id DESC').all(u.participant_id):db.prepare(sql+' ORDER BY a.id DESC').all();return send(res,200,{items});}
 if(req.method==='GET'&&url.pathname==='/api/audit'){if(!admin(u))return send(res,403,{error:'Forbidden'});return send(res,200,{items:db.prepare('SELECT a.*,u.name user_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 200').all()});}
 return send(res,404,{error:'Not found'});
 }catch(e){return send(res,String(e.message).includes('UNIQUE constraint')?409:400,{error:String(e.message)});}});
server.listen(PORT,HOST,()=>process.stdout.write('LPK Management listening on http://'+HOST+':'+PORT+'\n'));
export {server,db};