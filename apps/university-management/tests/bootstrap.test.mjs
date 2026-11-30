import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { DatabaseSync } from "node:sqlite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(ROOT, "../..");
const delay = ms => new Promise(resolveDelay => setTimeout(resolveDelay, ms));
async function freePort() {
  const probe = createServer();
  await new Promise((resolveListen, reject) => probe.listen(0, "127.0.0.1", resolveListen).once("error", reject));
  const port = probe.address().port;
  await new Promise(resolveClose => probe.close(resolveClose));
  return port;
}
function runProcess(command, args, options) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(command,args,options);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data",chunk=>{stdout+=chunk;});
    child.stderr.on("data",chunk=>{stderr+=chunk;});
    child.once("error",reject);
    child.once("exit",code=>resolveRun({code,stdout,stderr}));
  });
}

test("first administrator bootstrap applies atomically on a fresh local database", async () => {
  const temp = await mkdtemp(resolve(tmpdir(),"ums-bootstrap-"));
  const port = await freePort();
  const server = spawn(process.execPath,["--experimental-sqlite",resolve(ROOT,"src/local-server.js")],{
    cwd:REPO,
    env:{...process.env,UMS_DATA_DIR:temp,PORT:String(port),HOST:"127.0.0.1"},
    stdio:["ignore","ignore","pipe"]
  });
  let serverStderr = "";
  server.stderr.setEncoding("utf8");
  server.stderr.on("data",chunk=>{serverStderr+=chunk;});
  const base = "http://127.0.0.1:"+port;
  try {
    let ready = false;
    for(let i=0;i<60;i++) {
      try { const response=await fetch(base+"/api/health"); if(response.ok){ready=true;break;} } catch {}
      if(server.exitCode!==null) break;
      await delay(100);
    }
    assert.equal(ready,true,"local server did not initialize migrations: "+serverStderr);
    server.kill("SIGTERM");
    await Promise.race([new Promise(resolveExit=>server.once("exit",resolveExit)),delay(2000)]);
    const env = {
      ...process.env,
      UMS_DATA_DIR:temp,
      UMS_ADMIN_INSTITUTION_CODE:"BOOTSTRAP-U",
      UMS_ADMIN_INSTITUTION_NAME:"Bootstrap University",
      UMS_ADMIN_EMAIL:"admin@bootstrap.test",
      UMS_ADMIN_NAME:"Bootstrap Admin",
      UMS_ADMIN_PASSWORD:"Bootstrap-Password-2026!"
    };
    const result = await runProcess(process.execPath,[resolve(ROOT,"scripts/bootstrap-admin.mjs")],{cwd:REPO,env,stdio:["ignore","pipe","pipe"]});
    assert.equal(result.code,0,"bootstrap failed: "+result.stderr);
    assert.match(result.stdout,/University administrator created/);
    const db = new DatabaseSync(resolve(temp,"university.sqlite"));
    const user = db.prepare("SELECT id,institution_id,email,password_hash FROM users WHERE email=?").get("admin@bootstrap.test");
    assert.ok(user);
    assert.ok(user.password_hash.startsWith("scrypt$"));
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM user_roles WHERE institution_id=? AND user_id=?").get(user.institution_id,user.id).n,1);
    assert.ok(db.prepare("SELECT COUNT(*) AS n FROM role_permissions WHERE institution_id=? AND role_id IN (SELECT role_id FROM user_roles WHERE institution_id=? AND user_id=?)").get(user.institution_id,user.institution_id,user.id).n>0);
    db.close();
    const secondRun = await runProcess(process.execPath,[resolve(ROOT,"scripts/bootstrap-admin.mjs")],{cwd:REPO,env,stdio:["ignore","pipe","pipe"]});
    assert.notEqual(secondRun.code,0);
    assert.match(secondRun.stderr,/Institution already exists/);
  } finally {
    if(server.exitCode===null) server.kill("SIGTERM");
    await rm(temp,{recursive:true,force:true});
  }
});
