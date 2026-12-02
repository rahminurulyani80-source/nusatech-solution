import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readdirSync,statSync,writeFileSync,chmodSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';

test('LPK local SQLite API: login, program, participant, attendance and exam scoring',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'lpk-test-')),port=18000+Math.floor(Math.random()*20000),base='http://127.0.0.1:'+port;
 const delivered=[];const webhook=createServer(async(req,res)=>{let raw='';for await(const chunk of req)raw+=chunk;delivered.push(JSON.parse(raw));res.writeHead(202);res.end();});webhook.listen(0,'127.0.0.1');await once(webhook,'listening');const webhookUrl='http://127.0.0.1:'+webhook.address().port;
 const scanner=join(dir,'test-clamscan');writeFileSync(scanner,'#!/bin/sh\nif grep -q EICAR "$2"; then exit 1; fi\nexit 0\n');chmodSync(scanner,0o700);
 const env={...process.env,LPK_DATA_DIR:dir,LPK_PORT:String(port),LPK_HOST:'127.0.0.1',LPK_ADMIN_EMAIL:'admin@example.test',LPK_ADMIN_NAME:'Test Admin',LPK_ADMIN_PASSWORD:'Correct-Horse-Battery-42',LPK_CLAMSCAN_PATH:scanner,LPK_EMAIL_OTP_WEBHOOK:webhookUrl,LPK_SMS_OTP_WEBHOOK:webhookUrl,LPK_OTP_WEBHOOK_TOKEN:'test-secret'};
 // Start once to apply migrations, then stop before bootstrapping the administrator.
 const bootPort=port+1,bootBase='http://127.0.0.1:'+bootPort;
 const boot=spawn(process.execPath,['--experimental-sqlite','apps/lpk-management/src/server.js'],{cwd:process.cwd(),env:{...env,LPK_PORT:String(bootPort)},stdio:'ignore'});
 let bootHealthy=false;for(let i=0;i<50;i++){try{bootHealthy=(await fetch(bootBase+'/api/health')).ok;if(bootHealthy)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.equal(bootHealthy,true,'migration bootstrap server should start');boot.kill();await once(boot,'exit');
 execFileSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/bootstrap-admin.mjs'],{cwd:process.cwd(),env,stdio:'pipe'});
 const child=spawn(process.execPath,['--experimental-sqlite','apps/lpk-management/src/server.js'],{cwd:process.cwd(),env,stdio:'ignore'});
 t.after(async()=>{child.kill();await once(child,'exit');await new Promise(resolve=>webhook.close(resolve));rmSync(dir,{recursive:true,force:true});});
 let healthy=false;for(let i=0;i<50;i++){try{healthy=(await fetch(base+'/api/health')).ok;if(healthy)break;}catch{}await new Promise(r=>setTimeout(r,100));}assert.equal(healthy,true,'server should start');
 const unauth=await fetch(base+'/api/programs');assert.equal(unauth.status,401);
 for(let i=0;i<5;i++){const failed=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'throttle@example.test',password:'wrong-password'})});assert.equal(failed.status,401);}
 const throttled=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'throttle@example.test',password:'wrong-password'})});assert.equal(throttled.status,429);
 const login=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:env.LPK_ADMIN_EMAIL,password:env.LPK_ADMIN_PASSWORD})});
 assert.equal(login.status,200);const lj=await login.json(),cookie=login.headers.get('set-cookie').split(';')[0],csrf=lj.csrfToken;
 const adminHeaders={'content-type':'application/json','cookie':cookie,'x-csrf-token':csrf};
 const initialSettings=await fetch(base+'/api/settings',{headers:{cookie}});assert.equal(initialSettings.status,200);assert.equal((await initialSettings.json()).officialIdentityStatus,'pending');
 const publicUrlAttempt=await fetch(base+'/api/settings',{method:'POST',headers:adminHeaders,body:JSON.stringify({institutionName:'LPK Demo',publicUrl:'http://example.test',officialIdentityStatus:'pending'})});assert.equal(publicUrlAttempt.status,400,'public address must use HTTPS');
 const wrongImage=await fetch(base+'/api/settings',{method:'POST',headers:adminHeaders,body:JSON.stringify({institutionName:'LPK Demo',address:'Alamat demo',publicUrl:'https://lpk.example.test',logo:'data:image/png;base64,SGVsbG8=',officialIdentityStatus:'pending'})});assert.equal(wrongImage.status,400,'image content must match its declared format');
 const validSettings=await fetch(base+'/api/settings',{method:'POST',headers:adminHeaders,body:JSON.stringify({institutionName:'LPK Demo',address:'Alamat demo',publicUrl:'https://lpk.example.test',directorName:'Pejabat Demo',directorTitle:'Kepala LPK',officialIdentityStatus:'pending'})});assert.equal(validSettings.status,200);
 const verifyWithoutAssets=await fetch(base+'/api/settings',{method:'POST',headers:adminHeaders,body:JSON.stringify({institutionName:'LPK Demo',address:'Alamat demo',publicUrl:'https://lpk.example.test',directorName:'Pejabat Demo',directorTitle:'Kepala LPK',officialIdentityStatus:'verified'})});assert.equal(verifyWithoutAssets.status,409,'cannot verify institution identity without official assets');
 const tinyPng='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/ZQAAAABJRU5ErkJggg==';
 const uploadAssets=await fetch(base+'/api/settings',{method:'POST',headers:adminHeaders,body:JSON.stringify({institutionName:'LPK Demo',address:'Alamat demo',publicUrl:'https://lpk.example.test',directorName:'Pejabat Demo',directorTitle:'Kepala LPK',logo:tinyPng,signature:tinyPng,officialIdentityStatus:'verified'})});assert.equal(uploadAssets.status,200,'valid private PNG assets can be saved');
 assert.equal((await fetch(base+'/api/settings/assets/logo')).status,401,'private logo cannot be fetched without a session');
 const privateLogo=await fetch(base+'/api/settings/assets/logo',{headers:{cookie}});assert.equal(privateLogo.status,200);assert.equal(privateLogo.headers.get('content-type'),'image/png');
 assert.equal((await fetch(base+'/api/settings',{headers:{cookie}}).then(r=>r.json())).officialIdentityStatus,'verified');


 assert.equal((await fetch(base+'/api/programs',{method:'POST',headers:{'content-type':'application/json','cookie':cookie,'content-type':'application/json'},body:JSON.stringify({code:'CSRF',name:'Should Be Blocked'})})).status,403,'state-changing requests require CSRF token');
 assert.equal((await fetch(base+'/api/programs',{method:'POST',headers:{'content-type':'application/json','cookie':cookie,'x-csrf-token':'invalid'},body:JSON.stringify({code:'CSRF2',name:'Should Be Blocked'})})).status,403,'invalid CSRF token is rejected');
 const post=async(path,data)=>fetch(base+'/api'+path,{method:'POST',headers:{'content-type':'application/json','cookie':cookie,'x-csrf-token':csrf},body:JSON.stringify(data)});
 assert.equal((await fetch(base+'/api/programs',{headers:{cookie}})).status,200);
 const secondary=await post('/users',{email:'session-target@example.test',name:'Target Sesi',password:'Strong-Session-Target-2026',role:'instructor'});assert.equal(secondary.status,201);
 const targetLogin=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'session-target@example.test',password:'Strong-Session-Target-2026'})});assert.equal(targetLogin.status,200);const targetCookie=targetLogin.headers.get('set-cookie').split(';')[0];
 const sessionList=await fetch(base+'/api/admin/sessions',{headers:{cookie}});assert.equal(sessionList.status,200);const sessionItems=(await sessionList.json()).items;const targetSession=sessionItems.find(x=>x.email==='session-target@example.test');assert.ok(targetSession);
 assert.equal((await fetch(base+'/api/admin/sessions',{headers:{cookie:targetCookie}})).status,403,'non-super-admin cannot enumerate sessions');
 assert.equal((await fetch(base+'/api/admin/sessions/'+targetSession.session_id,{method:'DELETE',headers:{cookie,'x-csrf-token':csrf}})).status,200,'super admin can revoke another user session');
 assert.equal((await fetch(base+'/api/programs',{headers:{cookie:targetCookie}})).status,401,'revoked session cannot access protected APIs');
 assert.equal((await fetch(base+'/api/admin/sessions/'+sessionItems.find(x=>x.email===env.LPK_ADMIN_EMAIL).session_id,{method:'DELETE',headers:{cookie,'x-csrf-token':csrf}})).status,400,'active admin cannot revoke its own session');

 const pr=await post('/programs',{code:'WEB01',name:'Web Development',durationHours:40});assert.equal(pr.status,201);const program=await pr.json();
 const publicPage=await fetch(base+'/apply');assert.equal(publicPage.status,200);assert.match(await publicPage.text(),/Pendaftaran Peserta Pelatihan/);const privacyPage=await fetch(base+'/privacy');assert.equal(privacyPage.status,200);assert.match(await privacyPage.text(),/Masa simpan dan permintaan data/);
 const publicPrograms=await fetch(base+'/api/public/programs').then(r=>r.json());assert.equal(publicPrograms.items.length,1);assert.equal(publicPrograms.items[0].name,'Web Development');
 const noConsent=await fetch(base+'/api/public/applications',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({applicantName:'Pemohon Web',email:'web@example.test',phone:'08123456789',programId:program.id})});assert.equal(noConsent.status,400,'public application requires explicit data-processing consent');
 const otpRequest=await fetch(base+'/api/public/verification/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'web@example.test',phone:'08123456789'})});assert.equal(otpRequest.status,201);const otpData=await otpRequest.json();assert.equal(delivered.length,2,'email and SMS/WhatsApp providers both receive OTP');assert.equal((await fetch(base+'/api/public/verification/confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({verificationId:otpData.verificationId,channel:'email',code:'000000'})})).status,400,'incorrect OTP is rejected');const emailCode=delivered.find(x=>x.to==='web@example.test').code,phoneCode=delivered.find(x=>x.to==='08123456789').code;for(const [channel,code] of [['email',emailCode],['phone',phoneCode]]){const verified=await fetch(base+'/api/public/verification/confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({verificationId:otpData.verificationId,channel,code})});assert.equal(verified.status,200);assert.equal((await verified.json()).verified,true);}const publicSubmission=await fetch(base+'/api/public/applications',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({applicantName:'Pemohon Web',email:'web@example.test',phone:'08123456789',programId:program.id,education:'SMA',address:'Klaten',consent:true,website:'',verificationId:otpData.verificationId})});assert.equal(publicSubmission.status,201);const publicApplication=await publicSubmission.json();assert.match(publicApplication.applicationNo,/^WEB-\d{8}-[A-F0-9]{8}$/);assert.equal(publicApplication.status,'pending');const statusOk=await fetch(base+'/api/public/application-status',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({applicationNo:publicApplication.applicationNo,email:'web@example.test',phone:'08123456789'})});assert.equal(statusOk.status,200);assert.equal((await statusOk.json()).status,'pending');const statusMismatch=await fetch(base+'/api/public/application-status',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({applicationNo:publicApplication.applicationNo,email:'wrong@example.test',phone:'08123456789'})});assert.equal(statusMismatch.status,404,'status lookup must not reveal records to mismatched contacts');

 const pa=await post('/participants',{registrationNo:'LPK-0001',name:'Peserta Uji',email:'peserta@example.test',programId:program.id});assert.equal(pa.status,201);const participant=await pa.json();
 const reqCreate=await post('/application-document-requirements',{programId:program.id,documentCode:'KTP',title:'Kartu Tanda Penduduk'});assert.equal(reqCreate.status,201);const requirement=await reqCreate.json();
 const appCreate=await post('/applications',{applicationNo:'APP-2026-0001',applicantName:'Calon Peserta',email:'calon@example.test',phone:'08123456789',programId:program.id,education:'SMA',address:'Klaten'});assert.equal(appCreate.status,201);const application=await appCreate.json();
 const missingDocs=await post('/applications/'+application.id+'/decision',{decision:'accepted',registrationNo:'LPK-ADM-0001'});assert.equal(missingDocs.status,422);assert.deepEqual((await missingDocs.json()).missingDocuments,['Kartu Tanda Penduduk']);
 const spoofedDoc=await post('/applications/'+application.id+'/documents',{requirementId:requirement.id,fileName:'ktp.png',fileData:'data:image/png;base64,SGVsbG8='});assert.equal(spoofedDoc.status,400,'document magic bytes must match declared MIME');
 const wrongExtension=await post('/applications/'+application.id+'/documents',{requirementId:requirement.id,fileName:'ktp.pdf',fileData:tinyPng});assert.equal(wrongExtension.status,400,'file extension must match actual content');
 const tooLargeBytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(512*1024)]);const tooLargeDoc=await post('/applications/'+application.id+'/documents',{requirementId:requirement.id,fileName:'oversize.png',fileData:'data:image/png;base64,'+tooLargeBytes.toString('base64')});assert.equal(tooLargeDoc.status,400,'documents larger than 512 KiB must be rejected');
 const docCreate=await post('/applications/'+application.id+'/documents',{requirementId:requirement.id,fileName:'../../ktp-pemohon.png',fileData:tinyPng});assert.equal(docCreate.status,201);const applicationDoc=await docCreate.json();assert.equal(applicationDoc.scanStatus,'clean');const duplicateDoc=await post('/applications/'+application.id+'/documents',{requirementId:requirement.id,fileName:'again.png',fileData:tinyPng});assert.equal(duplicateDoc.status,409,'duplicate upload is rejected');const eicarRequirement=await post('/application-document-requirements',{programId:program.id,documentCode:'EICAR',title:'Uji Antivirus',required:false});assert.equal(eicarRequirement.status,201);const eicarBytes=Buffer.concat([Buffer.from(tinyPng.split(',')[1],'base64'),Buffer.from('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')]);const infectedUpload=await post('/applications/'+application.id+'/documents',{requirementId:(await eicarRequirement.json()).id,fileName:'eicar.png',fileData:'data:image/png;base64,'+eicarBytes.toString('base64')});assert.equal(infectedUpload.status,400,'infected files are rejected by scanner');
 assert.equal((await fetch(base+'/api/application-documents/'+applicationDoc.id+'/file')).status,401,'private document download requires authentication');
 const privateDocument=await fetch(base+'/api/application-documents/'+applicationDoc.id+'/file',{headers:{cookie}});assert.equal(privateDocument.status,200);assert.match(privateDocument.headers.get('content-disposition'),/attachment/);assert.equal(privateDocument.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await privateDocument.arrayBuffer()).subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
 const storedDocumentFiles=readdirSync(join(dir,'private-documents'));assert.equal(storedDocumentFiles.length,1);assert.match(storedDocumentFiles[0],/^[a-f0-9-]{36}\.png$/);assert.equal(statSync(join(dir,'private-documents',storedDocumentFiles[0])).mode&0o777,0o600,'private document file permissions must be 0600');
 const docList=await fetch(base+'/api/applications/'+application.id+'/documents',{headers:{cookie}}).then(r=>r.json());assert.equal(docList.items[0].file_name,'ktp-pemohon.png','path components are removed from original filename');assert.equal(docList.items[0].scan_status,'clean');
 assert.equal((await fetch(base+'/api/application-documents/'+applicationDoc.id+'/status',{method:'PATCH',headers:{'content-type':'application/json',cookie,'x-csrf-token':csrf},body:JSON.stringify({status:'verified',note:'Nama dan nomor sesuai'})})).status,200);


 assert.equal((await post('/applications/'+application.id+'/decision',{decision:'accepted'})).status,400,'acceptance requires a unique participant registration number');
 const accepted=await post('/applications/'+application.id+'/decision',{decision:'accepted',registrationNo:'LPK-ADM-0001',note:'Dokumen diverifikasi'});assert.equal(accepted.status,200);const acceptedData=await accepted.json();assert.equal(acceptedData.status,'accepted');
 const acceptedList=await fetch(base+'/api/applications',{headers:{cookie}}).then(r=>r.json());const publicRecord=acceptedList.items.find(x=>x.application_no===publicApplication.applicationNo);assert.ok(publicRecord?.consent_at,'public application must retain consent timestamp');assert.equal(publicRecord.consent_version,'LPK-PRIVACY-2026-12-03-v1');const acceptedRow=acceptedList.items.find(x=>x.id===application.id);assert.equal(acceptedRow.status,'accepted');assert.equal(acceptedRow.participant_id,acceptedData.participantId);
 assert.equal((await post('/applications/'+application.id+'/decision',{decision:'rejected',note:'ubah keputusan'})).status,409,'final admission decision is immutable');
 const rejectedApp=await post('/applications',{applicationNo:'APP-2026-0002',applicantName:'Pemohon Ditolak',programId:program.id});assert.equal(rejectedApp.status,201);const rejectedId=(await rejectedApp.json()).id;
 assert.equal((await post('/applications/'+rejectedId+'/decision',{decision:'rejected',note:'Kuota penuh'})).status,200);
 assert.equal((await post('/applications/'+rejectedId+'/decision',{decision:'accepted',registrationNo:'LPK-ADM-0002'})).status,409,'rejected application cannot later be accepted');
 assert.equal((await post('/applications',{applicationNo:'APP-BAD',applicantName:'Email Invalid',email:'not-an-email',programId:program.id})).status,400);

 const co=await post('/cohorts',{programId:program.id,code:'WEB-BATCH-1',name:'Batch Web 1',startDate:'2026-12-01',endDate:'2027-01-01'});assert.equal(co.status,201);const cohort=await co.json();
 assert.equal((await post('/cohorts/'+cohort.id+'/enroll',{participantId:participant.id})).status,201);
 const instructor=await post('/users',{email:'instructor@example.test',name:'Instruktur Uji',password:'Strong-Instructor-Password-2026',role:'instructor'});assert.equal(instructor.status,201);const instructorUser=await instructor.json();
 const session=await post('/sessions',{cohortId:cohort.id,title:'Sesi HTML',startsAt:'2026-12-02T09:00:00',endsAt:'2026-12-02T11:00:00',instructorUserId:instructorUser.id});assert.equal(session.status,201);const trainingSession=await session.json();
 const instructorLogin=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'instructor@example.test',password:'Strong-Instructor-Password-2026'})});assert.equal(instructorLogin.status,200);const il=await instructorLogin.json(),icookie=instructorLogin.headers.get('set-cookie').split(';')[0];
 assert.equal((await fetch(base+'/api/applications',{headers:{cookie:icookie}})).status,403,'instructors cannot view admissions');assert.equal((await fetch(base+'/api/application-documents/'+applicationDoc.id+'/file',{headers:{cookie:icookie}})).status,403,'instructors cannot download private admission documents');assert.equal((await fetch(base+'/api/application-documents/'+applicationDoc.id+'/file',{headers:{cookie:icookie}})).status,403,'instructors cannot download private admission documents');
 const assessor=await post('/users',{email:'assessor@example.test',name:'Asesor Uji',password:'Strong-Assessor-Password-2026',role:'assessor'});assert.equal(assessor.status,201);
 const assessorLogin=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'assessor@example.test',password:'Strong-Assessor-Password-2026'})});assert.equal(assessorLogin.status,200);const al=await assessorLogin.json(),acookie=assessorLogin.headers.get('set-cookie').split(';')[0];

 const assessorData=await assessor.json();
 const unit=await post('/competency-units',{programId:program.id,code:'WEB-01',title:'Membuat Halaman Web',description:'Praktik dasar HTML',criteria:'Struktur valid; semantic HTML; aksesibilitas dasar'});assert.equal(unit.status,201);const competency=await unit.json();
 assert.equal((await post('/cohorts/'+cohort.id+'/assessors',{assessorUserId:assessorData.id})).status,201,'admin can assign an assessor to a cohort');
 const rubricCreate=await post('/competency-units/'+competency.id+'/rubric',{title:'Struktur dan semantic HTML',description:'Gunakan elemen semantic secara benar.',maxPoints:50,position:1});assert.equal(rubricCreate.status,201);const rubricCriterion=await rubricCreate.json();const rubricList=await fetch(base+'/api/competency-units/'+competency.id+'/rubric',{headers:{cookie:acookie}}).then(r=>r.json());assert.equal(rubricList.items.length,1);
 const scheduled=await post('/practical-assessments',{cohortId:cohort.id,participantId:participant.id,competencyUnitId:competency.id,assessorUserId:assessorData.id,assessmentDate:'2026-12-20'});assert.equal(scheduled.status,201);const practical=await scheduled.json();
 const assessorAssessments=await fetch(base+'/api/practical-assessments',{headers:{cookie:acookie}}).then(r=>r.json());assert.equal(assessorAssessments.items.length,1);
 const assessPost=(path,data)=>fetch(base+'/api'+path,{method:'POST',headers:{'content-type':'application/json','cookie':acookie,'x-csrf-token':al.csrfToken},body:JSON.stringify(data)});
 assert.equal((await assessPost('/practical-assessments/'+practical.id+'/evaluate',{status:'competent',feedback:'Memenuhi seluruh kriteria',rubricScores:[{criterionId:rubricCriterion.id,points:44,note:'Sudah baik'}]})).status,200);
 assert.equal((await assessPost('/practical-assessments/'+practical.id+'/evaluate',{status:'competent',feedback:'Percobaan kedua',rubricScores:[{criterionId:rubricCriterion.id,points:45}]})).status,409,'assessment result is immutable after grading');


 for(const path of ['/participants','/cohorts','/sessions','/attendance','/certificates','/results'])assert.equal((await fetch(base+'/api'+path,{headers:{cookie:acookie}})).status,403,'unassigned assessor must not read '+path);
 const ipost=(path,data)=>fetch(base+'/api'+path,{method:'POST',headers:{'content-type':'application/json','cookie':icookie,'x-csrf-token':il.csrfToken},body:JSON.stringify(data)});
 assert.equal((await fetch(base+'/api/participants',{headers:{cookie:icookie}}).then(r=>r.json()).then(j=>j.items.length)),1);
 assert.equal((await ipost('/attendance',{participantId:participant.id,date:'2026-12-02',status:'present'})).status,403);
 const att=await post('/attendance',{participantId:participant.id,sessionId:trainingSession.id,date:'2026-12-02',status:'present'});assert.equal(att.status,201);
 const ex=await post('/exams',{title:'Tes Dasar',programId:program.id,durationMinutes:30,passingScore:70});assert.equal(ex.status,201);const exam=await ex.json();
 const q=await post('/exams/'+exam.id+'/questions',{prompt:'HTML singkatan?',optionA:'HyperText Markup Language',optionB:'HighText Machine Language',optionC:'Home Tool Markup Language',optionD:'Hyperlinks Text Management Language',correctOption:'A',points:2});assert.equal(q.status,201);
 assert.equal((await post('/exams/'+exam.id+'/publish',{})).status,200);
 const unrelatedProgram=await post('/programs',{code:'DES02',name:'Desain Grafis',durationHours:32});assert.equal(unrelatedProgram.status,201);const unrelatedProgramData=await unrelatedProgram.json();const unrelatedExam=await post('/exams',{title:'Ujian Desain Grafis',programId:unrelatedProgramData.id,durationMinutes:30,passingScore:70});assert.equal(unrelatedExam.status,201);const unrelatedExamData=await unrelatedExam.json();assert.equal((await post('/exams/'+unrelatedExamData.id+'/questions',{prompt:'Warna primer?',optionA:'Merah',optionB:'Hitam',optionC:'Putih',optionD:'Abu-abu',correctOption:'A',points:1})).status,201);assert.equal((await post('/exams/'+unrelatedExamData.id+'/publish',{})).status,200);
 const createUser=await post('/users',{email:'learner@example.test',name:'Peserta Login',password:'Strong-Test-Password-2026',role:'participant',participantId:participant.id});assert.equal(createUser.status,201);
 const learnerLogin=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'learner@example.test',password:'Strong-Test-Password-2026'})});assert.equal(learnerLogin.status,200);
 const pl=await learnerLogin.json(),pcookie=learnerLogin.headers.get('set-cookie').split(';')[0];
 const learnerExamList=await fetch(base+'/api/exams',{headers:{cookie:pcookie}}).then(r=>r.json());assert.deepEqual(learnerExamList.items.map(x=>x.title),['Tes Dasar'],'participants only see published exams for their enrolled program');
 const learnerPractical=await fetch(base+'/api/practical-assessments',{headers:{cookie:pcookie}}).then(r=>r.json());assert.equal(learnerPractical.items.length,1);assert.equal(learnerPractical.items[0].score,88);
 const ppost=(path,data)=>fetch(base+'/api'+path,{method:'POST',headers:{'content-type':'application/json','cookie':pcookie,'x-csrf-token':pl.csrfToken},body:JSON.stringify(data)});
 assert.equal((await ppost('/attempts',{examId:unrelatedExamData.id,participantId:participant.id})).status,403,'participant cannot start another program exam even by direct API request');
 const material=await post('/materials',{cohortId:cohort.id,title:'Modul HTML',content:'Belajar struktur dokumen HTML',resourceUrl:'https://example.test/modul'});assert.equal(material.status,201);
 assert.equal((await ppost('/materials',{cohortId:cohort.id,title:'Tidak boleh',content:'x'})).status,403);
 assert.equal((await ppost('/assignments',{cohortId:cohort.id,title:'Tidak boleh',instructions:'x',dueDate:'2026-12-31'})).status,403);
 const assignment=await post('/assignments',{cohortId:cohort.id,title:'Praktik HTML',instructions:'Buat halaman profil sederhana.',dueDate:'2026-12-31',maxScore:100});assert.equal(assignment.status,201);const assignmentData=await assignment.json();
 assert.equal((await ipost('/materials',{cohortId:cohort.id,title:'Materi instruktur',content:'Catatan sesi'})).status,201,'assigned instructor can publish cohort materials');
 assert.equal((await ipost('/assignments',{cohortId:cohort.id,title:'Tugas instruktur',instructions:'Kumpulkan latihan.',dueDate:'2026-12-30',maxScore:50})).status,201,'assigned instructor can create cohort assignments');
 const learnerMaterials=await fetch(base+'/api/materials',{headers:{cookie:pcookie}}).then(r=>r.json());assert.equal(learnerMaterials.items.length,2);
 const learnerAssignments=await fetch(base+'/api/assignments',{headers:{cookie:pcookie}}).then(r=>r.json());assert.equal(learnerAssignments.items.length,2);
 const submission=await ppost('/assignments/'+assignmentData.id+'/submissions',{submissionText:'<html><body>Profil</body></html>'});assert.equal(submission.status,201);
 const submitted=await fetch(base+'/api/submissions',{headers:{cookie:pcookie}}).then(r=>r.json());assert.equal(submitted.items.length,1);const submissionId=submitted.items[0].id;
 assert.equal((await ppost('/submissions/'+submissionId+'/grade',{score:90,feedback:'Bagus'})).status,403,'participants cannot grade submissions');
 assert.equal((await ipost('/submissions/'+submissionId+'/grade',{score:90,feedback:'Bagus'})).status,200,'assigned instructor can grade');
 const graded=await fetch(base+'/api/submissions',{headers:{cookie:pcookie}}).then(r=>r.json());assert.equal(graded.items[0].score,90);assert.equal(graded.items[0].status,'graded');
 assert.equal((await ppost('/assignments/'+assignmentData.id+'/submissions',{submissionText:'Perbaikan'})).status,409,'graded assignment cannot be resubmitted');
 assert.equal((await ipost('/attempts',{examId:exam.id,participantId:participant.id})).status,403,'instructors must not impersonate participants in exams');
 const start=await ppost('/attempts',{examId:exam.id,participantId:participant.id});assert.equal(start.status,201);const attempt=await start.json();assert.equal((await ppost('/attempts',{examId:exam.id,participantId:participant.id})).status,409);
 assert.equal((await ipost('/attempts/'+attempt.attemptId+'/submit',{answers:[{questionId:attempt.questions[0].id,option:'A'}]})).status,403,'instructors must not submit participant attempts');
 assert.equal((await ppost('/attempts/'+attempt.attemptId+'/submit',{answers:[{questionId:attempt.questions[0].id,option:'X'}]})).status,400,'invalid answer options are rejected');
 assert.equal((await ppost('/attempts/'+attempt.attemptId+'/submit',{answers:[{questionId:attempt.questions[0].id,option:'A'},{questionId:attempt.questions[0].id,option:'A'}]})).status,400,'duplicate question answers are rejected');
 const submit=await ppost('/attempts/'+attempt.attemptId+'/submit',{answers:[{questionId:attempt.questions[0].id,option:'A'}]});assert.equal(submit.status,200);const result=await submit.json();assert.equal(result.score,100);assert.equal(result.passed,true);
 assert.equal((await fetch(base+'/api/results',{headers:{cookie}})).status,200);
 const essayExamResponse=await post('/exams',{title:'Ujian Essay HTML',programId:program.id,durationMinutes:30,passingScore:70});assert.equal(essayExamResponse.status,201);const essayExam=await essayExamResponse.json();
 const essayQuestionResponse=await post('/exams/'+essayExam.id+'/questions',{questionType:'essay',prompt:'Jelaskan fungsi elemen HTML semantic dan berikan dua contoh.',points:10});assert.equal(essayQuestionResponse.status,201);
 assert.equal((await post('/exams/'+essayExam.id+'/publish',{})).status,200);
 const essayStartResponse=await ppost('/attempts',{examId:essayExam.id});assert.equal(essayStartResponse.status,201);const essayAttempt=await essayStartResponse.json();assert.equal(essayAttempt.questions[0].questionType,'essay');assert.equal(essayAttempt.questions[0].options,undefined);
 const essaySubmit=await ppost('/attempts/'+essayAttempt.attemptId+'/submit',{answers:[{questionId:essayAttempt.questions[0].id,text:'Elemen semantic menjelaskan makna konten, misalnya header dan article.'}]});assert.equal(essaySubmit.status,200);assert.equal((await essaySubmit.json()).status,'awaiting_manual_grading');
 assert.equal((await ipost('/attempts/'+essayAttempt.attemptId+'/grade',{grades:[{questionId:essayAttempt.questions[0].id,points:8,feedback:'Penjelasan tepat.'}]})).status,403,'instructors cannot grade exams unless granted admin access');
 const essayGrade=await post('/attempts/'+essayAttempt.attemptId+'/grade',{grades:[{questionId:essayAttempt.questions[0].id,points:8,feedback:'Penjelasan tepat.'}]});assert.equal(essayGrade.status,200);const essayResult=await essayGrade.json();assert.equal(essayResult.score,80);assert.equal(essayResult.passed,true);
 assert.equal((await post('/attempts/'+essayAttempt.attemptId+'/grade',{grades:[{questionId:essayAttempt.questions[0].id,points:8,feedback:'Nilai ulang'}]})).status,409,'graded essay results are immutable');

 assert.equal((await fetch(base+'/api/cohorts',{headers:{cookie:pcookie}}).then(r=>r.json()).then(j=>j.items.length)),1);
 assert.equal((await fetch(base+'/api/sessions',{headers:{cookie:pcookie}}).then(r=>r.json()).then(j=>j.items.length)),1);
 const forgedStart=await ppost('/attempts',{examId:exam.id,participantId:participant.id+999});assert.equal(forgedStart.status,201,'participant identity must come from the authenticated account, not request input');
 const completed=await fetch(base+'/api/participants/'+participant.id+'/status',{method:'PATCH',headers:{'content-type':'application/json','cookie':cookie,'x-csrf-token':csrf},body:JSON.stringify({status:'completed'})});assert.equal(completed.status,200);
 const followup=await post('/alumni/followups',{participantId:participant.id,followupDate:'2026-12-03',employmentStatus:'employed',employerName:'PT Contoh',jobTitle:'Junior Web Developer',industry:'Teknologi',nextFollowupDate:'2027-03-03',notes:'Lulusan telah bekerja'});assert.equal(followup.status,201);
 const alumniReport=await fetch(base+'/api/reports/alumni?from=2026-12-01&to=2026-12-31',{headers:{cookie}}).then(r=>r.json());assert.equal(alumniReport.summary.followup_count,1);assert.equal(alumniReport.summary.employment_rate,100);
 const learnerAlumni=await fetch(base+'/api/alumni',{headers:{cookie:pcookie}}).then(r=>r.json());assert.equal(learnerAlumni.items.length,1);

 const issued=await post('/certificates',{participantId:participant.id,certificateNo:'LPK-CERT-0001'});assert.equal(issued.status,201);const certificate=await issued.json();
 const verified=await fetch(base+'/api/certificates/verify/LPK-CERT-0001').then(r=>r.json());assert.equal(verified.valid,true);
 assert.equal((await post('/certificates/'+certificate.id+'/revoke',{})).status,200);
 const revoked=await fetch(base+'/api/certificates/verify/LPK-CERT-0001').then(r=>r.json());assert.equal(revoked.valid,false);
 const expiredIssue=await post('/certificates',{participantId:participant.id,certificateNo:'LPK-CERT-EXPIRED-TEST',expiresOn:'2020-01-01'});assert.equal(expiredIssue.status,400,'expired-on-issue date is rejected');
 const datedIssue=await post('/certificates',{participantId:participant.id,certificateNo:'LPK-CERT-EXPIRY-TEST',expiresOn:'2099-12-31'});assert.equal(datedIssue.status,201);const datedVerify=await fetch(base+'/api/certificates/verify/LPK-CERT-EXPIRY-TEST').then(r=>r.json());assert.equal(datedVerify.valid,true);assert.equal(datedVerify.certificate.expires_on,'2099-12-31');
 const qrResponse=await fetch(base+'/certificates/qr/LPK-CERT-EXPIRY-TEST');assert.equal(qrResponse.status,200);assert.match(qrResponse.headers.get('content-type'),/image\/svg\+xml/);const qrSvg=await qrResponse.text();assert.match(qrSvg,/<svg/);assert.match(qrSvg,/width=\"240\"/);assert.match(qrSvg,/<path/);assert.equal((await fetch(base+'/certificates/qr/NO-SUCH-CERT')).status,404);
 const printPage=await fetch(base+'/certificates/print/LPK-CERT-EXPIRY-TEST');assert.equal(printPage.status,200);assert.match(printPage.headers.get('content-type'),/text\/html/);const printable=await printPage.text();assert.match(printable,/SERTIFIKAT/);assert.match(printable,/Peserta Uji/);assert.match(printable,/2099-12-31/);assert.match(printable,/api\/certificates\/verify/);assert.match(printable,/window\.print/);assert.match(printable,/QR Code verifikasi sertifikat/);assert.match(printable,/certificates\/qr\//);assert.ok(printable.includes('data:image/png;base64,'),'approved logo and signature are embedded in certificate');assert.ok(printable.includes('Pejabat Demo'),'authorized officer identity appears on certificate');const missingPrint=await fetch(base+'/certificates/print/NO-SUCH-CERT');assert.equal(missingPrint.status,404);
 const malformedIssue=await post('/certificates',{participantId:participant.id,certificateNo:'LPK-CERT-BAD-DATE',expiresOn:'2099-02-31'});assert.equal(malformedIssue.status,400,'invalid calendar date is rejected');
 const invoice=await post('/invoices',{participantId:participant.id,invoiceNo:'INV-LPK-0001',description:'Biaya pelatihan Web',amount:1500000,dueDate:'2026-12-31'});assert.equal(invoice.status,201);const invoiceData=await invoice.json();
 const otherParticipant=await post('/participants',{registrationNo:'LPK-0002',name:'Peserta Kedua',programId:program.id});assert.equal(otherParticipant.status,201);
 const otherInvoice=await post('/invoices',{participantId:(await otherParticipant.json()).id,invoiceNo:'INV-LPK-0002',description:'Biaya pelatihan Web',amount:500000,dueDate:'2026-12-31'});assert.equal(otherInvoice.status,201);
 const ownInvoices=await fetch(base+'/api/invoices',{headers:{cookie:pcookie}}).then(r=>r.json());assert.equal(ownInvoices.items.length,1);assert.equal(ownInvoices.items[0].invoice_no,'INV-LPK-0001');
 assert.equal((await fetch(base+'/api/invoices',{headers:{cookie:icookie}})).status,403,'instructors cannot read finance data');
 const secondAccount=await post('/users',{email:'second@example.test',name:'Peserta Kedua',password:'Strong-Second-Password-2026',role:'participant',participantId:(await fetch(base+'/api/participants',{headers:{cookie}}).then(r=>r.json())).items.find(x=>x.registration_no==='LPK-0002').id});assert.equal(secondAccount.status,201);
 const secondLogin=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'second@example.test',password:'Strong-Second-Password-2026'})});assert.equal(secondLogin.status,200); const secondLoginData=await secondLogin.json();
 const secondCookie=secondLogin.headers.get('set-cookie').split(';')[0];
 const secondPost=(path,data)=>fetch(base+'/api'+path,{method:'POST',headers:{'content-type':'application/json','cookie':secondCookie,'x-csrf-token':secondLoginData.csrfToken},body:JSON.stringify(data)});
 assert.equal((await secondPost('/assignments/'+assignmentData.id+'/submissions',{submissionText:'Bukan anggota kelas'})).status,404,'non-enrolled participant cannot submit cohort assignments');
 const secondInvoices=await fetch(base+'/api/invoices',{headers:{cookie:secondCookie}}).then(r=>r.json());assert.equal(secondInvoices.items.length,1);assert.equal(secondInvoices.items[0].invoice_no,'INV-LPK-0002','participants must not see another participant invoice');
 assert.equal((await ppost('/invoices',{participantId:participant.id,invoiceNo:'FORBIDDEN',description:'x',amount:1,dueDate:'2026-12-31'})).status,403);
 const partial=await post('/invoices/'+invoiceData.id+'/payments',{amount:500000,paymentDate:'2026-12-03',reference:'TRX-001'});assert.equal(partial.status,201);assert.equal((await partial.json()).status,'partial');
 const overpay=await post('/invoices/'+invoiceData.id+'/payments',{amount:1100000,paymentDate:'2026-12-03'});assert.equal(overpay.status,409);
 const finalPayment=await post('/invoices/'+invoiceData.id+'/payments',{amount:1000000,paymentDate:'2026-12-04',reference:'TRX-002'});assert.equal(finalPayment.status,201);assert.equal((await finalPayment.json()).status,'paid');
 const invoiceList=await fetch(base+'/api/invoices',{headers:{cookie}}).then(r=>r.json());assert.equal(invoiceList.items.find(x=>x.id===invoiceData.id).paid_amount,1500000);assert.equal(invoiceList.items.find(x=>x.id===invoiceData.id).status,'paid');
 const paymentLedger=await fetch(base+'/api/payments',{headers:{cookie}}).then(r=>r.json());assert.equal(paymentLedger.items.length,2);
 assert.equal((await fetch(base+'/api/payments',{headers:{cookie:pcookie}})).status,403);
 const reportUrl=base+'/api/reports/finance?from=2026-12-01&to=2026-12-31';
 const financeReport=await fetch(reportUrl,{headers:{cookie}});assert.equal(financeReport.status,200);const report=await financeReport.json();
 assert.equal(report.summary.invoice_count,2);assert.equal(report.summary.invoiced_amount,2000000);assert.equal(report.summary.received_amount,1500000);assert.equal(report.summary.payment_count,2);assert.equal(report.summary.outstanding_amount,500000);
 assert.equal(report.items.find(x=>x.invoice_no==='INV-LPK-0001').period_received,1500000);
 assert.equal((await fetch(reportUrl,{headers:{cookie:pcookie}})).status,403,'participants cannot access finance reconciliation');
 assert.equal((await fetch(base+'/api/reports/finance?from=2026-02-30&to=2026-12-31',{headers:{cookie}})).status,400,'invalid calendar dates must be rejected');
 const csv=await fetch(base+'/api/reports/finance.csv?from=2026-12-01&to=2026-12-31',{headers:{cookie}});assert.equal(csv.status,200);assert.ok(csv.headers.get('content-type').includes('text/csv'));assert.match(await csv.text(),/INV-LPK-0001/);


 const opsUrl=base+'/api/reports/operations?from=2026-12-01&to=2026-12-31';
 const ops=await fetch(opsUrl,{headers:{cookie}});
 assert.equal(ops.status,200,await ops.clone().text());const opsReport=await ops.json();
 assert.equal(opsReport.participants.find(x=>x.status==='completed').count,1);
 assert.equal(opsReport.attendance.find(x=>x.status==='present').count,1);
 assert.equal(opsReport.exams.attempt_count,2);
 assert.equal(opsReport.exams.passed_count,2);
 assert.equal(opsReport.exams.pass_rate,100);
 assert.equal((await fetch(opsUrl,{headers:{cookie:pcookie}})).status,403,'participants cannot access operational reports');
 assert.equal((await fetch(base+'/api/reports/operations?from=2026-02-30&to=2026-12-31',{headers:{cookie}})).status,400,'invalid operational report dates must be rejected');
 const logout=await fetch(base+'/api/logout',{method:'POST',headers:{cookie,'x-csrf-token':csrf}});assert.equal(logout.status,200);assert.equal((await fetch(base+'/api/programs',{headers:{cookie}})).status,401,'logout revokes the server-side session');

});
