import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';

test('LPK local SQLite API: login, program, participant, attendance and exam scoring',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'lpk-test-')),port=18000+Math.floor(Math.random()*20000),base='http://127.0.0.1:'+port;
 const env={...process.env,LPK_DATA_DIR:dir,LPK_PORT:String(port),LPK_HOST:'127.0.0.1',LPK_ADMIN_EMAIL:'admin@example.test',LPK_ADMIN_NAME:'Test Admin',LPK_ADMIN_PASSWORD:'Correct-Horse-Battery-42'};
 // Start once to apply migrations, then stop before bootstrapping the administrator.
 const bootPort=port+1,bootBase='http://127.0.0.1:'+bootPort;
 const boot=spawn(process.execPath,['--experimental-sqlite','apps/lpk-management/src/server.js'],{cwd:process.cwd(),env:{...env,LPK_PORT:String(bootPort)},stdio:'ignore'});
 let bootHealthy=false;for(let i=0;i<50;i++){try{bootHealthy=(await fetch(bootBase+'/api/health')).ok;if(bootHealthy)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.equal(bootHealthy,true,'migration bootstrap server should start');boot.kill();await once(boot,'exit');
 execFileSync(process.execPath,['--experimental-sqlite','apps/lpk-management/scripts/bootstrap-admin.mjs'],{cwd:process.cwd(),env,stdio:'pipe'});
 const child=spawn(process.execPath,['--experimental-sqlite','apps/lpk-management/src/server.js'],{cwd:process.cwd(),env,stdio:'ignore'});
 t.after(async()=>{child.kill();await once(child,'exit');rmSync(dir,{recursive:true,force:true});});
 let healthy=false;for(let i=0;i<50;i++){try{healthy=(await fetch(base+'/api/health')).ok;if(healthy)break;}catch{}await new Promise(r=>setTimeout(r,100));}assert.equal(healthy,true,'server should start');
 const unauth=await fetch(base+'/api/programs');assert.equal(unauth.status,401);
 const login=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:env.LPK_ADMIN_EMAIL,password:env.LPK_ADMIN_PASSWORD})});
 assert.equal(login.status,200);const lj=await login.json(),cookie=login.headers.get('set-cookie').split(';')[0],csrf=lj.csrfToken;
 const post=async(path,data)=>fetch(base+'/api'+path,{method:'POST',headers:{'content-type':'application/json','cookie':cookie,'x-csrf-token':csrf},body:JSON.stringify(data)});
 assert.equal((await fetch(base+'/api/programs',{headers:{cookie}})).status,200);
 const pr=await post('/programs',{code:'WEB01',name:'Web Development',durationHours:40});assert.equal(pr.status,201);const program=await pr.json();
 const pa=await post('/participants',{registrationNo:'LPK-0001',name:'Peserta Uji',email:'peserta@example.test',programId:program.id});assert.equal(pa.status,201);const participant=await pa.json();
 const att=await post('/attendance',{participantId:participant.id,date:'2026-12-02',status:'present'});assert.equal(att.status,201);
 const ex=await post('/exams',{title:'Tes Dasar',programId:program.id,durationMinutes:30,passingScore:70});assert.equal(ex.status,201);const exam=await ex.json();
 const q=await post('/exams/'+exam.id+'/questions',{prompt:'HTML singkatan?',optionA:'HyperText Markup Language',optionB:'HighText Machine Language',optionC:'Home Tool Markup Language',optionD:'Hyperlinks Text Management Language',correctOption:'A',points:2});assert.equal(q.status,201);
 assert.equal((await post('/exams/'+exam.id+'/publish',{})).status,200);
 const createUser=await post('/users',{email:'learner@example.test',name:'Peserta Login',password:'Strong-Test-Password-2026',role:'participant',participantId:participant.id});assert.equal(createUser.status,201);
 const learnerLogin=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'learner@example.test',password:'Strong-Test-Password-2026'})});assert.equal(learnerLogin.status,200);
 const pl=await learnerLogin.json(),pcookie=learnerLogin.headers.get('set-cookie').split(';')[0];
 const ppost=(path,data)=>fetch(base+'/api'+path,{method:'POST',headers:{'content-type':'application/json','cookie':pcookie,'x-csrf-token':pl.csrfToken},body:JSON.stringify(data)});
 const start=await ppost('/attempts',{examId:exam.id,participantId:participant.id});assert.equal(start.status,201);const attempt=await start.json();
 const submit=await ppost('/attempts/'+attempt.attemptId+'/submit',{answers:[{questionId:attempt.questions[0].id,option:'A'}]});assert.equal(submit.status,200);const result=await submit.json();assert.equal(result.score,100);assert.equal(result.passed,true);
 assert.equal((await fetch(base+'/api/results',{headers:{cookie}})).status,200);
 assert.equal((await ppost('/attempts',{examId:exam.id,participantId:participant.id+999})).status,404);
});
