import http from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..'),DATA=resolve(process.env.LPK_DATA_DIR||resolve(ROOT,'../../var/lpk'));
mkdirSync(DATA,{recursive:true,mode:0o700});
const db=new DatabaseSync(resolve(DATA,'lpk.sqlite'));db.exec(readFileSync(resolve(ROOT,'migrations/001_initial.sql'),'utf8'));db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
const applicationColumns=new Set(db.prepare('PRAGMA table_info(applications)').all().map(x=>x.name));if(!applicationColumns.has('consent_at'))db.exec('ALTER TABLE applications ADD COLUMN consent_at TEXT');if(!applicationColumns.has('consent_version'))db.exec('ALTER TABLE applications ADD COLUMN consent_version TEXT');
const HOST=process.env.LPK_HOST||'127.0.0.1',PORT=Number(process.env.LPK_PORT||8789),COOKIE='lpk_session',DAY=86400000,PRIVACY_VERSION='LPK-PRIVACY-2026-12-03-v1';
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
 if(req.method==='GET'&&url.pathname.startsWith('/api/certificates/verify/')){const no=decodeURIComponent(url.pathname.split('/').pop());const cert=db.prepare('SELECT c.certificate_no,c.issued_at,c.status,p.name participant_name,pr.name program_name FROM certificates c JOIN participants p ON p.id=c.participant_id LEFT JOIN programs pr ON pr.id=c.program_id WHERE c.certificate_no=?').get(no);return cert?send(res,200,{valid:cert.status==='valid',certificate:cert}):send(res,404,{valid:false,error:'Sertifikat tidak ditemukan'});}
 if(req.method==='GET'&&url.pathname==='/')return staticFile(res);
 if(req.method==='GET'&&url.pathname==='/privacy'){
  const p=resolve(ROOT,'public/privacy.html');res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});return res.end(readFileSync(p));
 }
 if(req.method==='GET'&&url.pathname==='/apply'){
  const p=resolve(ROOT,'public/apply.html');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});return res.end(readFileSync(p));
 }
 if(req.method==='GET'&&url.pathname==='/api/public/programs'){
  return send(res,200,{items:db.prepare('SELECT id,code,name,duration_hours FROM programs WHERE active=1 ORDER BY name').all()});
 }
 if(req.method==='POST'&&url.pathname==='/api/public/applications'){
  const b=await body(req),ip=req.socket.remoteAddress||'unknown',attemptKey=hash('public-application|'+ip),now=new Date();
  const throttle=db.prepare('SELECT * FROM login_attempts WHERE attempt_key=?').get(attemptKey);
  if(throttle?.locked_until&&Date.parse(throttle.locked_until)>now.getTime())return send(res,429,{error:'Terlalu banyak pendaftaran dari jaringan ini. Silakan coba lagi 15 menit.'});
  const sameWindow=throttle&&now.getTime()-Date.parse(throttle.window_started_at)<15*60*1000;
  const failures=sameWindow?throttle.failures+1:1,windowStart=sameWindow?throttle.window_started_at:now.toISOString();
  const locked=failures>=5?new Date(now.getTime()+15*60*1000).toISOString():null;
  db.prepare('INSERT INTO login_attempts(attempt_key,failures,window_started_at,locked_until) VALUES(?,?,?,?) ON CONFLICT(attempt_key) DO UPDATE SET failures=excluded.failures,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until').run(attemptKey,failures,windowStart,locked);
  if(locked)return send(res,429,{error:'Terlalu banyak pendaftaran dari jaringan ini. Silakan coba lagi 15 menit.'});
  const name=String(b.applicantName||'').trim(),email=String(b.email||'').trim(),phone=String(b.phone||'').trim(),programId=Number(b.programId);
  if(String(b.website||'').trim())return send(res,400,{error:'Permintaan tidak valid'});
  if(b.consent!==true)return send(res,400,{error:'Persetujuan pemrosesan data wajib diberikan'});
  if(name.length<2||name.length>160||!/^[-+() 0-9]{8,24}$/.test(phone)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!Number.isSafeInteger(programId)||!db.prepare('SELECT id FROM programs WHERE id=? AND active=1').get(programId))return send(res,400,{error:'Nama, email, nomor telepon, dan program aktif wajib diisi dengan benar'});
  const applicationNo='WEB-'+new Date().toISOString().slice(0,10).replace(/-/g,'')+'-'+randomBytes(4).toString('hex').toUpperCase();
  const result=db.prepare('INSERT INTO applications(application_no,applicant_name,email,phone,program_id,education,address,notes,consent_at,consent_version) VALUES(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,?)').run(applicationNo,name,email,phone,programId,String(b.education||'').trim().slice(0,80),String(b.address||'').trim().slice(0,500),'Dikirim melalui portal pendaftaran publik',PRIVACY_VERSION);
  return send(res,201,{ok:true,applicationNo,status:'pending',message:'Pendaftaran diterima. Simpan nomor pendaftaran untuk komunikasi dengan LPK.'});
 }

 if(req.method==='POST'&&url.pathname==='/api/login'){
  const b=await body(req),email=String(b.email||'').trim(),attemptKey=hash(email.toLowerCase()+'|'+(req.socket.remoteAddress||'unknown')),now=new Date(),record=db.prepare('SELECT * FROM login_attempts WHERE attempt_key=?').get(attemptKey);
  if(record?.locked_until&&Date.parse(record.locked_until)>now.getTime())return send(res,429,{error:'Terlalu banyak percobaan login. Coba lagi 15 menit.'});
  const user=db.prepare('SELECT * FROM users WHERE email=? COLLATE NOCASE AND active=1').get(email);
  if(!user||!verify(String(b.password||''),user.password_hash)){const sameWindow=record&&now.getTime()-Date.parse(record.window_started_at)<15*60*1000,failures=sameWindow?record.failures+1:1,windowStart=sameWindow?record.window_started_at:now.toISOString(),locked=failures>=5?new Date(now.getTime()+15*60*1000).toISOString():null;db.prepare('INSERT INTO login_attempts(attempt_key,failures,window_started_at,locked_until) VALUES(?,?,?,?) ON CONFLICT(attempt_key) DO UPDATE SET failures=excluded.failures,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until').run(attemptKey,failures,windowStart,locked);return send(res,401,{error:'Email atau password salah'});}
  db.prepare('DELETE FROM login_attempts WHERE attempt_key=?').run(attemptKey);
  const u=user;
  const token=randomBytes(32).toString('hex'),csrf=randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions(token_hash,user_id,csrf_token,expires_at) VALUES(?,?,?,?)').run(hash(token),u.id,csrf,new Date(Date.now()+8*DAY).toISOString());
  audit({user_id:u.id},'LOGIN','user',u.id);res.setHeader('set-cookie',COOKIE+'='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=691200');
  return send(res,200,{user:{id:u.id,name:u.name,email:u.email,role:u.role,participantId:u.participant_id},csrfToken:csrf});
 }
 const u=auth(req);
 if(req.method==='POST'&&url.pathname==='/api/logout'){if(!u)return send(res,401,{error:'Login required'});if(req.headers['x-csrf-token']!==u.csrf_token)return send(res,403,{error:'CSRF invalid'});db.prepare('DELETE FROM sessions WHERE token_hash=?').run(u.token_hash);res.setHeader('set-cookie',COOKIE+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true});}
 if(!u)return send(res,401,{error:'Login required'});
 if(req.method!=='GET'&&req.headers['x-csrf-token']!==u.csrf_token)return send(res,403,{error:'CSRF invalid'});
 if(req.method==='GET'&&url.pathname==='/api/me')return send(res,200,{user:{id:u.user_id,name:u.name,email:u.email,role:u.role,participantId:u.participant_id},csrfToken:u.csrf_token});
 if(req.method==='GET'&&url.pathname==='/api/admin/sessions'){if(u.role!=='super_admin')return send(res,403,{error:'Forbidden'});return send(res,200,{items:db.prepare('SELECT s.token_hash session_id,s.user_id,u.name user_name,u.email,u.role,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.expires_at>? ORDER BY s.expires_at DESC').all(new Date().toISOString())});}
 const revokeSession=url.pathname.match(/^\/api\/admin\/sessions\/([a-f0-9]{64})$/);
 if(req.method==='DELETE'&&revokeSession){if(u.role!=='super_admin')return send(res,403,{error:'Forbidden'});const sessionId=revokeSession[1];if(sessionId===u.token_hash)return send(res,400,{error:'Tidak dapat mencabut sesi yang sedang digunakan'});const result=db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sessionId);if(!result.changes)return send(res,404,{error:'Sesi tidak ditemukan'});audit(u,'REVOKE','session',null);return send(res,200,{ok:true});}
 if(req.method==='GET'&&url.pathname==='/api/users'){if(!admin(u))return send(res,403,{error:'Forbidden'});return send(res,200,{items:db.prepare('SELECT id,email,name,role,participant_id,active FROM users ORDER BY name').all()});}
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
 if(req.method==='GET'&&url.pathname==='/api/participants'){if(u.role==='assessor')return send(res,403,{error:'Akses asesor belum diaktifkan sampai penugasan asesmen tersedia'});const base='SELECT p.id,p.registration_no,p.name,p.email,p.phone,p.program_id,p.status,pr.name program_name FROM participants p LEFT JOIN programs pr ON pr.id=p.program_id';const items=u.role==='participant'?db.prepare(base+' WHERE p.id=? ORDER BY p.id DESC').all(u.participant_id||-1):u.role==='instructor'?db.prepare(base+' WHERE p.id IN (SELECT m.participant_id FROM cohort_members m JOIN training_sessions s ON s.cohort_id=m.cohort_id WHERE s.instructor_user_id=?) ORDER BY p.id DESC').all(u.user_id):db.prepare(base+' ORDER BY p.id DESC').all();return send(res,200,{items});}
 if(req.method==='GET'&&url.pathname==='/api/application-document-requirements'){if(!admin(u))return send(res,403,{error:'Forbidden'});const programId=Number(url.searchParams.get('programId')||0);return send(res,200,{items:db.prepare('SELECT * FROM application_document_requirements WHERE (?=0 OR program_id=?) ORDER BY program_id,title').all(programId,programId)});}
 if(req.method==='POST'&&url.pathname==='/api/application-document-requirements'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req),programId=Number(b.programId),code=String(b.documentCode||'').trim().toUpperCase(),title=String(b.title||'').trim();if(!Number.isSafeInteger(programId)||!db.prepare('SELECT id FROM programs WHERE id=?').get(programId)||!code||!title)return send(res,400,{error:'Program, kode dokumen, dan nama persyaratan wajib diisi'});const r=db.prepare('INSERT INTO application_document_requirements(program_id,document_code,title,required) VALUES(?,?,?,?)').run(programId,code,title,b.required===false?0:1);audit(u,'CREATE','application_document_requirement',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 const applicationDocuments=url.pathname.match(/^\/api\/applications\/(\d+)\/documents$/);
 if(applicationDocuments){if(!admin(u))return send(res,403,{error:'Forbidden'});const appId=Number(applicationDocuments[1]);if(!db.prepare('SELECT id FROM applications WHERE id=?').get(appId))return send(res,404,{error:'Pendaftaran tidak ditemukan'});if(req.method==='GET')return send(res,200,{items:db.prepare('SELECT d.*,r.document_code,r.title,r.required FROM application_documents d JOIN application_document_requirements r ON r.id=d.requirement_id WHERE d.application_id=? ORDER BY r.title').all(appId)});if(req.method==='POST'){const b=await body(req),requirementId=Number(b.requirementId),fileName=String(b.fileName||'').trim();const reqRow=db.prepare('SELECT id FROM application_document_requirements WHERE id=? AND program_id=(SELECT program_id FROM applications WHERE id=?) AND active=1').get(requirementId,appId);if(!reqRow||!fileName)return send(res,400,{error:'Persyaratan aktif untuk program ini dan nama file wajib valid'});const r=db.prepare("INSERT INTO application_documents(application_id,requirement_id,file_name,file_reference,status) VALUES(?,?,?,?, 'received')").run(appId,requirementId,fileName,String(b.fileReference||'').trim());audit(u,'RECEIVE','application_document',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid),status:'received'});}}
 const applicationDocumentStatus=url.pathname.match(/^\/api\/application-documents\/(\d+)\/status$/);
 if(req.method==='PATCH'&&applicationDocumentStatus){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req),id=Number(applicationDocumentStatus[1]),status=String(b.status||'');if(!['verified','rejected','received'].includes(status))return send(res,400,{error:'Status dokumen tidak valid'});const doc=db.prepare('SELECT id FROM application_documents WHERE id=?').get(id);if(!doc)return send(res,404,{error:'Dokumen tidak ditemukan'});db.prepare('UPDATE application_documents SET status=?,review_note=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?').run(status,String(b.note||'').trim(),u.user_id,id);audit(u,status.toUpperCase(),'application_document',id);return send(res,200,{ok:true,status});}
 if(req.method==='GET'&&url.pathname==='/api/applications'){if(!admin(u))return send(res,403,{error:'Forbidden'});return send(res,200,{items:db.prepare('SELECT a.*,p.name program_name,pt.registration_no FROM applications a JOIN programs p ON p.id=a.program_id LEFT JOIN participants pt ON pt.id=a.participant_id ORDER BY a.created_at DESC,a.id DESC').all()});}
 if(req.method==='POST'&&url.pathname==='/api/applications'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req),name=String(b.applicantName||'').trim(),no=String(b.applicationNo||'').trim(),programId=Number(b.programId);if(!name||!no||!Number.isSafeInteger(programId)||programId<1||!db.prepare('SELECT id FROM programs WHERE id=? AND active=1').get(programId))return send(res,400,{error:'Nomor pendaftaran, nama pemohon, dan program aktif wajib valid'});if(b.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(b.email).trim()))return send(res,400,{error:'Format email tidak valid'});const r=db.prepare('INSERT INTO applications(application_no,applicant_name,email,phone,program_id,education,address,notes) VALUES(?,?,?,?,?,?,?,?)').run(no,name,String(b.email||'').trim(),String(b.phone||'').trim(),programId,String(b.education||'').trim(),String(b.address||'').trim(),String(b.notes||'').trim());audit(u,'CREATE','application',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid),status:'pending'});}
 const applicationDecision=url.pathname.match(/^\/api\/applications\/(\d+)\/decision$/);
 if(req.method==='POST'&&applicationDecision){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req),id=Number(applicationDecision[1]),app=db.prepare('SELECT * FROM applications WHERE id=?').get(id),decision=String(b.decision||'');if(!app)return send(res,404,{error:'Pendaftaran tidak ditemukan'});if(!['under_review','accepted','rejected'].includes(decision))return send(res,400,{error:'Keputusan harus under_review, accepted, atau rejected'});if(app.status==='accepted'||app.status==='rejected')return send(res,409,{error:'Pendaftaran sudah diputuskan dan tidak dapat diubah'});if(decision==='accepted'){const registrationNo=String(b.registrationNo||'').trim();if(!registrationNo)return send(res,400,{error:'Nomor registrasi peserta wajib diisi saat menerima pendaftaran'});const missing=db.prepare('SELECT r.title FROM application_document_requirements r LEFT JOIN application_documents d ON d.requirement_id=r.id AND d.application_id=? AND d.status=\'verified\' WHERE r.program_id=? AND r.active=1 AND r.required=1 AND d.id IS NULL').all(id,app.program_id);if(missing.length)return send(res,422,{error:'Dokumen wajib belum diverifikasi',missingDocuments:missing.map(x=>x.title)});try{db.exec('BEGIN IMMEDIATE');const current=db.prepare('SELECT * FROM applications WHERE id=?').get(id);if(current.status==='accepted'||current.status==='rejected')throw Error('FINAL');const p=db.prepare("INSERT INTO participants(registration_no,name,email,phone,program_id,status) VALUES(?,?,?,?,?,'registered')").run(registrationNo,current.applicant_name,current.email,current.phone,current.program_id);db.prepare("UPDATE applications SET status='accepted',decision_note=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,participant_id=? WHERE id=?").run(String(b.note||'').trim(),u.user_id,p.lastInsertRowid,id);audit(u,'ACCEPT','application',id);db.exec('COMMIT');return send(res,200,{ok:true,status:'accepted',participantId:Number(p.lastInsertRowid)});}catch(e){try{db.exec('ROLLBACK');}catch{}if(e.message==='FINAL')return send(res,409,{error:'Pendaftaran sudah diputuskan'});if(String(e.message).includes('UNIQUE'))return send(res,409,{error:'Nomor registrasi sudah digunakan'});throw e;}}db.prepare('UPDATE applications SET status=?,decision_note=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?').run(decision,String(b.note||'').trim(),u.user_id,id);audit(u,decision.toUpperCase(),'application',id);return send(res,200,{ok:true,status:decision});}
 if(req.method==='POST'&&url.pathname==='/api/participants'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.registrationNo||!b.name)return send(res,400,{error:'Nomor registrasi dan nama wajib'});const r=db.prepare('INSERT INTO participants(registration_no,name,email,phone,program_id,status) VALUES(?,?,?,?,?,?)').run(b.registrationNo,b.name,b.email||'',b.phone||'',b.programId?Number(b.programId):null,b.status||'registered');audit(u,'CREATE','participant',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}

 if(req.method==='GET'&&url.pathname==='/api/cohorts'){if(u.role==='assessor')return send(res,403,{error:'Akses asesor belum diaktifkan sampai penugasan asesmen tersedia'});const sql='SELECT c.*,p.name program_name,(SELECT COUNT(*) FROM cohort_members m WHERE m.cohort_id=c.id) participant_count FROM cohorts c JOIN programs p ON p.id=c.program_id';const items=u.role==='participant'?db.prepare(sql+' JOIN cohort_members mine ON mine.cohort_id=c.id WHERE mine.participant_id=? ORDER BY c.start_date').all(u.participant_id||-1):u.role==='instructor'?db.prepare(sql+' WHERE EXISTS(SELECT 1 FROM training_sessions s WHERE s.cohort_id=c.id AND s.instructor_user_id=?) ORDER BY c.start_date').all(u.user_id):db.prepare(sql+' ORDER BY c.start_date').all();return send(res,200,{items});}
 if(req.method==='POST'&&url.pathname==='/api/cohorts'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.programId||!b.code||!b.name||!b.startDate||!b.endDate||b.endDate<b.startDate)return send(res,400,{error:'Program, kode, nama dan rentang tanggal wajib valid'});const r=db.prepare('INSERT INTO cohorts(program_id,code,name,start_date,end_date) VALUES(?,?,?,?,?)').run(Number(b.programId),b.code,b.name,b.startDate,b.endDate);audit(u,'CREATE','cohort',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 const enrollMatch=url.pathname.match(/^\/api\/cohorts\/(\d+)\/enroll$/);
 if(req.method==='POST'&&enrollMatch){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req),cohort=db.prepare('SELECT * FROM cohorts WHERE id=?').get(Number(enrollMatch[1])),participant=db.prepare('SELECT * FROM participants WHERE id=?').get(Number(b.participantId));if(!cohort||!participant)return send(res,404,{error:'Kelas atau peserta tidak ditemukan'});if(cohort.program_id!==participant.program_id)return send(res,400,{error:'Program peserta tidak sesuai dengan kelas'});db.prepare('INSERT INTO cohort_members(cohort_id,participant_id) VALUES(?,?)').run(cohort.id,participant.id);audit(u,'ENROLL','cohort_member',participant.id);return send(res,201,{ok:true});}
 if(req.method==='GET'&&url.pathname==='/api/sessions'){if(u.role==='assessor')return send(res,403,{error:'Akses asesor belum diaktifkan sampai penugasan asesmen tersedia'});const sql='SELECT s.*,c.name cohort_name,u.name instructor_name FROM training_sessions s JOIN cohorts c ON c.id=s.cohort_id LEFT JOIN users u ON u.id=s.instructor_user_id';const items=u.role==='participant'?db.prepare(sql+' JOIN cohort_members m ON m.cohort_id=s.cohort_id WHERE m.participant_id=? ORDER BY s.starts_at').all(u.participant_id||-1):u.role==='instructor'?db.prepare(sql+' WHERE s.instructor_user_id=? ORDER BY s.starts_at').all(u.user_id):db.prepare(sql+' ORDER BY s.starts_at').all();return send(res,200,{items});}
 if(req.method==='POST'&&url.pathname==='/api/sessions'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.cohortId||!b.title||!b.startsAt||!b.endsAt||b.endsAt<=b.startsAt)return send(res,400,{error:'Kelas, judul dan waktu sesi wajib valid'});if(b.instructorUserId&&!db.prepare("SELECT id FROM users WHERE id=? AND role='instructor' AND active=1").get(Number(b.instructorUserId)))return send(res,400,{error:'Instruktur aktif tidak ditemukan'});const r=db.prepare('INSERT INTO training_sessions(cohort_id,title,starts_at,ends_at,instructor_user_id,location) VALUES(?,?,?,?,?,?)').run(Number(b.cohortId),b.title,b.startsAt,b.endsAt,b.instructorUserId?Number(b.instructorUserId):null,b.location||'');audit(u,'CREATE','training_session',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 if(req.method==='GET'&&url.pathname==='/api/attendance'){if(u.role==='assessor')return send(res,403,{error:'Akses asesor belum diaktifkan sampai penugasan asesmen tersedia'});const base='SELECT a.id,a.participant_id,a.class_date,a.status,a.note,p.registration_no,p.name FROM attendance a JOIN participants p ON p.id=a.participant_id';const items=u.role==='participant'?db.prepare(base+' WHERE p.id=? ORDER BY class_date DESC LIMIT 500').all(u.participant_id||-1):u.role==='instructor'?db.prepare(base+' WHERE a.session_id IN (SELECT id FROM training_sessions WHERE instructor_user_id=?) ORDER BY class_date DESC LIMIT 500').all(u.user_id):db.prepare(base+' ORDER BY class_date DESC LIMIT 500').all();return send(res,200,{items});}
 if(req.method==='POST'&&url.pathname==='/api/attendance'){if(!['super_admin','lpk_admin','instructor'].includes(u.role))return send(res,403,{error:'Forbidden'});const b=await body(req);if(u.role==='instructor'&&!b.sessionId)return send(res,403,{error:'Instruktur wajib mengisi kehadiran berdasarkan sesi yang ditugaskan'});if(!b.participantId||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||!['present','late','sick','permission','absent'].includes(b.status))return send(res,400,{error:'Data kehadiran tidak valid'});let sessionId=null;if(b.sessionId){const session=db.prepare('SELECT * FROM training_sessions WHERE id=?').get(Number(b.sessionId));if(!session)return send(res,404,{error:'Sesi tidak ditemukan'});if(u.role==='instructor'&&session.instructor_user_id!==u.user_id)return send(res,403,{error:'Instruktur hanya dapat mengisi sesi yang ditugaskan'});if(!db.prepare('SELECT id FROM cohort_members WHERE cohort_id=? AND participant_id=?').get(session.cohort_id,Number(b.participantId)))return send(res,400,{error:'Peserta tidak terdaftar pada kelas sesi'});if(session.starts_at.slice(0,10)!==b.date)return send(res,400,{error:'Tanggal absensi harus sesuai tanggal sesi'});sessionId=session.id;}db.prepare('INSERT INTO attendance(participant_id,class_date,session_id,status,note,recorded_by) VALUES(?,?,?,?,?,?) ON CONFLICT DO UPDATE SET status=excluded.status,note=excluded.note,recorded_by=excluded.recorded_by').run(Number(b.participantId),b.date,sessionId,b.status,b.note||'',u.user_id);audit(u,'UPSERT','attendance',b.participantId);return send(res,201,{ok:true});}
 if(req.method==='GET'&&url.pathname==='/api/exams'){const sql='SELECT e.*,p.name program_name,(SELECT COUNT(*) FROM questions q WHERE q.exam_id=e.id) question_count FROM exams e LEFT JOIN programs p ON p.id=e.program_id';const items=u.role==='participant'?db.prepare(sql+' WHERE e.published=1 AND (e.program_id IS NULL OR e.program_id=(SELECT program_id FROM participants WHERE id=?)) ORDER BY e.id DESC').all(u.participant_id||-1):db.prepare(sql+' ORDER BY e.id DESC').all();return send(res,200,{items});}
 if(req.method==='POST'&&url.pathname==='/api/exams'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.title)return send(res,400,{error:'Judul wajib'});const r=db.prepare('INSERT INTO exams(program_id,title,duration_minutes,passing_score) VALUES(?,?,?,?)').run(b.programId?Number(b.programId):null,b.title,Number(b.durationMinutes)||60,Number(b.passingScore)||70);audit(u,'CREATE','exam',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 const qm=url.pathname.match(/^\/api\/exams\/(\d+)\/questions$/);
 if(req.method==='POST'&&qm){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!b.prompt||!['A','B','C','D'].includes(b.correctOption)||!b.optionA||!b.optionB||!b.optionC||!b.optionD)return send(res,400,{error:'Pertanyaan dan opsi A-D wajib'});const r=db.prepare('INSERT INTO questions(exam_id,prompt,option_a,option_b,option_c,option_d,correct_option,points,position) VALUES(?,?,?,?,?,?,?,?,?)').run(Number(qm[1]),b.prompt,b.optionA,b.optionB,b.optionC,b.optionD,b.correctOption,Math.max(1,Number(b.points)||1),Number(b.position)||0);audit(u,'CREATE','question',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});}
 const pm=url.pathname.match(/^\/api\/exams\/(\d+)\/publish$/);
 if(req.method==='POST'&&pm){if(!admin(u))return send(res,403,{error:'Forbidden'});const id=Number(pm[1]),n=db.prepare('SELECT COUNT(*) n FROM questions WHERE exam_id=?').get(id).n;if(!n)return send(res,400,{error:'Minimal satu soal wajib'});db.prepare('UPDATE exams SET published=1 WHERE id=?').run(id);audit(u,'PUBLISH','exam',id);return send(res,200,{ok:true});}
 if(req.method==='POST'&&url.pathname==='/api/attempts'){if(!['participant','super_admin','lpk_admin'].includes(u.role))return send(res,403,{error:'Role tidak diizinkan mengikuti ujian'});const b=await body(req),exam=db.prepare('SELECT * FROM exams WHERE id=? AND published=1').get(Number(b.examId)),pid=u.role==='participant'?Number(u.participant_id):Number(b.participantId);const participant=db.prepare('SELECT * FROM participants WHERE id=?').get(pid);if(!exam||!participant)return send(res,404,{error:'Ujian/peserta tidak ditemukan'});if(exam.program_id&&participant.program_id!==exam.program_id)return send(res,403,{error:'Peserta tidak terdaftar pada program ujian ini'});const active=db.prepare('SELECT * FROM attempts WHERE exam_id=? AND participant_id=? AND submitted_at IS NULL').get(exam.id,pid);if(active){if(Date.now()-Date.parse(active.started_at+'Z')<=exam.duration_minutes*60000)return send(res,409,{error:'Peserta masih memiliki percobaan ujian aktif'});db.prepare('UPDATE attempts SET submitted_at=CURRENT_TIMESTAMP,score=0,passed=0 WHERE id=?').run(active.id);audit(u,'TIME_EXPIRED','attempt',active.id);}const qs=db.prepare('SELECT id,prompt,option_a,option_b,option_c,option_d,points FROM questions WHERE exam_id=? ORDER BY position,id').all(exam.id);if(!qs.length)return send(res,400,{error:'Belum ada soal'});const r=db.prepare('INSERT INTO attempts(exam_id,participant_id) VALUES(?,?)').run(exam.id,pid);audit(u,'START','attempt',r.lastInsertRowid);return send(res,201,{attemptId:Number(r.lastInsertRowid),durationMinutes:exam.duration_minutes,questions:qs.map(q=>({id:q.id,prompt:q.prompt,options:{A:q.option_a,B:q.option_b,C:q.option_c,D:q.option_d}}))});}
 const sm=url.pathname.match(/^\/api\/attempts\/(\d+)\/submit$/);
 if(req.method==='POST'&&sm){if(!['participant','super_admin','lpk_admin'].includes(u.role))return send(res,403,{error:'Role tidak diizinkan mengirim ujian'});const b=await body(req),id=Number(sm[1]),a=db.prepare('SELECT * FROM attempts WHERE id=? AND submitted_at IS NULL').get(id);if(!a)return send(res,404,{error:'Ujian tidak ditemukan/sudah dikirim'});if(u.role==='participant'&&u.participant_id!==a.participant_id)return send(res,403,{error:'Percobaan ujian bukan milik akun ini'});const e=db.prepare('SELECT * FROM exams WHERE id=?').get(a.exam_id);if(Date.now()-Date.parse(a.started_at+'Z')>e.duration_minutes*60000){db.prepare('UPDATE attempts SET submitted_at=CURRENT_TIMESTAMP,score=0,passed=0 WHERE id=?').run(id);audit(u,'TIME_EXPIRED','attempt',id);return send(res,400,{error:'Waktu ujian habis; hasil dicatat sebagai nilai 0'});}const qs=db.prepare('SELECT id,correct_option,points FROM questions WHERE exam_id=?').all(a.exam_id);if(!Array.isArray(b.answers)||b.answers.some(x=>!x||!Number.isInteger(Number(x.questionId))||!['A','B','C','D'].includes(x.option))||new Set(b.answers.map(x=>Number(x.questionId))).size!==b.answers.length||b.answers.some(x=>!qs.some(q=>q.id===Number(x.questionId))))return send(res,400,{error:'Format jawaban ujian tidak valid'});let score=0,total=0;const ins=db.prepare('INSERT INTO answers(attempt_id,question_id,selected_option,is_correct) VALUES(?,?,?,?)');db.exec('BEGIN IMMEDIATE');try{for(const q of qs){total+=q.points;const ans=b.answers.find(x=>Number(x.questionId)===q.id),ok=ans?.option===q.correct_option;if(ok)score+=q.points;ins.run(id,q.id,ans?.option||null,ok?1:0);}const pct=total?Math.round(score/total*10000)/100:0,passed=pct>=e.passing_score?1:0;db.prepare('UPDATE attempts SET submitted_at=CURRENT_TIMESTAMP,score=?,passed=? WHERE id=?').run(pct,passed,id);audit(u,'SUBMIT','attempt',id);db.exec('COMMIT');return send(res,200,{score:pct,passed:Boolean(passed),passingScore:e.passing_score});}catch(err){db.exec('ROLLBACK');throw err;}}

 if(req.method==='GET'&&url.pathname==='/api/certificates'){if(!admin(u)&&u.role!=='participant')return send(res,403,{error:'Forbidden'});const sql='SELECT c.*,p.name participant_name,p.registration_no,pr.name program_name FROM certificates c JOIN participants p ON p.id=c.participant_id LEFT JOIN programs pr ON pr.id=c.program_id';const items=u.role==='participant'?db.prepare(sql+' WHERE p.id=? ORDER BY c.id DESC').all(u.participant_id||-1):db.prepare(sql+' ORDER BY c.id DESC').all();return send(res,200,{items});}
 if(req.method==='POST'&&url.pathname==='/api/certificates'){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req),p=db.prepare("SELECT * FROM participants WHERE id=? AND status='completed'").get(Number(b.participantId));if(!p)return send(res,400,{error:'Peserta harus berstatus completed sebelum sertifikat diterbitkan'});const no=String(b.certificateNo||'').trim();if(!no)return send(res,400,{error:'Nomor sertifikat wajib diisi'});const r=db.prepare('INSERT INTO certificates(certificate_no,participant_id,program_id) VALUES(?,?,?)').run(no,p.id,b.programId?Number(b.programId):p.program_id);audit(u,'ISSUE','certificate',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid),certificateNo:no});}
 const revokeMatch=url.pathname.match(/^\/api\/certificates\/(\d+)\/revoke$/);
 if(req.method==='POST'&&revokeMatch){if(!admin(u))return send(res,403,{error:'Forbidden'});const id=Number(revokeMatch[1]),r=db.prepare("UPDATE certificates SET status='revoked' WHERE id=? AND status='valid'").run(id);if(!r.changes)return send(res,404,{error:'Sertifikat aktif tidak ditemukan'});audit(u,'REVOKE','certificate',id);return send(res,200,{ok:true});}
 const statusMatch=url.pathname.match(/^\/api\/participants\/(\d+)\/status$/);
 if(req.method==='PATCH'&&statusMatch){if(!admin(u))return send(res,403,{error:'Forbidden'});const b=await body(req);if(!['registered','active','completed','withdrawn'].includes(b.status))return send(res,400,{error:'Status tidak valid'});const id=Number(statusMatch[1]),r=db.prepare('UPDATE participants SET status=? WHERE id=?').run(b.status,id);if(!r.changes)return send(res,404,{error:'Peserta tidak ditemukan'});audit(u,'STATUS_CHANGE','participant',id);return send(res,200,{ok:true});}
 if(req.method==='GET'&&url.pathname==='/api/results'){const sql='SELECT a.id,a.score,a.passed,a.started_at,a.submitted_at,e.title exam_title,p.registration_no,p.name participant_name FROM attempts a JOIN exams e ON e.id=a.exam_id JOIN participants p ON p.id=a.participant_id WHERE a.submitted_at IS NOT NULL';let items;if(u.role==='participant')items=db.prepare(sql+' AND p.id=? ORDER BY a.id DESC').all(u.participant_id||-1);else if(u.role==='instructor')items=db.prepare(sql+' AND p.id IN (SELECT m.participant_id FROM cohort_members m JOIN training_sessions s ON s.cohort_id=m.cohort_id WHERE s.instructor_user_id=?) ORDER BY a.id DESC').all(u.user_id);else if(admin(u))items=db.prepare(sql+' ORDER BY a.id DESC').all();else return send(res,403,{error:'Forbidden'});return send(res,200,{items});}
 if(req.method==='GET'&&url.pathname==='/api/materials'){
  if(u.role==='assessor')return send(res,403,{error:'Akses materi asesor belum tersedia'});
  const base='SELECT m.*,c.name cohort_name FROM learning_materials m JOIN cohorts c ON c.id=m.cohort_id';
  const items=u.role==='participant'?db.prepare(base+' JOIN cohort_members cm ON cm.cohort_id=m.cohort_id WHERE cm.participant_id=? ORDER BY m.created_at DESC').all(u.participant_id||-1):u.role==='instructor'?db.prepare(base+' WHERE EXISTS(SELECT 1 FROM training_sessions ts WHERE ts.cohort_id=m.cohort_id AND ts.instructor_user_id=?) ORDER BY m.created_at DESC').all(u.user_id):db.prepare(base+' ORDER BY m.created_at DESC').all();
  return send(res,200,{items});
 }
 if(req.method==='POST'&&url.pathname==='/api/materials'){
  if(!admin(u)&&u.role!=='instructor')return send(res,403,{error:'Forbidden'});
  const b=await body(req),cohortId=Number(b.cohortId),title=String(b.title||'').trim(),content=String(b.content||''),resourceUrl=String(b.resourceUrl||'').trim();
  if(!cohortId||!db.prepare('SELECT id FROM cohorts WHERE id=?').get(cohortId)||!title||title.length>200||content.length>30000)return send(res,400,{error:'Kelas, judul maksimal 200 karakter dan isi materi maksimal 30.000 karakter wajib valid'});
  if(resourceUrl){try{const link=new URL(resourceUrl);if(!['http:','https:'].includes(link.protocol))throw Error();}catch{return send(res,400,{error:'Tautan materi harus URL HTTP/HTTPS yang valid'});}}
  if(u.role==='instructor'&&!db.prepare('SELECT id FROM training_sessions WHERE cohort_id=? AND instructor_user_id=?').get(cohortId,u.user_id))return send(res,403,{error:'Instruktur hanya dapat menambahkan materi pada kelas yang ditugaskan'});
  const r=db.prepare('INSERT INTO learning_materials(cohort_id,title,content,resource_url,created_by) VALUES(?,?,?,?,?)').run(cohortId,title,content,resourceUrl,u.user_id);audit(u,'CREATE','learning_material',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});
 }
 if(req.method==='GET'&&url.pathname==='/api/assignments'){
  if(u.role==='assessor')return send(res,403,{error:'Akses tugas asesor belum tersedia'});
  const base='SELECT a.*,c.name cohort_name,cm.participant_id,sub.id submission_id,sub.submission_text,sub.submitted_at,sub.score,sub.feedback,sub.status submission_status FROM assignments a JOIN cohorts c ON c.id=a.cohort_id LEFT JOIN cohort_members cm ON cm.cohort_id=a.cohort_id LEFT JOIN assignment_submissions sub ON sub.assignment_id=a.id AND sub.participant_id=?';
  const pid=u.role==='participant'?(u.participant_id||-1):-1;
  const items=u.role==='participant'?db.prepare(base+' WHERE cm.participant_id=? ORDER BY a.due_date').all(pid,pid):u.role==='instructor'?db.prepare('SELECT a.*,c.name cohort_name,NULL participant_id,NULL submission_id,NULL submission_text,NULL submitted_at,NULL score,NULL feedback,NULL submission_status FROM assignments a JOIN cohorts c ON c.id=a.cohort_id WHERE EXISTS(SELECT 1 FROM training_sessions ts WHERE ts.cohort_id=a.cohort_id AND ts.instructor_user_id=?) ORDER BY a.due_date').all(u.user_id):db.prepare('SELECT a.*,c.name cohort_name,NULL participant_id,NULL submission_id,NULL submission_text,NULL submitted_at,NULL score,NULL feedback,NULL submission_status FROM assignments a JOIN cohorts c ON c.id=a.cohort_id ORDER BY a.due_date').all();
  return send(res,200,{items});
 }
 if(req.method==='POST'&&url.pathname==='/api/assignments'){
  if(!admin(u)&&u.role!=='instructor')return send(res,403,{error:'Forbidden'});
  const b=await body(req),cohortId=Number(b.cohortId),title=String(b.title||'').trim(),instructions=String(b.instructions||'').trim(),dueDate=String(b.dueDate||''),maxScore=Number(b.maxScore||100);
  const dueDateObject=new Date(dueDate+'T00:00:00Z');const valid=/^\d{4}-\d{2}-\d{2}$/.test(dueDate)&&!Number.isNaN(dueDateObject.getTime())&&dueDateObject.toISOString().slice(0,10)===dueDate;
  if(!cohortId||!db.prepare('SELECT id FROM cohorts WHERE id=?').get(cohortId)||!title||!instructions||!valid||!Number.isFinite(maxScore)||maxScore<=0||maxScore>10000)return send(res,400,{error:'Kelas, judul, instruksi, tenggat dan nilai maksimal wajib valid'});
  if(u.role==='instructor'&&!db.prepare('SELECT id FROM training_sessions WHERE cohort_id=? AND instructor_user_id=?').get(cohortId,u.user_id))return send(res,403,{error:'Instruktur hanya dapat membuat tugas pada kelas yang ditugaskan'});
  const r=db.prepare('INSERT INTO assignments(cohort_id,title,instructions,due_date,max_score,created_by) VALUES(?,?,?,?,?,?)').run(cohortId,title,instructions,dueDate,maxScore,u.user_id);audit(u,'CREATE','assignment',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});
 }
 if(req.method==='POST'&&url.pathname.startsWith('/api/assignments/')&&url.pathname.endsWith('/submissions')){
  if(u.role!=='participant')return send(res,403,{error:'Hanya peserta yang dapat mengirim tugas'});
  const id=Number(url.pathname.split('/')[3]),b=await body(req),assignment=db.prepare('SELECT * FROM assignments WHERE id=?').get(id),value=String(b.submissionText||'').trim();
  if(!assignment||!db.prepare('SELECT id FROM cohort_members WHERE cohort_id=? AND participant_id=?').get(assignment.cohort_id,u.participant_id||-1))return send(res,404,{error:'Tugas tidak ditemukan untuk peserta ini'});
  if(!value||value.length>20000)return send(res,400,{error:'Jawaban wajib diisi dan maksimal 20.000 karakter'});
  const prior=db.prepare('SELECT * FROM assignment_submissions WHERE assignment_id=? AND participant_id=?').get(id,u.participant_id);
  if(prior?.status==='graded')return send(res,409,{error:'Tugas sudah dinilai dan tidak dapat dikirim ulang'});
  if(prior)db.prepare("UPDATE assignment_submissions SET submission_text=?,submitted_at=CURRENT_TIMESTAMP,status='submitted' WHERE id=?").run(value,prior.id);
  else db.prepare('INSERT INTO assignment_submissions(assignment_id,participant_id,submission_text) VALUES(?,?,?)').run(id,u.participant_id,value);
  audit(u,'SUBMIT','assignment',id);return send(res,201,{ok:true});
 }
 if(req.method==='GET'&&url.pathname==='/api/submissions'){
  if(u.role==='assessor')return send(res,403,{error:'Akses pengumpulan asesor belum tersedia'});
  const base='SELECT s.*,a.title assignment_title,a.max_score,a.due_date,p.registration_no,p.name participant_name,c.name cohort_name FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id JOIN cohorts c ON c.id=a.cohort_id JOIN participants p ON p.id=s.participant_id';
  const items=u.role==='participant'?db.prepare(base+' WHERE s.participant_id=? ORDER BY s.submitted_at DESC').all(u.participant_id||-1):u.role==='instructor'?db.prepare(base+' WHERE EXISTS(SELECT 1 FROM training_sessions ts WHERE ts.cohort_id=a.cohort_id AND ts.instructor_user_id=?) ORDER BY s.submitted_at DESC').all(u.user_id):admin(u)?db.prepare(base+' ORDER BY s.submitted_at DESC').all():null;
  if(!items)return send(res,403,{error:'Forbidden'});return send(res,200,{items});
 }
 const gradeParts=url.pathname.split('/');
 if(req.method==='POST'&&gradeParts[1]==='api'&&gradeParts[2]==='submissions'&&gradeParts[4]==='grade'&&/^\d+$/.test(gradeParts[3]||'')){
  if(!admin(u)&&u.role!=='instructor')return send(res,403,{error:'Forbidden'});
  const id=Number(gradeParts[3]),b=await body(req),submission=db.prepare('SELECT s.*,a.cohort_id,a.max_score FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.id=?').get(id);
  if(!submission)return send(res,404,{error:'Pengumpulan tidak ditemukan'});
  if(u.role==='instructor'&&!db.prepare('SELECT id FROM training_sessions WHERE cohort_id=? AND instructor_user_id=?').get(submission.cohort_id,u.user_id))return send(res,403,{error:'Instruktur tidak ditugaskan pada kelas ini'});
  const score=Number(b.score);if(!Number.isFinite(score)||score<0||score>submission.max_score)return send(res,400,{error:'Nilai harus berada dalam rentang 0 sampai nilai maksimal'});
  db.prepare("UPDATE assignment_submissions SET score=?,feedback=?,graded_by=?,graded_at=CURRENT_TIMESTAMP,status='graded' WHERE id=?").run(score,String(b.feedback||'').slice(0,5000),u.user_id,id);audit(u,'GRADE','assignment_submission',id);return send(res,200,{ok:true});
 }

 if(req.method==='GET'&&url.pathname==='/api/competency-units'){
  if(!['super_admin','lpk_admin','instructor','assessor','participant'].includes(u.role))return send(res,403,{error:'Forbidden'});
  const items=u.role==='participant'?db.prepare("SELECT cu.* FROM competency_units cu JOIN cohorts c ON c.program_id=cu.program_id JOIN cohort_members cm ON cm.cohort_id=c.id WHERE cm.participant_id=? AND cu.active=1 GROUP BY cu.id ORDER BY cu.title").all(u.participant_id||-1):u.role==='assessor'?db.prepare("SELECT cu.* FROM competency_units cu JOIN cohorts c ON c.program_id=cu.program_id JOIN cohort_assessors ca ON ca.cohort_id=c.id WHERE ca.assessor_user_id=? AND cu.active=1 GROUP BY cu.id ORDER BY cu.title").all(u.user_id):db.prepare('SELECT * FROM competency_units WHERE active=1 ORDER BY program_id,title').all();
  return send(res,200,{items});
 }
 if(req.method==='POST'&&url.pathname==='/api/competency-units'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const b=await body(req),programId=Number(b.programId),code=String(b.code||'').trim(),title=String(b.title||'').trim();
  if(!db.prepare('SELECT id FROM programs WHERE id=?').get(programId)||!code||!title||code.length>40||title.length>160)return send(res,400,{error:'Program, kode (maks. 40) dan nama unit kompetensi (maks. 160) wajib valid'});
  const result=db.prepare('INSERT INTO competency_units(program_id,code,title,description,criteria) VALUES(?,?,?,?,?)').run(programId,code,title,String(b.description||'').slice(0,4000),String(b.criteria||'').slice(0,10000));
  audit(u,'CREATE','competency_unit',result.lastInsertRowid);return send(res,201,{id:Number(result.lastInsertRowid)});
 }
 const assessorAssign=url.pathname.match(/^\/api\/cohorts\/(\d+)\/assessors$/);
 if(req.method==='POST'&&assessorAssign){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const cohortId=Number(assessorAssign[1]),b=await body(req),assessorId=Number(b.assessorUserId);
  const cohort=db.prepare('SELECT * FROM cohorts WHERE id=?').get(cohortId),assessorUser=db.prepare("SELECT id FROM users WHERE id=? AND role='assessor' AND active=1").get(assessorId);
  if(!cohort||!assessorUser)return send(res,400,{error:'Kelas dan akun asesor aktif wajib valid'});
  const result=db.prepare('INSERT INTO cohort_assessors(cohort_id,assessor_user_id,assigned_by) VALUES(?,?,?)').run(cohortId,assessorId,u.user_id);
  audit(u,'ASSIGN','cohort_assessor',result.lastInsertRowid);return send(res,201,{id:Number(result.lastInsertRowid)});
 }
 if(req.method==='GET'&&url.pathname==='/api/cohort-assessors'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  return send(res,200,{items:db.prepare('SELECT ca.*,c.name cohort_name,u.name assessor_name,u.email assessor_email FROM cohort_assessors ca JOIN cohorts c ON c.id=ca.cohort_id JOIN users u ON u.id=ca.assessor_user_id ORDER BY ca.assigned_at DESC').all()});
 }
 if(req.method==='POST'&&url.pathname==='/api/practical-assessments'){
  if(!admin(u))return send(res,403,{error:'Hanya admin dapat menjadwalkan asesmen'});
  const b=await body(req),cohortId=Number(b.cohortId),participantId=Number(b.participantId),unitId=Number(b.competencyUnitId),assessorId=Number(b.assessorUserId),date=String(b.assessmentDate||'');
  const validDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
  const cohort=db.prepare('SELECT * FROM cohorts WHERE id=?').get(cohortId),participant=db.prepare('SELECT * FROM participants WHERE id=?').get(participantId),unit=db.prepare('SELECT * FROM competency_units WHERE id=? AND active=1').get(unitId);
  const assigned=db.prepare('SELECT id FROM cohort_assessors WHERE cohort_id=? AND assessor_user_id=?').get(cohortId,assessorId);
  if(!cohort||!participant||!unit||unit.program_id!==cohort.program_id||participant.program_id!==cohort.program_id||!db.prepare('SELECT id FROM cohort_members WHERE cohort_id=? AND participant_id=?').get(cohortId,participantId)||!assigned||!validDate)return send(res,400,{error:'Kelas, peserta terdaftar, unit kompetensi program, asesor yang ditugaskan dan tanggal wajib valid'});
  const result=db.prepare('INSERT INTO practical_assessments(cohort_id,participant_id,competency_unit_id,assessor_user_id,assessment_date,created_by) VALUES(?,?,?,?,?,?)').run(cohortId,participantId,unitId,assessorId,date,u.user_id);
  audit(u,'SCHEDULE','practical_assessment',result.lastInsertRowid);return send(res,201,{id:Number(result.lastInsertRowid)});
 }
 if(req.method==='GET'&&url.pathname==='/api/practical-assessments'){
  const base='SELECT pa.*,c.name cohort_name,p.registration_no,p.name participant_name,cu.code competency_code,cu.title competency_title,u.name assessor_name FROM practical_assessments pa JOIN cohorts c ON c.id=pa.cohort_id JOIN participants p ON p.id=pa.participant_id JOIN competency_units cu ON cu.id=pa.competency_unit_id JOIN users u ON u.id=pa.assessor_user_id';
  const items=u.role==='participant'?db.prepare(base+' WHERE pa.participant_id=? ORDER BY pa.assessment_date DESC').all(u.participant_id||-1):u.role==='assessor'?db.prepare(base+' WHERE pa.assessor_user_id=? ORDER BY pa.assessment_date,pa.id').all(u.user_id):admin(u)?db.prepare(base+' ORDER BY pa.assessment_date DESC,pa.id DESC').all():null;
  if(!items)return send(res,403,{error:'Forbidden'});return send(res,200,{items});
 }
 const evaluateMatch=url.pathname.match(/^\/api\/practical-assessments\/(\d+)\/evaluate$/);
 if(req.method==='POST'&&evaluateMatch){
  if(!admin(u)&&u.role!=='assessor')return send(res,403,{error:'Forbidden'});
  const id=Number(evaluateMatch[1]),b=await body(req),assessment=db.prepare('SELECT * FROM practical_assessments WHERE id=?').get(id);
  if(!assessment)return send(res,404,{error:'Jadwal asesmen tidak ditemukan'});
  if(u.role==='assessor'&&(assessment.assessor_user_id!==u.user_id||!db.prepare('SELECT id FROM cohort_assessors WHERE cohort_id=? AND assessor_user_id=?').get(assessment.cohort_id,u.user_id)))return send(res,403,{error:'Asesor tidak ditugaskan pada asesmen ini'});
  if(assessment.status!=='scheduled')return send(res,409,{error:'Asesmen sudah dinilai; hubungi admin untuk koreksi'});
  const score=Number(b.score),status=String(b.status||''),feedback=String(b.feedback||'').trim();
  if(!Number.isFinite(score)||score<0||score>100||!['competent','not_yet_competent'].includes(status)||feedback.length>5000)return send(res,400,{error:'Nilai 0–100, hasil kompeten/belum kompeten, dan umpan balik maksimal 5.000 karakter wajib valid'});
  db.prepare("UPDATE practical_assessments SET score=?,status=?,feedback=?,assessed_at=CURRENT_TIMESTAMP WHERE id=? AND status='scheduled'").run(score,status,feedback,id);
  audit(u,'ASSESS','practical_assessment',id);return send(res,200,{ok:true});
 }

 if(req.method==='GET'&&(url.pathname==='/api/reports/finance'||url.pathname==='/api/reports/finance.csv')){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const from=String(url.searchParams.get('from')||''),to=String(url.searchParams.get('to')||'');
  const validDate=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
  if(!validDate(from)||!validDate(to)||from>to)return send(res,400,{error:'Rentang tanggal laporan tidak valid'});
  const sql=`SELECT i.id,i.invoice_no,p.registration_no,p.name participant_name,i.description,i.amount,i.due_date,i.status,
    COALESCE((SELECT SUM(pm.amount) FROM payments pm WHERE pm.invoice_id=i.id),0) paid_amount,
    COALESCE((SELECT SUM(pm.amount) FROM payments pm WHERE pm.invoice_id=i.id AND pm.payment_date BETWEEN ? AND ?),0) period_received
    FROM invoices i JOIN participants p ON p.id=i.participant_id
    WHERE date(i.created_at) BETWEEN ? AND ? ORDER BY i.due_date,i.invoice_no`;
  const rows=db.prepare(sql).all(from,to,from,to);
  const paymentSummary=db.prepare('SELECT COUNT(*) payment_count,COALESCE(SUM(amount),0) received_amount FROM payments WHERE payment_date BETWEEN ? AND ?').get(from,to);
  const summary={invoice_count:rows.length,invoiced_amount:rows.reduce((n,x)=>n+x.amount,0),received_amount:paymentSummary.received_amount,payment_count:paymentSummary.payment_count,outstanding_amount:rows.reduce((n,x)=>n+x.amount-x.paid_amount,0),overdue_count:rows.filter(x=>x.amount>x.paid_amount&&x.due_date<to).length,overdue_amount:rows.filter(x=>x.amount>x.paid_amount&&x.due_date<to).reduce((n,x)=>n+x.amount-x.paid_amount,0)};
  audit(u,'REPORT','finance',null);
  if(url.pathname.endsWith('.csv')){
   const q=v=>{const raw=String(v??'');const safe=typeof v==='string'&&/^[=+\-@\t\r]/.test(raw)?"'"+raw:raw;return '"'+safe.replace(/"/g,'""')+'"';};
   const lines=[['No. Tagihan','No. Registrasi','Peserta','Uraian','Nilai Tagihan','Total Dibayar','Diterima pada Periode','Sisa Tagihan','Jatuh Tempo','Status'],...rows.map(x=>[x.invoice_no,x.registration_no,x.participant_name,x.description,x.amount,x.paid_amount,x.period_received,x.amount-x.paid_amount,x.due_date,x.status])];
   const csv='\uFEFF'+lines.map(row=>row.map(q).join(',')).join('\r\n');
   res.writeHead(200,{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="lpk-rekonsiliasi-'+from+'-'+to+'.csv"','cache-control':'no-store','x-content-type-options':'nosniff'});return res.end(csv);
  }
  return send(res,200,{from,to,summary,items:rows});
 }
 if(req.method==='GET'&&url.pathname==='/api/invoices'){
  if(!admin(u)&&u.role!=='participant')return send(res,403,{error:'Forbidden'});
  const sql="SELECT i.id,i.invoice_no,i.participant_id,p.registration_no,p.name participant_name,i.description,i.amount,i.due_date,i.status,i.created_at,COALESCE((SELECT SUM(pm.amount) FROM payments pm WHERE pm.invoice_id=i.id),0) paid_amount FROM invoices i JOIN participants p ON p.id=i.participant_id";
  const items=u.role==='participant'?db.prepare(sql+' WHERE i.participant_id=? ORDER BY i.id DESC').all(u.participant_id||-1):db.prepare(sql+' ORDER BY i.id DESC').all();
  return send(res,200,{items});
 }
 if(req.method==='POST'&&url.pathname==='/api/invoices'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const b=await body(req),participantId=Number(b.participantId),amount=Number(b.amount),invoiceNo=String(b.invoiceNo||'').trim(),dueDate=String(b.dueDate||'');
  if(!participantId||!db.prepare('SELECT id FROM participants WHERE id=?').get(participantId)||!invoiceNo||!Number.isSafeInteger(amount)||amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!b.description)return send(res,400,{error:'Peserta, nomor tagihan, uraian, nominal rupiah positif, dan tanggal jatuh tempo wajib valid'});
  const r=db.prepare("INSERT INTO invoices(invoice_no,participant_id,description,amount,due_date,created_by) VALUES(?,?,?,?,?,?)").run(invoiceNo,participantId,String(b.description).trim(),amount,dueDate,u.user_id);
  audit(u,'CREATE','invoice',r.lastInsertRowid);return send(res,201,{id:Number(r.lastInsertRowid)});
 }
 const paymentMatch=url.pathname.match(/^\/api\/invoices\/(\d+)\/payments$/);
 if(req.method==='POST'&&paymentMatch){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const b=await body(req),invoiceId=Number(paymentMatch[1]),amount=Number(b.amount),invoice=db.prepare('SELECT * FROM invoices WHERE id=?').get(invoiceId);
  if(!invoice||invoice.status==='cancelled')return send(res,404,{error:'Tagihan tidak ditemukan atau dibatalkan'});
  if(!Number.isSafeInteger(amount)||amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(String(b.paymentDate||'')))return send(res,400,{error:'Nominal pembayaran dan tanggal pembayaran wajib valid'});
  db.exec('BEGIN IMMEDIATE');try{
   const paid=db.prepare('SELECT COALESCE(SUM(amount),0) n FROM payments WHERE invoice_id=?').get(invoiceId).n;
   if(amount>invoice.amount-paid){db.exec('ROLLBACK');return send(res,409,{error:'Pembayaran melebihi sisa tagihan',outstanding:invoice.amount-paid});}
   const r=db.prepare('INSERT INTO payments(invoice_id,amount,payment_date,reference,received_by) VALUES(?,?,?,?,?)').run(invoiceId,amount,b.paymentDate,String(b.reference||'').trim(),u.user_id);
   const total=paid+amount,status=total===invoice.amount?'paid':'partial';
   db.prepare('UPDATE invoices SET status=? WHERE id=?').run(status,invoiceId);audit(u,'RECEIVE_PAYMENT','invoice',invoiceId);db.exec('COMMIT');
   return send(res,201,{paymentId:Number(r.lastInsertRowid),paidAmount:total,outstanding:invoice.amount-total,status});
  }catch(err){db.exec('ROLLBACK');throw err;}
 }
 if(req.method==='GET'&&url.pathname==='/api/payments'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  return send(res,200,{items:db.prepare('SELECT pm.*,i.invoice_no,p.name participant_name,u.name received_by_name FROM payments pm JOIN invoices i ON i.id=pm.invoice_id JOIN participants p ON p.id=i.participant_id LEFT JOIN users u ON u.id=pm.received_by ORDER BY pm.id DESC').all()});
 }

 if(req.method==='GET'&&url.pathname==='/api/alumni'){
  if(!admin(u)&&u.role!=='participant')return send(res,403,{error:'Forbidden'});
  const base='SELECT af.*,p.registration_no,p.name participant_name,p.email participant_email FROM alumni_followups af JOIN participants p ON p.id=af.participant_id';
  const items=u.role==='participant'?db.prepare(base+' WHERE af.participant_id=? ORDER BY af.followup_date DESC,af.id DESC').all(u.participant_id||-1):db.prepare(base+' ORDER BY af.followup_date DESC,af.id DESC').all();
  return send(res,200,{items});
 }
 if(req.method==='POST'&&url.pathname==='/api/alumni/followups'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const b=await body(req),participantId=Number(b.participantId),followupDate=String(b.followupDate||''),status=String(b.employmentStatus||''),nextDate=String(b.nextFollowupDate||'');
  const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
  const participant=db.prepare("SELECT * FROM participants WHERE id=? AND status='completed'").get(participantId);
  if(!participant||!validDate(followupDate)||!['employed','self_employed','unemployed','continuing_study','unknown'].includes(status)||(nextDate&&!validDate(nextDate))||(nextDate&&nextDate<followupDate))return send(res,400,{error:'Hanya lulusan dengan tanggal dan status kerja yang valid dapat dicatat'});
  const employer=String(b.employerName||'').trim(),job=String(b.jobTitle||'').trim(),industry=String(b.industry||'').trim(),notes=String(b.notes||'').trim();
  if(employer.length>180||job.length>180||industry.length>120||notes.length>5000)return send(res,400,{error:'Panjang data tindak lanjut melebihi batas'});
  const result=db.prepare('INSERT INTO alumni_followups(participant_id,followup_date,employment_status,employer_name,job_title,industry,next_followup_date,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?)').run(participantId,followupDate,status,employer,job,industry,nextDate||null,notes,u.user_id);
  audit(u,'FOLLOW_UP','alumni',result.lastInsertRowid);return send(res,201,{id:Number(result.lastInsertRowid)});
 }
 if(req.method==='GET'&&url.pathname==='/api/reports/alumni'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const from=String(url.searchParams.get('from')||''),to=String(url.searchParams.get('to')||'');
  const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
  if(!validDate(from)||!validDate(to)||from>to)return send(res,400,{error:'Rentang tanggal alumni tidak valid'});
  const statuses=db.prepare('SELECT employment_status,COUNT(*) count FROM alumni_followups WHERE followup_date BETWEEN ? AND ? GROUP BY employment_status ORDER BY employment_status').all(from,to);
  const items=db.prepare('SELECT af.*,p.registration_no,p.name participant_name FROM alumni_followups af JOIN participants p ON p.id=af.participant_id WHERE af.followup_date BETWEEN ? AND ? ORDER BY af.followup_date DESC,p.name').all(from,to);
  const total=statuses.reduce((n,x)=>n+x.count,0),employed=statuses.filter(x=>['employed','self_employed'].includes(x.employment_status)).reduce((n,x)=>n+x.count,0);
  return send(res,200,{from,to,summary:{followup_count:total,employed_count:employed,employment_rate:total?Math.round(employed*10000/total)/100:0},statuses,items});
 }

 if(req.method==='GET'&&url.pathname==='/api/reports/operations'){
  if(!admin(u))return send(res,403,{error:'Forbidden'});
  const from=String(url.searchParams.get('from')||''),to=String(url.searchParams.get('to')||'');
  const validDate=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
  if(!validDate(from)||!validDate(to)||from>to)return send(res,400,{error:'Rentang tanggal laporan tidak valid'});
  const participantStatuses=db.prepare('SELECT status,COUNT(*) count FROM participants GROUP BY status ORDER BY status').all();
  const attendanceStatuses=db.prepare('SELECT status,COUNT(*) count FROM attendance WHERE class_date BETWEEN ? AND ? GROUP BY status ORDER BY status').all(from,to);
  const examStats=db.prepare("SELECT COUNT(*) attempt_count,COALESCE(ROUND(AVG(score),2),0) average_score,COALESCE(SUM(CASE WHEN passed=1 THEN 1 ELSE 0 END),0) passed_count FROM attempts WHERE submitted_at IS NOT NULL AND date(submitted_at) BETWEEN ? AND ?").get(from,to);
  const instructorWorkload=db.prepare("SELECT u.id instructor_id,u.name instructor_name,COUNT(ts.id) session_count FROM users u LEFT JOIN training_sessions ts ON ts.instructor_user_id=u.id AND date(ts.starts_at) BETWEEN ? AND ? WHERE u.role='instructor' AND u.active=1 GROUP BY u.id,u.name ORDER BY session_count DESC,u.name").all(from,to);
  const certificateStats=db.prepare("SELECT status,COUNT(*) count FROM certificates WHERE date(issued_at) BETWEEN ? AND ? GROUP BY status ORDER BY status").all(from,to);
  audit(u,'REPORT','operations',null);
  return send(res,200,{from,to,participants:participantStatuses,attendance:attendanceStatuses,exams:{attempt_count:examStats.attempt_count,average_score:examStats.average_score,passed_count:examStats.passed_count,pass_rate:examStats.attempt_count?Math.round(examStats.passed_count*10000/examStats.attempt_count)/100:0},instructor_workload:instructorWorkload,certificates:certificateStats});
 }
 if(req.method==='GET'&&url.pathname==='/api/audit'){if(!admin(u))return send(res,403,{error:'Forbidden'});return send(res,200,{items:db.prepare('SELECT a.*,u.name user_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 200').all()});}
 return send(res,404,{error:'Not found'});
 }catch(e){return send(res,String(e.message).includes('UNIQUE constraint')?409:400,{error:String(e.message)});}});
server.listen(PORT,HOST,()=>process.stdout.write('LPK Management listening on http://'+HOST+':'+PORT+'\n'));
export {server,db};