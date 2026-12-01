import { createServer } from "node:http";
import { readFile, writeFile, unlink, mkdir, readdir } from "node:fs/promises";
import { resolve, extname, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(ROOT, "../..");
const DATA_DIR = resolve(process.env.UMS_DATA_DIR || resolve(REPO, "var/university"));
const DB_PATH = resolve(DATA_DIR, "university.sqlite");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 8788);
const SESSION_HOURS = 8;
const MAX_BODY = 14 * 1024 * 1024;
await mkdir(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
db.exec("CREATE TABLE IF NOT EXISTS _ums_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
const migrationDir = resolve(ROOT, "migrations");
for (const name of (await readdir(migrationDir)).filter(n => /^\d+_[a-z0-9_-]+\.sql$/i.test(n)).sort()) {
  if (db.prepare("SELECT 1 FROM _ums_migrations WHERE name=?").get(name)) continue;
  const sql = await readFile(resolve(migrationDir, name), "utf8");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(sql);
    db.prepare("INSERT INTO _ums_migrations(name) VALUES(?)").run(name);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw new Error("University migration " + name + " failed: " + error.message);
  }
}
db.exec(await readFile(resolve(ROOT, "seeders/0001_permissions.sql"), "utf8"));

const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png" };
const hash = value => createHash("sha256").update(value).digest("hex");
const send = (res, status, payload, headers = {}) => {
  res.writeHead(status, {
    "content-type":"application/json; charset=utf-8",
    "cache-control":"no-store",
    "x-content-type-options":"nosniff",
    "x-frame-options":"DENY",
    "referrer-policy":"no-referrer",
    "content-security-policy":"default-src 'none'; frame-ancestors 'none'",
    ...headers
  });
  res.end(JSON.stringify(payload));
};
const readJson = req => new Promise((resolveBody, reject) => {
  let body = "";
  req.on("data", chunk => {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY) {
      reject(Object.assign(new Error("body_too_large"), { status:413 }));
      req.destroy();
    }
  });
  req.on("end", () => {
    try { resolveBody(body ? JSON.parse(body) : {}); }
    catch { reject(Object.assign(new Error("invalid_json"), { status:400 })); }
  });
  req.on("error", reject);
});
const cookieValue = (req, name) => {
  const part = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
};
const sessionFor = req => {
  const token = cookieValue(req, "ums_session");
  if (!token) return null;
  return db.prepare(`SELECT s.id AS session_id,s.csrf_hash,s.expires_at,u.id,u.institution_id,u.email,u.full_name,u.campus_id,u.auth_version,i.code AS institution_code,i.name AS institution_name
    FROM auth_sessions s JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id
    JOIN institutions i ON i.id=u.institution_id
    WHERE s.token_hash=? AND s.expires_at>? AND s.auth_version=u.auth_version AND u.status='ACTIVE'`).get(hash(token), new Date().toISOString()) || null;
};
const permissionsFor = (institutionId, userId) => db.prepare(`SELECT DISTINCT rp.permission_code AS code
  FROM user_roles ur JOIN role_permissions rp ON rp.institution_id=ur.institution_id AND rp.role_id=ur.role_id
  WHERE ur.institution_id=? AND ur.user_id=? ORDER BY rp.permission_code`).all(institutionId, userId).map(x => x.code);
const csrfValid = (session, req) => {
  const supplied = req.headers["x-csrf-token"];
  return typeof supplied === "string" && timingSafeEqual(Buffer.from(hash(supplied)), Buffer.from(session.csrf_hash));
};
const permissionSet = session => new Set(permissionsFor(session.institution_id,session.id));
const hasPermission = (session, code) => permissionSet(session).has(code);
const campusIdsFor = session => {
  if (hasPermission(session,"ums:institution:manage")) return null;
  const ids = new Set();
  if (session.campus_id) ids.add(session.campus_id);
  for (const row of db.prepare("SELECT campus_id FROM user_campus_scopes WHERE institution_id=? AND user_id=?").all(session.institution_id,session.id)) ids.add(row.campus_id);
  return [...ids];
};
const withTransaction = callback => {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = callback();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
};
const audit = (session, action, entityType, entityId, after) => {
  db.prepare("INSERT INTO audit_logs(id,institution_id,campus_id,actor_user_id,action,entity_type,entity_id,after_json) VALUES(?,?,?,?,?,?,?,?)")
    .run(randomUUID(),session.institution_id,session.campus_id,session.id,action,entityType,entityId,JSON.stringify(after));
};
const cleanText = (value, max=120) => typeof value === "string" ? value.trim().slice(0,max) : "";
const validDate = value => typeof value === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value+"T00:00:00Z").toISOString().slice(0,10) === value;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/health" && req.method === "GET") {
      const count = db.prepare("SELECT COUNT(*) AS n FROM _ums_migrations").get().n;
      return send(res, 200, { status:"ok", application:"university-management", migrations:count });
    }
    if (url.pathname === "/api/auth/login" && req.method === "POST") {
      const data = await readJson(req);
      const institutionCode = String(data.institutionCode || "").trim().toUpperCase();
      const email = String(data.email || "").trim().toLowerCase();
      const password = typeof data.password === "string" ? data.password : "";
      const key = hash(String(req.socket.remoteAddress || "unknown") + ":" + institutionCode + ":" + email);
      const attempt = db.prepare("SELECT failure_count,locked_until FROM login_rate_limits WHERE key_hash=?").get(key);
      const now = Date.now();
      const lockedUntil = attempt?.locked_until ? Date.parse(attempt.locked_until) : 0;
      if (lockedUntil > now) return send(res, 429, { error:"too_many_attempts" }, { "retry-after":String(Math.ceil((lockedUntil-now)/1000)) });
      if (attempt?.locked_until && lockedUntil <= now) db.prepare("DELETE FROM login_rate_limits WHERE key_hash=?").run(key);
      if (!institutionCode || !email || !password || password.length > 1024) return send(res, 400, { error:"invalid_credentials" });
      const user = db.prepare(`SELECT u.*,i.code AS institution_code,i.name AS institution_name
        FROM users u JOIN institutions i ON i.id=u.institution_id
        WHERE i.code=? AND lower(u.email)=? LIMIT 1`).get(institutionCode, email);
      let valid = false;
      if (user && user.status === "ACTIVE" && user.password_hash.startsWith("scrypt$")) {
        const [, salt, expectedHex] = user.password_hash.split("$");
        try {
          const expected = Buffer.from(expectedHex, "hex");
          const actual = scryptSync(password, salt, expected.length);
          valid = expected.length === actual.length && timingSafeEqual(expected, actual);
        } catch { valid = false; }
      }
      if (!valid) {
        const nextCount = (attempt?.failure_count || 0) + 1;
        const lockUntil = nextCount >= 5 ? new Date(now + 15 * 60 * 1000).toISOString() : null;
        db.prepare(`INSERT INTO login_rate_limits(key_hash,failure_count,locked_until,updated_at)
          VALUES(?,?,?,CURRENT_TIMESTAMP)
          ON CONFLICT(key_hash) DO UPDATE SET failure_count=excluded.failure_count,locked_until=excluded.locked_until,updated_at=CURRENT_TIMESTAMP`)
          .run(key, lockUntil ? 0 : nextCount, lockUntil);
        db.prepare("DELETE FROM login_rate_limits WHERE updated_at < datetime('now','-30 days')").run();
        return send(res, 401, { error:"invalid_credentials" });
      }
      db.prepare("DELETE FROM login_rate_limits WHERE key_hash=?").run(key);
      const token = randomBytes(32).toString("base64url");
      const csrf = randomBytes(32).toString("base64url");
      const sessionId = randomBytes(16).toString("hex");
      const expires = new Date(Date.now() + SESSION_HOURS * 3600 * 1000).toISOString();
      db.prepare("DELETE FROM auth_sessions WHERE expires_at<=?").run(new Date().toISOString());
      db.prepare("DELETE FROM auth_sessions WHERE institution_id=? AND user_id=?").run(user.institution_id,user.id);
      db.prepare("INSERT INTO auth_sessions(id,institution_id,user_id,token_hash,csrf_hash,expires_at,auth_version) VALUES(?,?,?,?,?,?,?)")
        .run(sessionId, user.institution_id, user.id, hash(token), hash(csrf), expires, user.auth_version);
      db.prepare("UPDATE users SET last_login_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(user.institution_id,user.id);
      return send(res, 200, {
        user:{ id:user.id,email:user.email,name:user.full_name,institution:{ code:user.institution_code,name:user.institution_name },campusId:user.campus_id },
        permissions:permissionsFor(user.institution_id,user.id),
        csrfToken:csrf,
        expiresAt:expires
      }, { "set-cookie":`ums_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS*3600}${req.socket.encrypted ? "; Secure" : ""}` });
    }
    if (url.pathname === "/api/auth/change-password" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!csrfValid(session,req)) return send(res,403,{error:"csrf_failed"});
      const data = await readJson(req);
      const currentPassword = typeof data.currentPassword==="string" ? data.currentPassword : "";
      const newPassword = typeof data.newPassword==="string" ? data.newPassword : "";
      if (!currentPassword || newPassword.length<14 || newPassword.length>256 || newPassword===currentPassword) return send(res,400,{error:"invalid_password"});
      const user = db.prepare("SELECT password_hash FROM users WHERE institution_id=? AND id=? AND status='ACTIVE'").get(session.institution_id,session.id);
      let valid = false;
      if (user?.password_hash?.startsWith("scrypt$")) {
        const [,salt,expectedHex] = user.password_hash.split("$");
        try {
          const expected = Buffer.from(expectedHex,"hex");
          const actual = scryptSync(currentPassword,salt,expected.length);
          valid = expected.length===actual.length && timingSafeEqual(expected,actual);
        } catch { valid = false; }
      }
      if (!valid) return send(res,401,{error:"invalid_current_password"});
      const salt = randomBytes(16).toString("hex");
      const passwordHash = "scrypt$"+salt+"$"+scryptSync(newPassword,salt,64).toString("hex");
      withTransaction(() => {
        db.prepare("UPDATE users SET password_hash=?,must_change_password=0,auth_version=auth_version+1 WHERE institution_id=? AND id=?")
          .run(passwordHash,session.institution_id,session.id);
        db.prepare("DELETE FROM auth_sessions WHERE institution_id=? AND user_id=?").run(session.institution_id,session.id);
        audit(session,"auth.password_changed","user",session.id,{passwordChanged:true,sessionsRevoked:true});
      });
      return send(res,200,{ok:true,passwordChanged:true,sessionsRevoked:true},
        {"set-cookie":"ums_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"});
    }
    if (url.pathname === "/api/auth/csrf" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      const csrfToken = randomBytes(32).toString("base64url");
      db.prepare("UPDATE auth_sessions SET csrf_hash=?,last_seen_at=CURRENT_TIMESTAMP WHERE id=?").run(hash(csrfToken),session.session_id);
      return send(res, 200, { csrfToken });
    }
    if (url.pathname === "/api/auth/me" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      return send(res, 200, {
        user:{ id:session.id,email:session.email,name:session.full_name,institution:{code:session.institution_code,name:session.institution_name},campusId:session.campus_id },
        permissions:permissionsFor(session.institution_id,session.id),
        expiresAt:session.expires_at
      });
    }
    if (url.pathname === "/api/auth/logout" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      if (!csrfValid(session, req)) return send(res, 403, { error:"csrf_failed" });
      db.prepare("DELETE FROM auth_sessions WHERE id=?").run(session.session_id);
      return send(res, 200, { ok:true }, { "set-cookie":"ums_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });
    }
    if (url.pathname.startsWith("/api/") && url.pathname !== "/api/auth/login" && req.method !== "GET") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      if (!csrfValid(session, req)) return send(res, 403, { error:"csrf_failed" });
    }
    if (url.pathname === "/api/academic/calendar" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:semesters:manage") && !hasPermission(session,"ums:academic-structure:manage") && !hasPermission(session,"ums:students:read")) return send(res,403,{error:"forbidden"});
      const years = db.prepare("SELECT id,code,name,starts_on,ends_on,status FROM academic_years WHERE institution_id=? ORDER BY starts_on DESC").all(session.institution_id);
      const semesters = db.prepare("SELECT id,academic_year_id,code,name,starts_on,ends_on,registration_opens_on,registration_closes_on,status FROM semesters WHERE institution_id=? ORDER BY starts_on DESC").all(session.institution_id);
      return send(res,200,{academicYears:years,semesters});
    }
    if (url.pathname === "/api/academic-years" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:semesters:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const code = cleanText(data.code,24).toUpperCase();
      const name = cleanText(data.name,120);
      const startsOn = cleanText(data.startsOn,10);
      const endsOn = cleanText(data.endsOn,10);
      if (!/^[A-Z0-9_-]{2,24}$/.test(code) || !name || !validDate(startsOn) || !validDate(endsOn) || endsOn<startsOn) return send(res,400,{error:"invalid_academic_year"});
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO academic_years(id,institution_id,code,name,starts_on,ends_on) VALUES(?,?,?,?,?,?)").run(id,session.institution_id,code,name,startsOn,endsOn);
        audit(session,"academic_year.created","academic_year",id,{code,name,startsOn,endsOn});
        return send(res,201,{item:{id,code,name,startsOn,endsOn,status:"PLANNED"}});
      } catch(error) { if(String(error.message).includes("UNIQUE")) return send(res,409,{error:"academic_year_code_exists"}); throw error; }
    }
    if (url.pathname === "/api/semesters" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:semesters:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const academicYearId = cleanText(data.academicYearId,64);
      const code = cleanText(data.code,24).toUpperCase();
      const name = cleanText(data.name,120);
      const startsOn = cleanText(data.startsOn,10);
      const endsOn = cleanText(data.endsOn,10);
      const registrationOpensOn = cleanText(data.registrationOpensOn,10) || null;
      const registrationClosesOn = cleanText(data.registrationClosesOn,10) || null;
      const status = cleanText(data.status,16).toUpperCase() || "PLANNED";
      const allowedStatuses = ["PLANNED","REGISTRATION","ACTIVE","GRADING","CLOSED"];
      const year = db.prepare("SELECT starts_on,ends_on FROM academic_years WHERE institution_id=? AND id=?").get(session.institution_id,academicYearId);
      if (!year || !/^[A-Z0-9_-]{2,24}$/.test(code) || !name || !validDate(startsOn) || !validDate(endsOn) || startsOn<year.starts_on || endsOn>year.ends_on || endsOn<startsOn || !allowedStatuses.includes(status) || (registrationOpensOn && !validDate(registrationOpensOn)) || (registrationClosesOn && !validDate(registrationClosesOn)) || (registrationOpensOn && registrationClosesOn && registrationClosesOn<registrationOpensOn)) return send(res,400,{error:"invalid_semester"});
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO semesters(id,institution_id,academic_year_id,code,name,starts_on,ends_on,registration_opens_on,registration_closes_on,status) VALUES(?,?,?,?,?,?,?,?,?,?)")
          .run(id,session.institution_id,academicYearId,code,name,startsOn,endsOn,registrationOpensOn,registrationClosesOn,status);
        audit(session,"semester.created","semester",id,{academicYearId,code,name,startsOn,endsOn,registrationOpensOn,registrationClosesOn,status});
        return send(res,201,{item:{id,academicYearId,code,name,startsOn,endsOn,registrationOpensOn,registrationClosesOn,status}});
      } catch(error) { if(String(error.message).includes("UNIQUE")) return send(res,409,{error:"semester_code_exists"}); throw error; }
    }
    if (url.pathname === "/api/courses" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:courses:manage") && !hasPermission(session,"ums:offerings:manage")) return send(res,403,{error:"forbidden"});
      const programId = cleanText(url.searchParams.get("programId"),64);
      const scope = campusIdsFor(session);
      const clauses = ["c.institution_id=?","c.is_active=1"];
      const args = [session.institution_id];
      if (programId) {
        const program = db.prepare("SELECT f.campus_id FROM programs p JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE p.institution_id=? AND p.id=?").get(session.institution_id,programId);
        if (!program) return send(res,400,{error:"invalid_program"});
        if (scope !== null && program.campus_id && !scope.includes(program.campus_id)) return send(res,403,{error:"campus_scope_denied"});
        clauses.push("(c.program_id=? OR c.program_id IS NULL)");
        args.push(programId);
      }
      if (scope !== null) {
        if (!scope.length) clauses.push("c.program_id IS NULL");
        else {
          clauses.push("(c.program_id IS NULL OR f.campus_id IS NULL OR f.campus_id IN ("+scope.map(()=>"?").join(",")+"))");
          args.push(...scope);
        }
      }
      const rows = db.prepare("SELECT c.id,c.program_id,c.code,c.name,c.credit_units,c.description FROM courses c LEFT JOIN programs p ON p.institution_id=c.institution_id AND p.id=c.program_id LEFT JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id LEFT JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE "+clauses.join(" AND ")+" ORDER BY c.code").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/courses" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:courses:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const programId = cleanText(data.programId,64) || null;
      const code = cleanText(data.code,24).toUpperCase();
      const name = cleanText(data.name,160);
      const credits = Number(data.creditUnits);
      if (!/^[A-Z0-9_-]{2,24}$/.test(code) || !name || !Number.isInteger(credits) || credits<1 || credits>12) return send(res,400,{error:"invalid_course"});
      if (programId) {
        const program = db.prepare("SELECT f.campus_id FROM programs p JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE p.institution_id=? AND p.id=?").get(session.institution_id,programId);
        if (!program) return send(res,400,{error:"invalid_program"});
        const scope = campusIdsFor(session);
        if (program.campus_id && scope !== null && !scope.includes(program.campus_id)) return send(res,403,{error:"campus_scope_denied"});
        if (!program.campus_id && scope !== null) return send(res,403,{error:"campus_scope_required"});
      }
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO courses(id,institution_id,program_id,code,name,credit_units,description) VALUES(?,?,?,?,?,?,?)")
          .run(id,session.institution_id,programId,code,name,credits,cleanText(data.description,1000)||null);
        audit(session,"course.created","course",id,{programId,code,name,credits});
        return send(res,201,{item:{id,programId,code,name,creditUnits:credits}});
      } catch(error) { if(String(error.message).includes("UNIQUE")) return send(res,409,{error:"course_code_exists"}); throw error; }
    }
    if (url.pathname === "/api/course-prerequisites" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:courses:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const courseId = cleanText(data.courseId,64);
      const prerequisiteCourseId = cleanText(data.prerequisiteCourseId,64);
      if (!courseId || !prerequisiteCourseId || courseId===prerequisiteCourseId) return send(res,400,{error:"invalid_prerequisite"});
      const courseRows = db.prepare("SELECT c.id,f.campus_id FROM courses c LEFT JOIN programs p ON p.institution_id=c.institution_id AND p.id=c.program_id LEFT JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id LEFT JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE c.institution_id=? AND c.id IN (?,?)").all(session.institution_id,courseId,prerequisiteCourseId);
      if (courseRows.length!==2) return send(res,400,{error:"invalid_course"});
      const scope = campusIdsFor(session);
      if (scope !== null && courseRows.some(row=>row.campus_id && !scope.includes(row.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (scope !== null && courseRows.some(row=>!row.campus_id)) return send(res,403,{error:"campus_scope_required"});
      const cycle = db.prepare("WITH RECURSIVE prerequisite_path(course_id) AS (SELECT prerequisite_course_id FROM course_prerequisites WHERE institution_id=? AND course_id=? UNION SELECT cp.prerequisite_course_id FROM course_prerequisites cp JOIN prerequisite_path pp ON cp.course_id=pp.course_id WHERE cp.institution_id=?) SELECT 1 AS found FROM prerequisite_path WHERE course_id=? LIMIT 1").get(session.institution_id,prerequisiteCourseId,session.institution_id,courseId);
      if (cycle) return send(res,409,{error:"prerequisite_cycle"});
      try {
        db.prepare("INSERT INTO course_prerequisites(institution_id,course_id,prerequisite_course_id) VALUES(?,?,?)").run(session.institution_id,courseId,prerequisiteCourseId);
        audit(session,"course.prerequisite_added","course",courseId,{prerequisiteCourseId});
        return send(res,201,{courseId,prerequisiteCourseId});
      } catch(error) { if(String(error.message).includes("UNIQUE")) return send(res,409,{error:"prerequisite_exists"}); throw error; }
    }
    if (url.pathname === "/api/course-registrations" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:registration:manage")) return send(res,403,{error:"forbidden"});
      const studentId = cleanText(url.searchParams.get("studentId"),64);
      if (!studentId) return send(res,400,{error:"student_required"});
      const student = db.prepare("SELECT campus_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const rows = db.prepare("SELECT e.id,e.status,e.registered_at,o.id AS offering_id,o.section_code,o.semester_id,c.code AS course_code,c.name AS course_name,c.credit_units FROM enrollments e JOIN course_offerings o ON o.institution_id=e.institution_id AND o.id=e.offering_id JOIN courses c ON c.institution_id=o.institution_id AND c.id=o.course_id WHERE e.institution_id=? AND e.student_id=? ORDER BY c.code").all(session.institution_id,studentId);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/course-registrations" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:registration:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const studentId = cleanText(data.studentId,64);
      const offeringId = cleanText(data.offeringId,64);
      if (!studentId || !offeringId) return send(res,400,{error:"invalid_registration"});
      const scope = campusIdsFor(session);
      const student = db.prepare("SELECT id,campus_id,program_id,status FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      if (student.status!=="ACTIVE") return send(res,409,{error:"student_not_active"});
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const offering = db.prepare("SELECT o.*,s.status AS semester_status,s.registration_opens_on,s.registration_closes_on,s.academic_year_id,c.program_id AS course_program_id,i.timezone FROM course_offerings o JOIN semesters s ON s.institution_id=o.institution_id AND s.id=o.semester_id JOIN courses c ON c.institution_id=o.institution_id AND c.id=o.course_id JOIN institutions i ON i.id=o.institution_id WHERE o.institution_id=? AND o.id=?").get(session.institution_id,offeringId);
      if (!offering) return send(res,404,{error:"offering_not_found"});
      if (offering.status!=="OPEN" || offering.campus_id!==student.campus_id) return send(res,409,{error:"offering_unavailable"});
      if (offering.course_program_id && offering.course_program_id!==student.program_id) return send(res,409,{error:"program_mismatch"});
      if (offering.semester_status!=="REGISTRATION" || !offering.registration_opens_on || !offering.registration_closes_on) return send(res,409,{error:"registration_window_closed"});
      const today = new Intl.DateTimeFormat("en-CA",{timeZone:offering.timezone || "Asia/Jakarta"}).format(new Date());
      if (today<offering.registration_opens_on || today>offering.registration_closes_on) return send(res,409,{error:"registration_window_closed"});
      const register = () => withTransaction(() => {
        const prerequisites = db.prepare("SELECT prerequisite_course_id FROM course_prerequisites WHERE institution_id=? AND course_id=?").all(session.institution_id,offering.course_id);
        for (const prerequisite of prerequisites) {
          const completed = db.prepare("SELECT 1 FROM enrollments e JOIN course_offerings o ON o.institution_id=e.institution_id AND o.id=e.offering_id WHERE e.institution_id=? AND e.student_id=? AND o.course_id=? AND e.status='COMPLETED' LIMIT 1").get(session.institution_id,studentId,prerequisite.prerequisite_course_id);
          if (!completed) throw new Error("prerequisite_not_completed");
        }
        const capacityUsed = db.prepare("SELECT COUNT(*) AS n FROM enrollments WHERE institution_id=? AND offering_id=? AND status='ENROLLED'").get(session.institution_id,offeringId).n;
        if (capacityUsed>=offering.capacity) throw new Error("offering_capacity_reached");
        const timetableConflict = db.prepare(`SELECT target.id FROM class_sessions target
          JOIN class_sessions other ON other.institution_id=target.institution_id AND other.starts_at<target.ends_at AND other.ends_at>target.starts_at
          JOIN course_offerings other_off ON other_off.institution_id=other.institution_id AND other_off.id=other.offering_id
          JOIN enrollments e ON e.institution_id=other_off.institution_id AND e.offering_id=other_off.id
          WHERE target.institution_id=? AND target.offering_id=? AND other_off.semester_id=? AND other.offering_id<>target.offering_id AND e.student_id=? AND e.status='ENROLLED' LIMIT 1`).get(session.institution_id,offeringId,offering.semester_id,studentId);
        if (timetableConflict) throw new Error("student_timetable_conflict");
        const existing = db.prepare("SELECT id,status FROM enrollments WHERE institution_id=? AND student_id=? AND offering_id=?").get(session.institution_id,studentId,offeringId);
        let enrollmentId;
        if (existing) {
          if (existing.status!=="DROPPED") throw new Error("already_registered");
          enrollmentId = existing.id;
          db.prepare("UPDATE enrollments SET status='ENROLLED',registered_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(session.institution_id,enrollmentId);
        } else {
          enrollmentId = randomUUID();
          db.prepare("INSERT INTO enrollments(id,institution_id,student_id,offering_id,status) VALUES(?,?,?,?,'ENROLLED')").run(enrollmentId,session.institution_id,studentId,offeringId);
        }
        audit(session,"course.registered","enrollment",enrollmentId,{studentId,offeringId});
        return enrollmentId;
      });
      try {
        const enrollmentId = register();
        return send(res,201,{id:enrollmentId,studentId,offeringId,status:"ENROLLED"});
      } catch(error) {
        if (["prerequisite_not_completed","offering_capacity_reached","student_timetable_conflict","already_registered"].includes(error.message)) return send(res,409,{error:error.message});
        throw error;
      }
    }
    const dropMatch = url.pathname.match(/^\/api\/course-registrations\/([^/]+)\/drop$/);
    if (dropMatch && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:registration:manage")) return send(res,403,{error:"forbidden"});
      const enrollmentId = decodeURIComponent(dropMatch[1]);
      const enrollment = db.prepare("SELECT e.id,e.status,e.student_id,o.campus_id FROM enrollments e JOIN course_offerings o ON o.institution_id=e.institution_id AND o.id=e.offering_id WHERE e.institution_id=? AND e.id=?").get(session.institution_id,enrollmentId);
      if (!enrollment) return send(res,404,{error:"registration_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!enrollment.campus_id || !scope.includes(enrollment.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (enrollment.status!=="ENROLLED") return send(res,409,{error:"registration_not_active"});
      const drop = () => withTransaction(() => {
        db.prepare("UPDATE enrollments SET status='DROPPED' WHERE institution_id=? AND id=? AND status='ENROLLED'").run(session.institution_id,enrollmentId);
        audit(session,"course.dropped","enrollment",enrollmentId,{studentId:enrollment.student_id});
      });
      drop();
      return send(res,200,{id:enrollmentId,status:"DROPPED"});
    }
    if (url.pathname === "/api/course-offerings" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:offerings:manage")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const semesterId = cleanText(url.searchParams.get("semesterId"),64);
      const clauses = ["o.institution_id=?"];
      const args = [session.institution_id];
      if (semesterId) { clauses.push("o.semester_id=?"); args.push(semesterId); }
      if (scope !== null) {
        if (!scope.length) clauses.push("o.campus_id IS NULL");
        else { clauses.push("o.campus_id IN ("+scope.map(()=>"?").join(",")+")"); args.push(...scope); }
      }
      const rows = db.prepare("SELECT o.id,o.campus_id,o.semester_id,o.course_id,o.section_code,o.lecturer_user_id,o.capacity,o.status,c.code AS course_code,c.name AS course_name FROM course_offerings o JOIN courses c ON c.institution_id=o.institution_id AND c.id=o.course_id WHERE "+clauses.join(" AND ")+" ORDER BY c.code,o.section_code").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/course-offerings" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:offerings:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const campusId = cleanText(data.campusId,64) || session.campus_id || null;
      const semesterId = cleanText(data.semesterId,64);
      const courseId = cleanText(data.courseId,64);
      const sectionCode = cleanText(data.sectionCode,24).toUpperCase();
      const lecturerUserId = cleanText(data.lecturerUserId,64) || null;
      const capacity = Number(data.capacity);
      const scope = campusIdsFor(session);
      if (!campusId || !semesterId || !courseId || !/^[A-Z0-9_-]{1,24}$/.test(sectionCode) || !Number.isInteger(capacity) || capacity<1 || capacity>1000) return send(res,400,{error:"invalid_course_offering"});
      if (scope !== null && !scope.includes(campusId)) return send(res,403,{error:"campus_scope_denied"});
      if (!db.prepare("SELECT 1 FROM campuses WHERE institution_id=? AND id=?").get(session.institution_id,campusId)) return send(res,400,{error:"invalid_campus"});
      if (!db.prepare("SELECT 1 FROM semesters WHERE institution_id=? AND id=?").get(session.institution_id,semesterId)) return send(res,400,{error:"invalid_semester"});
      const course = db.prepare("SELECT f.campus_id FROM courses c LEFT JOIN programs p ON p.institution_id=c.institution_id AND p.id=c.program_id LEFT JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id LEFT JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE c.institution_id=? AND c.id=?").get(session.institution_id,courseId);
      if (!course || (course.campus_id && course.campus_id!==campusId)) return send(res,400,{error:"invalid_course"});
      if (lecturerUserId) {
        const lecturer = db.prepare("SELECT campus_id FROM users WHERE institution_id=? AND id=? AND status='ACTIVE'").get(session.institution_id,lecturerUserId);
        if (!lecturer) return send(res,400,{error:"invalid_lecturer"});
        if (scope !== null && (!lecturer.campus_id || !scope.includes(lecturer.campus_id))) return send(res,403,{error:"lecturer_scope_denied"});
      }
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO course_offerings(id,institution_id,campus_id,semester_id,course_id,section_code,lecturer_user_id,capacity) VALUES(?,?,?,?,?,?,?,?)")
          .run(id,session.institution_id,campusId,semesterId,courseId,sectionCode,lecturerUserId,capacity);
        audit(session,"course_offering.created","course_offering",id,{campusId,semesterId,courseId,sectionCode,lecturerUserId,capacity});
        return send(res,201,{item:{id,campusId,semesterId,courseId,sectionCode,lecturerUserId,capacity,status:"OPEN"}});
      } catch(error) { if(String(error.message).includes("UNIQUE")) return send(res,409,{error:"course_offering_exists"}); throw error; }
    }
    const lecturerAssignmentMatch = url.pathname.match(/^\/api\/course-offerings\/([^/]+)\/lecturer$/);
    if (lecturerAssignmentMatch && req.method==="PATCH") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:offerings:manage")) return send(res,403,{error:"forbidden"});
      const offeringId = decodeURIComponent(lecturerAssignmentMatch[1]);
      const data = await readJson(req);
      const lecturerUserId = cleanText(data.lecturerUserId,64) || null;
      const offering = db.prepare("SELECT id,campus_id,lecturer_user_id FROM course_offerings WHERE institution_id=? AND id=?").get(session.institution_id,offeringId);
      if (!offering) return send(res,404,{error:"offering_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!offering.campus_id || !scope.includes(offering.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (lecturerUserId) {
        const lecturer = db.prepare("SELECT id,campus_id FROM users WHERE institution_id=? AND id=? AND status='ACTIVE'").get(session.institution_id,lecturerUserId);
        if (!lecturer) return send(res,400,{error:"invalid_lecturer"});
        const lecturerPermissions = new Set(permissionsFor(session.institution_id,lecturerUserId));
        if (!lecturerPermissions.has("ums:attendance:read") && !lecturerPermissions.has("ums:attendance:write") && !lecturerPermissions.has("ums:institution:manage")) return send(res,400,{error:"lecturer_attendance_permission_required"});
        if (!lecturerPermissions.has("ums:institution:manage")) {
          const lecturerCampuses = new Set([...(lecturer.campus_id ? [lecturer.campus_id] : []),...db.prepare("SELECT campus_id FROM user_campus_scopes WHERE institution_id=? AND user_id=?").all(session.institution_id,lecturerUserId).map(x=>x.campus_id)]);
          if (!lecturerCampuses.has(offering.campus_id)) return send(res,400,{error:"lecturer_campus_access_required"});
        }
        const conflict = db.prepare("SELECT 1 FROM class_sessions target JOIN class_sessions other ON other.institution_id=target.institution_id AND other.starts_at<target.ends_at AND other.ends_at>target.starts_at JOIN course_offerings other_off ON other_off.institution_id=other.institution_id AND other_off.id=other.offering_id WHERE target.institution_id=? AND target.offering_id=? AND other.offering_id<>target.offering_id AND other_off.lecturer_user_id=? LIMIT 1").get(session.institution_id,offeringId,lecturerUserId);
        if (conflict) return send(res,409,{error:"lecturer_timetable_conflict"});
      }
      withTransaction(() => {
        db.prepare("UPDATE course_offerings SET lecturer_user_id=? WHERE institution_id=? AND id=?").run(lecturerUserId,session.institution_id,offeringId);
        audit(session,"course_offering.lecturer_assigned","course_offering",offeringId,{before:offering.lecturer_user_id,after:lecturerUserId});
      });
      return send(res,200,{id:offeringId,lecturerUserId});
    }
    if (url.pathname === "/api/class-sessions" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:offerings:manage") && !hasPermission(session,"ums:attendance:read")) return send(res,403,{error:"forbidden"});
      const offeringId = cleanText(url.searchParams.get("offeringId"),64);
      if (!offeringId) return send(res,400,{error:"offering_required"});
      const offering = db.prepare("SELECT campus_id,lecturer_user_id FROM course_offerings WHERE institution_id=? AND id=?").get(session.institution_id,offeringId);
      if (!offering) return send(res,404,{error:"offering_not_found"});
      if (!hasPermission(session,"ums:offerings:manage") && offering.lecturer_user_id !== session.id) return send(res,403,{error:"offering_assignment_required"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!offering.campus_id || !scope.includes(offering.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const rows = db.prepare("SELECT id,session_number,starts_at,ends_at,room,topic,status FROM class_sessions WHERE institution_id=? AND offering_id=? ORDER BY starts_at").all(session.institution_id,offeringId);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/class-sessions" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:offerings:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const offeringId = cleanText(data.offeringId,64);
      const startsAtInput = cleanText(data.startsAt,40);
      const endsAtInput = cleanText(data.endsAt,40);
      const room = cleanText(data.room,80) || null;
      const topic = cleanText(data.topic,200) || null;
      const validDateTime = value => value.includes("T") && /(Z|[+-][0-9]{2}:[0-9]{2})$/.test(value) && validDate(value.slice(0,10)) && Number.isFinite(Date.parse(value));
      const startTime = Date.parse(startsAtInput);
      const endTime = Date.parse(endsAtInput);
      if (!offeringId || !validDateTime(startsAtInput) || !validDateTime(endsAtInput) || !Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime<=startTime) return send(res,400,{error:"invalid_class_session"});
      const startsAt = new Date(startTime).toISOString();
      const endsAt = new Date(endTime).toISOString();
      const offering = db.prepare("SELECT campus_id,lecturer_user_id FROM course_offerings WHERE institution_id=? AND id=?").get(session.institution_id,offeringId);
      if (!offering) return send(res,404,{error:"offering_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!offering.campus_id || !scope.includes(offering.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const conflict = db.prepare(`SELECT cs.id FROM class_sessions cs JOIN course_offerings o ON o.institution_id=cs.institution_id AND o.id=cs.offering_id
        WHERE cs.institution_id=? AND cs.starts_at<? AND cs.ends_at>? AND (
          (? IS NOT NULL AND o.lecturer_user_id=?) OR
          (? IS NOT NULL AND lower(cs.room)=lower(?) AND o.campus_id=?)
        ) LIMIT 1`).get(session.institution_id,endsAt,startsAt,offering.lecturer_user_id,offering.lecturer_user_id,room,room,offering.campus_id);
      if (conflict) return send(res,409,{error:"timetable_conflict"});
      const sessionNumber = db.prepare("SELECT COALESCE(MAX(session_number),0)+1 AS next FROM class_sessions WHERE institution_id=? AND offering_id=?").get(session.institution_id,offeringId).next;
      const id = randomUUID();
      db.prepare("INSERT INTO class_sessions(id,institution_id,offering_id,session_number,starts_at,ends_at,topic,room) VALUES(?,?,?,?,?,?,?,?)")
        .run(id,session.institution_id,offeringId,sessionNumber,startsAt,endsAt,topic,room);
      audit(session,"class_session.created","class_session",id,{offeringId,sessionNumber,startsAt,endsAt,room,topic});
      return send(res,201,{item:{id,offeringId,sessionNumber,startsAt,endsAt,room,topic,status:"SCHEDULED"}});
    }
    if (url.pathname === "/api/students" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:students:read") && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const clauses = ["s.institution_id=?"];
      const args = [session.institution_id];
      const status = cleanText(url.searchParams.get("status"),20).toUpperCase();
      if (status) { clauses.push("s.status=?"); args.push(status); }
      if (scope !== null) {
        if (!scope.length) clauses.push("1=0");
        else { clauses.push("s.campus_id IN ("+scope.map(()=>"?").join(",")+")"); args.push(...scope); }
      }
      const rows = db.prepare("SELECT s.id,s.campus_id,s.program_id,s.student_number,COALESCE(a.full_name,u.full_name,'') AS full_name,s.status,s.cohort_year,p.code AS program_code,p.name AS program_name FROM students s JOIN programs p ON p.institution_id=s.institution_id AND p.id=s.program_id LEFT JOIN applicants a ON a.institution_id=s.institution_id AND a.id=s.applicant_id LEFT JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id WHERE "+clauses.join(" AND ")+" ORDER BY s.student_number LIMIT 500").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/applicants" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:read") && !hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const status = cleanText(url.searchParams.get("status"),24).toUpperCase();
      const clauses = ["a.institution_id=?"];
      const args = [session.institution_id];
      if (status) { clauses.push("a.status=?"); args.push(status); }
      if (scope !== null) {
        if (!scope.length) clauses.push("1=0");
        else { clauses.push("a.campus_id IN ("+scope.map(()=>"?").join(",")+")"); args.push(...scope); }
      }
      const rows = db.prepare("SELECT a.id,a.application_number,a.full_name,a.email,a.phone,a.status,a.submitted_at,a.decision_at,a.decision_note,a.campus_id,a.program_id,p.code AS program_code,p.name AS program_name FROM applicants a JOIN programs p ON p.institution_id=a.institution_id AND p.id=a.program_id WHERE "+clauses.join(" AND ")+" ORDER BY a.created_at DESC LIMIT 250").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/applicants" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const fullName = cleanText(data.fullName,160);
      const email = cleanText(data.email,190).toLowerCase();
      const phone = cleanText(data.phone,40) || null;
      const programId = cleanText(data.programId,64);
      const intakeSemesterId = cleanText(data.intakeSemesterId,64) || null;
      const campusId = cleanText(data.campusId,64) || session.campus_id || null;
      const scope = campusIdsFor(session);
      if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !programId || !campusId) return send(res,400,{error:"invalid_applicant"});
      if (scope !== null && !scope.includes(campusId)) return send(res,403,{error:"campus_scope_denied"});
      if (!db.prepare("SELECT 1 FROM campuses WHERE institution_id=? AND id=?").get(session.institution_id,campusId)) return send(res,400,{error:"invalid_campus"});
      const program = db.prepare("SELECT p.id,f.campus_id AS program_campus_id FROM programs p JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE p.institution_id=? AND p.id=?").get(session.institution_id,programId);
      if (!program || (program.program_campus_id && program.program_campus_id !== campusId)) return send(res,400,{error:"invalid_program"});
      if (intakeSemesterId && !db.prepare("SELECT 1 FROM semesters WHERE institution_id=? AND id=?").get(session.institution_id,intakeSemesterId)) return send(res,400,{error:"invalid_semester"});
      const id = randomUUID();
      const applicationNumber = "ADM-"+new Date().getFullYear()+"-"+randomBytes(4).toString("hex").toUpperCase();
      db.prepare("INSERT INTO applicants(id,institution_id,campus_id,application_number,full_name,email,phone,program_id,intake_semester_id,status,submitted_at) VALUES(?,?,?,?,?,?,?,?,?,'SUBMITTED',CURRENT_TIMESTAMP)")
        .run(id,session.institution_id,campusId,applicationNumber,fullName,email,phone,programId,intakeSemesterId);
      audit(session,"applicant.submitted","applicant",id,{applicationNumber,campusId,programId,status:"SUBMITTED"});
      return send(res,201,{item:{id,applicationNumber,fullName,email,phone,campusId,programId,intakeSemesterId,status:"SUBMITTED"}});
    }
    const applicantDocumentsMatch = url.pathname.match(/^\/api\/applicants\/([^/]+)\/documents$/);
    if (applicantDocumentsMatch && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:read") && !hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const applicantId = decodeURIComponent(applicantDocumentsMatch[1]);
      const applicant = db.prepare("SELECT campus_id FROM applicants WHERE institution_id=? AND id=?").get(session.institution_id,applicantId);
      if (!applicant) return send(res,404,{error:"applicant_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!applicant.campus_id || !scope.includes(applicant.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const items = db.prepare("SELECT id,applicant_id,document_type,original_name,mime_type,size_bytes,sha256,review_status,reviewed_at,created_at FROM applicant_documents WHERE institution_id=? AND applicant_id=? ORDER BY created_at,id").all(session.institution_id,applicantId);
      return send(res,200,{items});
    }
    if (applicantDocumentsMatch && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const applicantId = decodeURIComponent(applicantDocumentsMatch[1]);
      const applicant = db.prepare("SELECT campus_id FROM applicants WHERE institution_id=? AND id=?").get(session.institution_id,applicantId);
      if (!applicant) return send(res,404,{error:"applicant_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!applicant.campus_id || !scope.includes(applicant.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const data = await readJson(req);
      const documentType = cleanText(data.documentType,24).toUpperCase();
      const originalName = cleanText(data.fileName,180).replace(/[\\/]/g,"_").replace(/[\u0000-\u001f\u007f]/g,"");
      const mimeType = cleanText(data.mimeType,80).toLowerCase();
      const base64 = typeof data.contentBase64==="string" ? data.contentBase64 : "";
      const extensions = {"application/pdf":".pdf","image/jpeg":".jpg","image/png":".png"};
      if (!["IDENTITY","DIPLOMA","TRANSCRIPT","PHOTO","OTHER"].includes(documentType) || !originalName || !extensions[mimeType] || !base64 || base64.length>Math.ceil(10*1024*1024*4/3)+8 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) return send(res,400,{error:"invalid_document"});
      const bytes = Buffer.from(base64,"base64");
      if (!bytes.length || bytes.length>10*1024*1024 || bytes.toString("base64")!==base64) return send(res,400,{error:"invalid_document_size_or_encoding"});
      const signatures = {"application/pdf":Buffer.from("%PDF-"),"image/jpeg":Buffer.from([0xff,0xd8,0xff]),"image/png":Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])};
      if (!bytes.subarray(0,signatures[mimeType].length).equals(signatures[mimeType])) return send(res,400,{error:"document_content_mismatch"});
      const id = randomUUID();
      const storageKey = randomUUID()+extensions[mimeType];
      const privateDir = resolve(DATA_DIR,"private-documents");
      await mkdir(privateDir,{recursive:true,mode:0o700});
      const filePath = resolve(privateDir,storageKey);
      await writeFile(filePath,bytes,{flag:"wx",mode:0o600});
      try {
        db.prepare("INSERT INTO applicant_documents(id,institution_id,applicant_id,document_type,storage_key,original_name,mime_type,size_bytes,sha256,uploaded_by) VALUES(?,?,?,?,?,?,?,?,?,?)")
          .run(id,session.institution_id,applicantId,documentType,storageKey,originalName,mimeType,bytes.length,hash(bytes),session.id);
        audit(session,"applicant.document_uploaded","applicant_document",id,{applicantId,documentType,mimeType,sizeBytes:bytes.length,sha256:hash(bytes)});
      } catch(error) {
        await unlink(filePath).catch(()=>{});
        throw error;
      }
      return send(res,201,{item:{id,applicantId,documentType,originalName,mimeType,sizeBytes:bytes.length,reviewStatus:"PENDING"}});
    }
    const applicantDocumentDownload = url.pathname.match(/^\/api\/applicant-documents\/([^/]+)\/download$/);
    if (applicantDocumentDownload && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:read") && !hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const documentId = decodeURIComponent(applicantDocumentDownload[1]);
      const document = db.prepare("SELECT d.storage_key,d.original_name,d.mime_type,a.campus_id FROM applicant_documents d JOIN applicants a ON a.institution_id=d.institution_id AND a.id=d.applicant_id WHERE d.institution_id=? AND d.id=?").get(session.institution_id,documentId);
      if (!document) return send(res,404,{error:"document_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!document.campus_id || !scope.includes(document.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (!/^[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(document.storage_key)) return send(res,404,{error:"document_not_found"});
      const bytes = await readFile(resolve(DATA_DIR,"private-documents",document.storage_key));
      res.writeHead(200,{"content-type":document.mime_type,"content-length":bytes.length,"content-disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(document.original_name),"cache-control":"private, no-store","x-content-type-options":"nosniff","x-frame-options":"DENY"});
      return res.end(bytes);
    }
    const applicantDocumentReview = url.pathname.match(/^\/api\/applicant-documents\/([^/]+)\/review$/);
    if (applicantDocumentReview && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const documentId = decodeURIComponent(applicantDocumentReview[1]);
      const data = await readJson(req);
      const status = cleanText(data.status,16).toUpperCase();
      const note = cleanText(data.note,1000);
      if (!["ACCEPTED","REJECTED"].includes(status) || (status==="REJECTED" && !note)) return send(res,400,{error:"invalid_document_review"});
      const document = db.prepare("SELECT d.id,d.review_status,d.applicant_id,a.campus_id FROM applicant_documents d JOIN applicants a ON a.institution_id=d.institution_id AND a.id=d.applicant_id WHERE d.institution_id=? AND d.id=?").get(session.institution_id,documentId);
      if (!document) return send(res,404,{error:"document_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!document.campus_id || !scope.includes(document.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (document.review_status!=="PENDING") return send(res,409,{error:"document_already_reviewed"});
      withTransaction(() => {
        db.prepare("UPDATE applicant_documents SET review_status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=? AND review_status='PENDING'").run(status,session.id,session.institution_id,documentId);
        audit(session,"applicant.document_reviewed","applicant_document",documentId,{applicantId:document.applicant_id,status,note});
      });
      return send(res,200,{id:documentId,status});
    }
    const decisionMatch = url.pathname.match(/^\/api\/applicants\/([^/]+)\/decision$/);
    if (decisionMatch && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const applicantId = decodeURIComponent(decisionMatch[1]);
      const data = await readJson(req);
      const decision = cleanText(data.decision,16).toUpperCase();
      const note = cleanText(data.note,1000);
      if (!["ACCEPTED","REJECTED"].includes(decision) || (decision==="REJECTED" && !note)) return send(res,400,{error:"invalid_decision"});
      const applicant = db.prepare("SELECT id,campus_id,status FROM applicants WHERE institution_id=? AND id=?").get(session.institution_id,applicantId);
      if (!applicant) return send(res,404,{error:"applicant_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!applicant.campus_id || !scope.includes(applicant.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (!["SUBMITTED","UNDER_REVIEW"].includes(applicant.status)) return send(res,409,{error:"invalid_admission_state"});
      const decide = () => withTransaction(() => {
        const result = db.prepare("UPDATE applicants SET status=?,decision_at=CURRENT_TIMESTAMP,decision_by=?,decision_note=? WHERE institution_id=? AND id=? AND status IN ('SUBMITTED','UNDER_REVIEW')")
          .run(decision,session.id,note || null,session.institution_id,applicantId);
        if (result.changes !== 1) throw new Error("admission_state_conflict");
        audit(session,"applicant.decision","applicant",applicantId,{decision,note});
      });
      try { decide(); }
      catch (error) { if (error.message === "admission_state_conflict") return send(res,409,{error:"invalid_admission_state"}); throw error; }
      return send(res,200,{id:applicantId,status:decision});
    }
    const enrollMatch = url.pathname.match(/^\/api\/applicants\/([^/]+)\/enroll$/);
    if (enrollMatch && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:admissions:write")) return send(res,403,{error:"forbidden"});
      const applicantId = decodeURIComponent(enrollMatch[1]);
      const applicant = db.prepare("SELECT * FROM applicants WHERE institution_id=? AND id=?").get(session.institution_id,applicantId);
      if (!applicant) return send(res,404,{error:"applicant_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!applicant.campus_id || !scope.includes(applicant.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (applicant.status !== "ACCEPTED") return send(res,409,{error:"applicant_not_accepted"});
      const studentId = randomUUID();
      const year = new Date().getFullYear();
      const studentNumber = "STU-"+year+"-"+randomBytes(5).toString("hex").toUpperCase();
      const admittedOn = new Date().toISOString().slice(0,10);
      const tx = () => withTransaction(() => {
        db.prepare("INSERT INTO students(id,institution_id,campus_id,program_id,student_number,applicant_id,cohort_year,status,admitted_on) VALUES(?,?,?,?,?,?,?,'ACTIVE',?)")
          .run(studentId,session.institution_id,applicant.campus_id,applicant.program_id,studentNumber,applicantId,year,admittedOn);
        db.prepare("UPDATE applicants SET status='ENROLLED' WHERE institution_id=? AND id=?").run(session.institution_id,applicantId);
        audit(session,"applicant.enrolled","student",studentId,{applicantId,studentNumber});
      });
      try { tx(); }
      catch (error) { if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"applicant_already_enrolled"}); throw error; }
      return send(res,201,{student:{id:studentId,studentNumber,fullName:applicant.full_name,programId:applicant.program_id,status:"ACTIVE"}});
    }
    if (url.pathname === "/api/campuses" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res, 401, { error:"unauthenticated" });
      if (!hasPermission(session,"ums:institution:manage") && !hasPermission(session,"ums:academic-structure:manage") && !hasPermission(session,"ums:students:read")) return send(res, 403, { error:"forbidden" });
      const scope = campusIdsFor(session);
      const rows = scope === null
        ? db.prepare("SELECT id,code,name,address,is_active FROM campuses WHERE institution_id=? ORDER BY code").all(session.institution_id)
        : scope.length
          ? db.prepare("SELECT id,code,name,address,is_active FROM campuses WHERE institution_id=? AND id IN ("+scope.map(()=>"?").join(",")+") ORDER BY code").all(session.institution_id,...scope)
          : [];
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/campuses" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:institution:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const code = cleanText(data.code,24).toUpperCase();
      const name = cleanText(data.name,160);
      const address = cleanText(data.address,500) || null;
      if (!/^[A-Z0-9_-]{2,24}$/.test(code) || !name) return send(res,400,{error:"invalid_campus"});
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO campuses(id,institution_id,code,name,address) VALUES(?,?,?,?,?)").run(id,session.institution_id,code,name,address);
        audit(session,"campus.created","campus",id,{code,name,address});
        return send(res,201,{item:{id,code,name,address,is_active:1}});
      } catch (error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"campus_code_exists"});
        throw error;
      }
    }
    if (url.pathname === "/api/academic/structure" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:academic-structure:manage") && !hasPermission(session,"ums:students:read")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const faculties = scope === null
        ? db.prepare("SELECT id,campus_id,code,name,is_active FROM faculties WHERE institution_id=? ORDER BY code").all(session.institution_id)
        : scope.length
          ? db.prepare("SELECT id,campus_id,code,name,is_active FROM faculties WHERE institution_id=? AND (campus_id IS NULL OR campus_id IN ("+scope.map(()=>"?").join(",")+")) ORDER BY code").all(session.institution_id,...scope)
          : [];
      const departments = scope === null
        ? db.prepare("SELECT d.id,d.faculty_id,d.code,d.name FROM departments d WHERE d.institution_id=? ORDER BY d.code").all(session.institution_id)
        : scope.length
          ? db.prepare("SELECT d.id,d.faculty_id,d.code,d.name FROM departments d JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE d.institution_id=? AND (f.campus_id IS NULL OR f.campus_id IN ("+scope.map(()=>"?").join(",")+")) ORDER BY d.code").all(session.institution_id,...scope)
          : db.prepare("SELECT d.id,d.faculty_id,d.code,d.name FROM departments d JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE d.institution_id=? AND f.campus_id IS NULL ORDER BY d.code").all(session.institution_id);
      const programs = scope === null
        ? db.prepare("SELECT p.id,p.department_id,p.code,p.name,p.degree_level,p.default_credits FROM programs p WHERE p.institution_id=? ORDER BY p.code").all(session.institution_id)
        : scope.length
          ? db.prepare("SELECT p.id,p.department_id,p.code,p.name,p.degree_level,p.default_credits FROM programs p JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE p.institution_id=? AND (f.campus_id IS NULL OR f.campus_id IN ("+scope.map(()=>"?").join(",")+")) ORDER BY p.code").all(session.institution_id,...scope)
          : db.prepare("SELECT p.id,p.department_id,p.code,p.name,p.degree_level,p.default_credits FROM programs p JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE p.institution_id=? AND f.campus_id IS NULL ORDER BY p.code").all(session.institution_id);
      return send(res,200,{faculties,departments,programs});
    }
    if (url.pathname === "/api/faculties" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:academic-structure:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const code = cleanText(data.code,24).toUpperCase();
      const name = cleanText(data.name,160);
      const campusId = cleanText(data.campusId,64) || null;
      if (!/^[A-Z0-9_-]{2,24}$/.test(code) || !name) return send(res,400,{error:"invalid_faculty"});
      const campusScope = campusIdsFor(session);
      if (campusId && campusScope !== null && !campusScope.includes(campusId)) return send(res,403,{error:"campus_scope_denied"});
      if (campusId && !db.prepare("SELECT 1 FROM campuses WHERE institution_id=? AND id=?").get(session.institution_id,campusId)) return send(res,400,{error:"invalid_campus"});
      if (!campusId && campusIdsFor(session) !== null) return send(res,403,{error:"campus_scope_required"});
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO faculties(id,institution_id,campus_id,code,name) VALUES(?,?,?,?,?)").run(id,session.institution_id,campusId,code,name);
        audit(session,"faculty.created","faculty",id,{campusId,code,name});
        return send(res,201,{item:{id,campusId,code,name,is_active:1}});
      } catch (error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"faculty_code_exists"});
        throw error;
      }
    }
    if (url.pathname === "/api/departments" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:academic-structure:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const facultyId = cleanText(data.facultyId,64);
      const code = cleanText(data.code,24).toUpperCase();
      const name = cleanText(data.name,160);
      const faculty = db.prepare("SELECT id,campus_id FROM faculties WHERE institution_id=? AND id=?").get(session.institution_id,facultyId);
      if (!faculty || !/^[A-Z0-9_-]{2,24}$/.test(code) || !name) return send(res,400,{error:"invalid_department"});
      const campusScope = campusIdsFor(session);
      if (faculty.campus_id && campusScope !== null && !campusScope.includes(faculty.campus_id)) return send(res,403,{error:"campus_scope_denied"});
      if (!faculty.campus_id && campusScope !== null) return send(res,403,{error:"campus_scope_required"});
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO departments(id,institution_id,faculty_id,code,name) VALUES(?,?,?,?,?)").run(id,session.institution_id,facultyId,code,name);
        audit(session,"department.created","department",id,{facultyId,code,name});
        return send(res,201,{item:{id,facultyId,code,name}});
      } catch (error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"department_code_exists"});
        throw error;
      }
    }
    if (url.pathname === "/api/programs" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:academic-structure:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const departmentId = cleanText(data.departmentId,64);
      const code = cleanText(data.code,24).toUpperCase();
      const name = cleanText(data.name,160);
      const degreeLevel = cleanText(data.degreeLevel,24).toUpperCase();
      const credits = Number(data.defaultCredits || 144);
      const validDegrees = ["DIPLOMA","BACHELOR","MASTER","DOCTORAL","PROFESSIONAL"];
      const department = db.prepare("SELECT d.id,f.campus_id FROM departments d JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE d.institution_id=? AND d.id=?").get(session.institution_id,departmentId);
      if (!department || !/^[A-Z0-9_-]{2,24}$/.test(code) || !name || !validDegrees.includes(degreeLevel) || !Number.isInteger(credits) || credits<1 || credits>300) return send(res,400,{error:"invalid_program"});
      const campusScope = campusIdsFor(session);
      if (department.campus_id && campusScope !== null && !campusScope.includes(department.campus_id)) return send(res,403,{error:"campus_scope_denied"});
      if (!department.campus_id && campusScope !== null) return send(res,403,{error:"campus_scope_required"});
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO programs(id,institution_id,department_id,code,name,degree_level,default_credits) VALUES(?,?,?,?,?,?,?)").run(id,session.institution_id,departmentId,code,name,degreeLevel,credits);
        audit(session,"program.created","program",id,{departmentId,code,name,degreeLevel,credits});
        return send(res,201,{item:{id,departmentId,code,name,degreeLevel,defaultCredits:credits}});
      } catch (error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"program_code_exists"});
        throw error;
      }
    }
    if (url.pathname === "/api/roles" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:users:manage")) return send(res,403,{error:"forbidden"});
      const roles = db.prepare("SELECT id,code,name FROM roles WHERE institution_id=? ORDER BY code").all(session.institution_id);
      const items = roles.map(role=>({...role,permissions:db.prepare("SELECT permission_code FROM role_permissions WHERE institution_id=? AND role_id=? ORDER BY permission_code").all(session.institution_id,role.id).map(x=>x.permission_code)}));
      return send(res,200,{items,availablePermissions:db.prepare("SELECT code,description FROM permissions ORDER BY code").all()});
    }
    if (url.pathname === "/api/roles" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:users:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const code = cleanText(data.code,32).toUpperCase();
      const name = cleanText(data.name,120);
      const requested = Array.isArray(data.permissions) ? [...new Set(data.permissions.map(x=>cleanText(x,64)))] : [];
      if (!/^[A-Z0-9_-]{2,32}$/.test(code) || !name || !requested.length || requested.length>100 || requested.some(x=>!x)) return send(res,400,{error:"invalid_role"});
      const known = db.prepare("SELECT code FROM permissions WHERE code IN ("+requested.map(()=>"?").join(",")+")").all(...requested).map(x=>x.code);
      if (known.length!==requested.length) return send(res,400,{error:"unknown_permission"});
      const ownPermissions = new Set(permissionsFor(session.institution_id,session.id));
      if (!ownPermissions.has("ums:institution:manage") && requested.some(x=>!ownPermissions.has(x))) return send(res,403,{error:"permission_escalation_denied"});
      const id = randomUUID();
      try {
        withTransaction(() => {
          db.prepare("INSERT INTO roles(id,institution_id,code,name) VALUES(?,?,?,?)").run(id,session.institution_id,code,name);
          for (const permission of requested) db.prepare("INSERT INTO role_permissions(institution_id,role_id,permission_code) VALUES(?,?,?)").run(session.institution_id,id,permission);
          audit(session,"role.created","role",id,{code,name,permissions:requested});
        });
      } catch(error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"role_code_exists"});
        throw error;
      }
      return send(res,201,{item:{id,code,name,permissions:requested}});
    }
    const rolePermissionsMatch = url.pathname.match(/^\/api\/roles\/([^/]+)\/permissions$/);
    if (rolePermissionsMatch && req.method === "PUT") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:users:manage")) return send(res,403,{error:"forbidden"});
      const roleId = decodeURIComponent(rolePermissionsMatch[1]);
      const data = await readJson(req);
      const requested = Array.isArray(data.permissions) ? [...new Set(data.permissions.map(x=>cleanText(x,64)))] : [];
      if (!requested.length || requested.length>100 || requested.some(x=>!x)) return send(res,400,{error:"invalid_permissions"});
      const role = db.prepare("SELECT id,code FROM roles WHERE institution_id=? AND id=?").get(session.institution_id,roleId);
      if (!role) return send(res,404,{error:"role_not_found"});
      if (role.code==="UNIVERSITY_ADMIN") return send(res,409,{error:"protected_role"});
      const known = db.prepare("SELECT code FROM permissions WHERE code IN ("+requested.map(()=>"?").join(",")+")").all(...requested).map(x=>x.code);
      if (known.length!==requested.length) return send(res,400,{error:"unknown_permission"});
      const ownPermissions = new Set(permissionsFor(session.institution_id,session.id));
      if (!ownPermissions.has("ums:institution:manage") && requested.some(x=>!ownPermissions.has(x))) return send(res,403,{error:"permission_escalation_denied"});
      withTransaction(() => {
        db.prepare("DELETE FROM role_permissions WHERE institution_id=? AND role_id=?").run(session.institution_id,roleId);
        for (const permission of requested) db.prepare("INSERT INTO role_permissions(institution_id,role_id,permission_code) VALUES(?,?,?)").run(session.institution_id,roleId,permission);
        audit(session,"role.permissions_updated","role",roleId,{permissions:requested});
      });
      return send(res,200,{id:roleId,permissions:requested});
    }
    if (url.pathname === "/api/users" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:users:manage")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const clauses = ["u.institution_id=?"];
      const args = [session.institution_id];
      if (scope !== null) {
        if (!scope.length) clauses.push("1=0");
        else {
          const placeholders = scope.map(()=>"?").join(",");
          clauses.push("(u.campus_id IN ("+placeholders+") OR EXISTS (SELECT 1 FROM user_campus_scopes cs WHERE cs.institution_id=u.institution_id AND cs.user_id=u.id AND cs.campus_id IN ("+placeholders+")))");
          args.push(...scope,...scope);
        }
      }
      const rows = db.prepare("SELECT u.id,u.email,u.full_name,u.campus_id,u.status,u.must_change_password,u.created_at FROM users u WHERE "+clauses.join(" AND ")+" ORDER BY u.full_name LIMIT 500").all(...args);
      const items = rows.map(user=>({...user,roles:db.prepare("SELECT r.id,r.code,r.name FROM user_roles ur JOIN roles r ON r.institution_id=ur.institution_id AND r.id=ur.role_id WHERE ur.institution_id=? AND ur.user_id=? ORDER BY r.code").all(session.institution_id,user.id),campusIds:db.prepare("SELECT campus_id FROM user_campus_scopes WHERE institution_id=? AND user_id=? ORDER BY campus_id").all(session.institution_id,user.id).map(x=>x.campus_id)}));
      return send(res,200,{items});
    }
    if (url.pathname === "/api/users" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:users:manage")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const email = cleanText(data.email,180).toLowerCase();
      const fullName = cleanText(data.fullName,160);
      const password = typeof data.password==="string" ? data.password : "";
      const roleIds = Array.isArray(data.roleIds) ? [...new Set(data.roleIds.map(x=>cleanText(x,64)))] : [];
      const campusIds = Array.isArray(data.campusIds) ? [...new Set(data.campusIds.map(x=>cleanText(x,64)))] : [];
      const campusId = cleanText(data.campusId,64) || campusIds[0] || null;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fullName || password.length<14 || password.length>256 || !roleIds.length || roleIds.length>20 || roleIds.some(x=>!x) || campusIds.length>100 || campusIds.some(x=>!x)) return send(res,400,{error:"invalid_user"});
      const requestedCampuses = [...new Set([...campusIds,...(campusId ? [campusId] : [])])];
      const scope = campusIdsFor(session);
      if (scope !== null && (!requestedCampuses.length || requestedCampuses.some(id=>!scope.includes(id)))) return send(res,403,{error:"campus_scope_denied"});
      if (requestedCampuses.length) {
        const validCampuses = db.prepare("SELECT id FROM campuses WHERE institution_id=? AND id IN ("+requestedCampuses.map(()=>"?").join(",")+")").all(session.institution_id,...requestedCampuses).length;
        if (validCampuses!==requestedCampuses.length) return send(res,400,{error:"invalid_campus"});
      }
      const roleRows = db.prepare("SELECT id FROM roles WHERE institution_id=? AND id IN ("+roleIds.map(()=>"?").join(",")+")").all(session.institution_id,...roleIds);
      if (roleRows.length!==roleIds.length) return send(res,400,{error:"invalid_role"});
      const ownPermissions = new Set(permissionsFor(session.institution_id,session.id));
      if (!ownPermissions.has("ums:institution:manage")) {
        const assignedPermissions = db.prepare("SELECT DISTINCT rp.permission_code FROM role_permissions rp WHERE rp.institution_id=? AND rp.role_id IN ("+roleIds.map(()=>"?").join(",")+")").all(session.institution_id,...roleIds).map(x=>x.permission_code);
        if (assignedPermissions.some(x=>!ownPermissions.has(x))) return send(res,403,{error:"permission_escalation_denied"});
      }
      const salt = randomBytes(16).toString("hex");
      const passwordHash = "scrypt$"+salt+"$"+scryptSync(password,salt,64).toString("hex");
      const id = randomUUID();
      try {
        withTransaction(() => {
          db.prepare("INSERT INTO users(id,institution_id,campus_id,email,full_name,password_hash,status) VALUES(?,?,?,?,?,?,'ACTIVE')").run(id,session.institution_id,campusId,email,fullName,passwordHash);
          for (const roleId of roleIds) db.prepare("INSERT INTO user_roles(institution_id,user_id,role_id) VALUES(?,?,?)").run(session.institution_id,id,roleId);
          for (const campus of requestedCampuses) db.prepare("INSERT INTO user_campus_scopes(institution_id,user_id,campus_id) VALUES(?,?,?)").run(session.institution_id,id,campus);
          audit(session,"user.created","user",id,{email,fullName,roleIds,campusIds:requestedCampuses});
        });
      } catch(error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"user_email_exists"});
        throw error;
      }
      return send(res,201,{item:{id,email,fullName,campusId,status:"ACTIVE",roleIds,campusIds:requestedCampuses}});
    }
    const userSessionsMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/sessions$/);
    if (userSessionsMatch && (req.method==="GET" || req.method==="DELETE")) {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:users:manage")) return send(res,403,{error:"forbidden"});
      const userId = decodeURIComponent(userSessionsMatch[1]);
      const target = db.prepare("SELECT id,campus_id FROM users WHERE institution_id=? AND id=?").get(session.institution_id,userId);
      if (!target) return send(res,404,{error:"user_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null) {
        const targetCampuses = db.prepare("SELECT campus_id FROM user_campus_scopes WHERE institution_id=? AND user_id=? UNION SELECT campus_id FROM users WHERE institution_id=? AND id=? AND campus_id IS NOT NULL").all(session.institution_id,userId,session.institution_id,userId).map(x=>x.campus_id);
        if (!targetCampuses.length || targetCampuses.some(id=>!scope.includes(id))) return send(res,403,{error:"campus_scope_denied"});
      }
      if (req.method==="GET") {
        const items = db.prepare("SELECT id,created_at,last_seen_at,expires_at FROM auth_sessions WHERE institution_id=? AND user_id=? AND expires_at>? ORDER BY created_at DESC")
          .all(session.institution_id,userId,new Date().toISOString());
        return send(res,200,{items});
      }
      if (userId===session.id) return send(res,409,{error:"cannot_revoke_current_session"});
      let revoked = 0;
      withTransaction(() => {
        revoked = db.prepare("SELECT COUNT(*) AS total FROM auth_sessions WHERE institution_id=? AND user_id=?").get(session.institution_id,userId).total;
        db.prepare("DELETE FROM auth_sessions WHERE institution_id=? AND user_id=?").run(session.institution_id,userId);
        db.prepare("UPDATE users SET auth_version=auth_version+1 WHERE institution_id=? AND id=?").run(session.institution_id,userId);
        audit(session,"user.sessions_revoked","user",userId,{revokedSessions:revoked});
      });
      return send(res,200,{userId,revokedSessions:revoked});
    }
    const userStatusMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/status$/);
    if (userStatusMatch && req.method === "PATCH") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:users:manage")) return send(res,403,{error:"forbidden"});
      const userId = decodeURIComponent(userStatusMatch[1]);
      const data = await readJson(req);
      const status = cleanText(data.status,16).toUpperCase();
      if (!["ACTIVE","DISABLED","LOCKED"].includes(status)) return send(res,400,{error:"invalid_user_status"});
      if (userId===session.id && status!=="ACTIVE") return send(res,409,{error:"cannot_disable_current_user"});
      const target = db.prepare("SELECT id,status,campus_id FROM users WHERE institution_id=? AND id=?").get(session.institution_id,userId);
      if (!target) return send(res,404,{error:"user_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null) {
        const targetCampuses = db.prepare("SELECT campus_id FROM user_campus_scopes WHERE institution_id=? AND user_id=? UNION SELECT campus_id FROM users WHERE institution_id=? AND id=? AND campus_id IS NOT NULL").all(session.institution_id,userId,session.institution_id,userId).map(x=>x.campus_id);
        if (!targetCampuses.length || targetCampuses.some(id=>!scope.includes(id))) return send(res,403,{error:"campus_scope_denied"});
      }
      withTransaction(() => {
        db.prepare("UPDATE users SET status=?,auth_version=auth_version+1 WHERE institution_id=? AND id=?").run(status,session.institution_id,userId);
        db.prepare("DELETE FROM auth_sessions WHERE institution_id=? AND user_id=?").run(session.institution_id,userId);
        audit(session,"user.status_changed","user",userId,{before:target.status,after:status});
      });
      return send(res,200,{id:userId,status});
    }
    const studentProfileMatch = url.pathname.match(/^\/api\/students\/([^/]+)\/profile$/);
    if (studentProfileMatch && (req.method==="GET" || req.method==="PUT")) {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (req.method==="GET" && !hasPermission(session,"ums:students:read") && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      if (req.method==="PUT" && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const studentId = decodeURIComponent(studentProfileMatch[1]);
      const student = db.prepare("SELECT campus_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (req.method==="GET") {
        const profile = db.prepare("SELECT preferred_name,birth_date,phone,personal_email,address,emergency_contact_name,emergency_contact_phone,updated_at FROM student_profiles WHERE institution_id=? AND student_id=?").get(session.institution_id,studentId) || null;
        return send(res,200,{studentId,profile});
      }
      const data = await readJson(req);
      const preferredName = cleanText(data.preferredName,160) || null;
      const birthDate = cleanText(data.birthDate,10) || null;
      const phone = cleanText(data.phone,32) || null;
      const personalEmail = cleanText(data.personalEmail,180).toLowerCase() || null;
      const address = cleanText(data.address,500) || null;
      const emergencyContactName = cleanText(data.emergencyContactName,160) || null;
      const emergencyContactPhone = cleanText(data.emergencyContactPhone,32) || null;
      if ((birthDate && !validDate(birthDate)) || (phone && !/^[+0-9 ()-]{6,32}$/.test(phone)) || (emergencyContactPhone && !/^[+0-9 ()-]{6,32}$/.test(emergencyContactPhone)) || (personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail))) return send(res,400,{error:"invalid_student_profile"});
      const existing = db.prepare("SELECT id,preferred_name,birth_date,phone,personal_email,address,emergency_contact_name,emergency_contact_phone FROM student_profiles WHERE institution_id=? AND student_id=?").get(session.institution_id,studentId);
      const id = existing?.id || randomUUID();
      const before = existing || null;
      withTransaction(() => {
        if (existing) db.prepare("UPDATE student_profiles SET preferred_name=?,birth_date=?,phone=?,personal_email=?,address=?,emergency_contact_name=?,emergency_contact_phone=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(preferredName,birthDate,phone,personalEmail,address,emergencyContactName,emergencyContactPhone,session.id,session.institution_id,id);
        else db.prepare("INSERT INTO student_profiles(id,institution_id,student_id,preferred_name,birth_date,phone,personal_email,address,emergency_contact_name,emergency_contact_phone,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id,session.institution_id,studentId,preferredName,birthDate,phone,personalEmail,address,emergencyContactName,emergencyContactPhone,session.id);
        audit(session,existing ? "student.profile_updated" : "student.profile_created","student_profile",id,{studentId,before,after:{preferredName,birthDate,phone,personalEmail,address,emergencyContactName,emergencyContactPhone}});
      });
      return send(res,existing ? 200 : 201,{studentId,profile:{preferredName,birthDate,phone,personalEmail,address,emergencyContactName,emergencyContactPhone}});
    }
    const studentGuardiansMatch = url.pathname.match(/^\/api\/students\/([^/]+)\/guardians$/);
    if (studentGuardiansMatch && (req.method==="GET" || req.method==="POST")) {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (req.method==="GET" && !hasPermission(session,"ums:students:read") && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      if (req.method==="POST" && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const studentId = decodeURIComponent(studentGuardiansMatch[1]);
      const student = db.prepare("SELECT campus_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (req.method==="GET") {
        const items = db.prepare("SELECT id,full_name,relationship,phone,email,address,is_primary,is_active,created_at,updated_at FROM student_guardians WHERE institution_id=? AND student_id=? ORDER BY is_primary DESC,full_name").all(session.institution_id,studentId);
        return send(res,200,{items});
      }
      const data = await readJson(req);
      const fullName = cleanText(data.fullName,160);
      const relationship = cleanText(data.relationship,32).toUpperCase();
      const phone = cleanText(data.phone,32);
      const email = cleanText(data.email,180).toLowerCase() || null;
      const address = cleanText(data.address,500) || null;
      const isPrimary = data.isPrimary===true;
      if (!fullName || !/^[A-Z_ -]{2,32}$/.test(relationship) || !/^[+0-9 ()-]{6,32}$/.test(phone) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return send(res,400,{error:"invalid_guardian"});
      const id = randomUUID();
      withTransaction(() => {
        if (isPrimary) db.prepare("UPDATE student_guardians SET is_primary=0,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE institution_id=? AND student_id=?").run(session.id,session.institution_id,studentId);
        db.prepare("INSERT INTO student_guardians(id,institution_id,student_id,full_name,relationship,phone,email,address,is_primary,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id,session.institution_id,studentId,fullName,relationship,phone,email,address,isPrimary ? 1 : 0,session.id,session.id);
        audit(session,"student.guardian_created","student_guardian",id,{studentId,fullName,relationship,isPrimary});
      });
      return send(res,201,{item:{id,studentId,fullName,relationship,phone,email,address,isPrimary,isActive:true}});
    }
    const guardianStatusMatch = url.pathname.match(/^\/api\/guardians\/([^/]+)\/status$/);
    if (guardianStatusMatch && req.method==="PATCH") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const guardianId = decodeURIComponent(guardianStatusMatch[1]);
      const data = await readJson(req);
      const isActive = data.isActive===true;
      const guardian = db.prepare("SELECT g.student_id,g.is_active,s.campus_id FROM student_guardians g JOIN students s ON s.institution_id=g.institution_id AND s.id=g.student_id WHERE g.institution_id=? AND g.id=?").get(session.institution_id,guardianId);
      if (!guardian) return send(res,404,{error:"guardian_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!guardian.campus_id || !scope.includes(guardian.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      withTransaction(() => {
        db.prepare("UPDATE student_guardians SET is_active=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(isActive ? 1 : 0,session.id,session.institution_id,guardianId);
        audit(session,"student.guardian_status_changed","student_guardian",guardianId,{studentId:guardian.student_id,before:Boolean(guardian.is_active),after:isActive});
      });
      return send(res,200,{id:guardianId,isActive});
    }
    const studentStatusMatch = url.pathname.match(/^\/api\/students\/([^/]+)\/status$/);
    if (studentStatusMatch && req.method==="POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const studentId = decodeURIComponent(studentStatusMatch[1]);
      const data = await readJson(req);
      const nextStatus = cleanText(data.status,16).toUpperCase();
      const reason = cleanText(data.reason,1000);
      if (!["ACTIVE","LEAVE","SUSPENDED","WITHDRAWN"].includes(nextStatus) || !reason) return send(res,400,{error:"invalid_student_status"});
      const student = db.prepare("SELECT status,campus_id,user_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const allowed = {ACTIVE:["LEAVE","SUSPENDED","WITHDRAWN"],LEAVE:["ACTIVE","SUSPENDED","WITHDRAWN"],SUSPENDED:["ACTIVE","WITHDRAWN"],WITHDRAWN:[]};
      if (!allowed[student.status]?.includes(nextStatus)) return send(res,409,{error:"invalid_student_state_transition"});
      withTransaction(() => {
        db.prepare("UPDATE students SET status=? WHERE institution_id=? AND id=? AND status=?").run(nextStatus,session.institution_id,studentId,student.status);
        if (student.user_id && nextStatus!=="ACTIVE") db.prepare("DELETE FROM auth_sessions WHERE institution_id=? AND user_id=?").run(session.institution_id,student.user_id);
        audit(session,"student.status_changed","student",studentId,{before:student.status,after:nextStatus,reason});
      });
      return send(res,200,{id:studentId,status:nextStatus});
    }
    if (url.pathname === "/api/transcripts" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:grades:read") && !hasPermission(session,"ums:students:read")) return send(res,403,{error:"forbidden"});
      const studentId = cleanText(url.searchParams.get("studentId"),64);
      if (!studentId) return send(res,400,{error:"student_required"});
      const student = db.prepare("SELECT id,campus_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const rows = db.prepare("SELECT e.id AS enrollment_id,c.id AS course_id,c.code AS course_code,c.name AS course_name,c.credit_units,s.code AS semester_code,COALESCE(SUM(a.weight_percent),0) AS total_weight,COALESCE(SUM(CASE WHEN g.status IN ('APPROVED','LOCKED') THEN (g.score/a.max_score)*a.weight_percent ELSE 0 END),0) AS earned_weight,COUNT(a.id) AS assessment_count,SUM(CASE WHEN g.status IN ('APPROVED','LOCKED') THEN 1 ELSE 0 END) AS graded_count FROM enrollments e JOIN course_offerings o ON o.institution_id=e.institution_id AND o.id=e.offering_id JOIN courses c ON c.institution_id=o.institution_id AND c.id=o.course_id JOIN semesters s ON s.institution_id=o.institution_id AND s.id=o.semester_id LEFT JOIN assessments a ON a.institution_id=o.institution_id AND a.offering_id=o.id LEFT JOIN grades g ON g.institution_id=a.institution_id AND g.assessment_id=a.id AND g.student_id=e.student_id WHERE e.institution_id=? AND e.student_id=? AND e.status='COMPLETED' GROUP BY e.id,c.id,c.code,c.name,c.credit_units,s.code ORDER BY s.code,c.code").all(session.institution_id,studentId);
      const items = rows.map(row => {
        const final = row.assessment_count>0 && row.graded_count===row.assessment_count && row.total_weight>=99.999;
        return {enrollmentId:row.enrollment_id,courseId:row.course_id,courseCode:row.course_code,courseName:row.course_name,creditUnits:row.credit_units,semesterCode:row.semester_code,totalWeight:Number(row.total_weight),finalPercent:final ? Math.round(Number(row.earned_weight)*100)/100 : null,gradeStatus:final ? "FINAL" : "INCOMPLETE"};
      });
      return send(res,200,{studentId,items});
    }
    if (url.pathname === "/api/graduation/clearances" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:students:read") && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const studentId = cleanText(url.searchParams.get("studentId"),64);
      if (!studentId) return send(res,400,{error:"student_required"});
      const student = db.prepare("SELECT campus_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const items = db.prepare("SELECT id,student_id,clearance_type,status,note,updated_by,updated_at FROM graduation_clearances WHERE institution_id=? AND student_id=? ORDER BY clearance_type").all(session.institution_id,studentId);
      return send(res,200,{items});
    }
    if (url.pathname === "/api/graduation/clearances" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const studentId = cleanText(data.studentId,64);
      const clearanceType = cleanText(data.clearanceType,24).toUpperCase();
      const status = cleanText(data.status,16).toUpperCase();
      const note = cleanText(data.note,1000);
      if (!studentId || !["ACADEMIC","FINANCE","LIBRARY"].includes(clearanceType) || !["PENDING","CLEARED","WAIVED"].includes(status)) return send(res,400,{error:"invalid_graduation_clearance"});
      const student = db.prepare("SELECT campus_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const existing = db.prepare("SELECT id,status,note FROM graduation_clearances WHERE institution_id=? AND student_id=? AND clearance_type=?").get(session.institution_id,studentId,clearanceType);
      const id = existing?.id || randomUUID();
      withTransaction(() => {
        if (existing) db.prepare("UPDATE graduation_clearances SET status=?,note=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(status,note || null,session.id,session.institution_id,id);
        else db.prepare("INSERT INTO graduation_clearances(id,institution_id,student_id,clearance_type,status,note,updated_by) VALUES(?,?,?,?,?,?,?)").run(id,session.institution_id,studentId,clearanceType,status,note || null,session.id);
        audit(session,"graduation.clearance_"+status.toLowerCase(),"graduation_clearance",id,{studentId,clearanceType,before:existing ? {status:existing.status,note:existing.note} : null,after:{status,note}});
      });
      return send(res,existing ? 200 : 201,{id,studentId,clearanceType,status,note});
    }
    const graduationEligibility = url.pathname.match(/^\/api\/graduation\/([^/]+)\/eligibility$/);
    const graduationApprove = url.pathname.match(/^\/api\/graduation\/([^/]+)\/approve$/);
    if ((graduationEligibility && req.method==="GET") || (graduationApprove && req.method==="POST")) {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:students:read") && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      if (graduationApprove && !hasPermission(session,"ums:students:write")) return send(res,403,{error:"forbidden"});
      const studentId = decodeURIComponent((graduationEligibility || graduationApprove)[1]);
      const student = db.prepare("SELECT s.id,s.campus_id,s.status,p.default_credits FROM students s JOIN programs p ON p.institution_id=s.institution_id AND p.id=s.program_id WHERE s.institution_id=? AND s.id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const completedCredits = db.prepare("SELECT COALESCE(SUM(c.credit_units),0) AS total FROM enrollments e JOIN course_offerings o ON o.institution_id=e.institution_id AND o.id=e.offering_id JOIN courses c ON c.institution_id=o.institution_id AND c.id=o.course_id WHERE e.institution_id=? AND e.student_id=? AND e.status='COMPLETED'").get(session.institution_id,studentId).total;
      const outstandingBalance = db.prepare("SELECT COALESCE(SUM(CASE WHEN i.total_amount-COALESCE(p.paid_total,0)>0 THEN i.total_amount-COALESCE(p.paid_total,0) ELSE 0 END),0) AS balance FROM invoices i LEFT JOIN (SELECT pa.institution_id,pa.invoice_id,SUM(pa.amount) AS paid_total FROM payment_allocations pa JOIN payments p ON p.institution_id=pa.institution_id AND p.id=pa.payment_id WHERE p.status='POSTED' GROUP BY pa.institution_id,pa.invoice_id) p ON p.institution_id=i.institution_id AND p.invoice_id=i.id WHERE i.institution_id=? AND i.student_id=? AND i.status<>'VOID'").get(session.institution_id,studentId).balance;
      const requiredClearances = ["ACADEMIC","FINANCE","LIBRARY"];
      const clearances = db.prepare("SELECT clearance_type,status FROM graduation_clearances WHERE institution_id=? AND student_id=?").all(session.institution_id,studentId);
      const clearanceMap = Object.fromEntries(clearances.map(item=>[item.clearance_type,item.status]));
      const missingClearances = requiredClearances.filter(type=>!["CLEARED","WAIVED"].includes(clearanceMap[type]));
      const transcriptRows = db.prepare("SELECT e.id,COALESCE(SUM(a.weight_percent),0) AS total_weight,COUNT(a.id) AS assessment_count,SUM(CASE WHEN g.status IN ('APPROVED','LOCKED') THEN 1 ELSE 0 END) AS graded_count FROM enrollments e JOIN course_offerings o ON o.institution_id=e.institution_id AND o.id=e.offering_id LEFT JOIN assessments a ON a.institution_id=o.institution_id AND a.offering_id=o.id LEFT JOIN grades g ON g.institution_id=a.institution_id AND g.assessment_id=a.id AND g.student_id=e.student_id WHERE e.institution_id=? AND e.student_id=? AND e.status='COMPLETED' GROUP BY e.id").all(session.institution_id,studentId);
      const incompleteCourses = transcriptRows.filter(row=>row.assessment_count===0 || row.graded_count!==row.assessment_count || row.total_weight<99.999).length;
      const eligible = student.status==="ACTIVE" && completedCredits>=student.default_credits && outstandingBalance===0 && missingClearances.length===0 && incompleteCourses===0 && transcriptRows.length>0;
      const result = {studentId,eligible,studentStatus:student.status,completedCredits,requiredCredits:student.default_credits,outstandingBalance,missingClearances,incompleteCourses};
      if (graduationEligibility) return send(res,200,result);
      if (!eligible) return send(res,409,{error:"graduation_requirements_not_met",...result});
      withTransaction(() => {
        db.prepare("UPDATE students SET status='GRADUATED' WHERE institution_id=? AND id=? AND status='ACTIVE'").run(session.institution_id,studentId);
        audit(session,"student.graduated","student",studentId,result);
      });
      return send(res,200,{...result,studentStatus:"GRADUATED"});
    }
    if (url.pathname === "/api/fee-structures" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:finance:read") && !hasPermission(session,"ums:finance:write")) return send(res,403,{error:"forbidden"});
      const programId = cleanText(url.searchParams.get("programId"),64);
      const semesterId = cleanText(url.searchParams.get("semesterId"),64);
      const clauses = ["f.institution_id=?","f.is_active=1"];
      const args = [session.institution_id];
      if (programId) { clauses.push("(f.program_id IS NULL OR f.program_id=?)"); args.push(programId); }
      if (semesterId) { clauses.push("(f.semester_id IS NULL OR f.semester_id=?)"); args.push(semesterId); }
      const scope = campusIdsFor(session);
      if (scope !== null) {
        if (!scope.length) clauses.push("1=0");
        else { clauses.push("(f.program_id IS NULL OR EXISTS (SELECT 1 FROM programs p JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id JOIN faculties fa ON fa.institution_id=d.institution_id AND fa.id=d.faculty_id WHERE p.institution_id=f.institution_id AND p.id=f.program_id AND fa.campus_id IN ("+scope.map(()=>"?").join(",")+"))"); args.push(...scope); }
      }
      const rows = db.prepare("SELECT f.id,f.code,f.name,f.program_id,f.semester_id,f.amount FROM fee_structures f WHERE "+clauses.join(" AND ")+" ORDER BY f.code").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/fee-structures" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:finance:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const code = cleanText(data.code,32).toUpperCase();
      const name = cleanText(data.name,160);
      const programId = cleanText(data.programId,64) || null;
      const semesterId = cleanText(data.semesterId,64) || null;
      const amount = Number(data.amount);
      if (!/^[A-Z0-9_-]{2,32}$/.test(code) || !name || !Number.isSafeInteger(amount) || amount<=0) return send(res,400,{error:"invalid_fee_structure"});
      const scope = campusIdsFor(session);
      if (programId) {
        const program = db.prepare("SELECT f.campus_id FROM programs p JOIN departments d ON d.institution_id=p.institution_id AND d.id=p.department_id JOIN faculties f ON f.institution_id=d.institution_id AND f.id=d.faculty_id WHERE p.institution_id=? AND p.id=?").get(session.institution_id,programId);
        if (!program) return send(res,400,{error:"invalid_program"});
        if (scope !== null && (!program.campus_id || !scope.includes(program.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      }
      if (semesterId && !db.prepare("SELECT 1 FROM semesters WHERE institution_id=? AND id=?").get(session.institution_id,semesterId)) return send(res,400,{error:"invalid_semester"});
      const id = randomUUID();
      try {
        db.prepare("INSERT INTO fee_structures(id,institution_id,code,name,program_id,semester_id,amount) VALUES(?,?,?,?,?,?,?)").run(id,session.institution_id,code,name,programId,semesterId,amount);
      } catch(error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"fee_code_exists"});
        throw error;
      }
      audit(session,"fee_structure.created","fee_structure",id,{code,name,programId,semesterId,amount});
      return send(res,201,{item:{id,code,name,programId,semesterId,amount}});
    }
    if (url.pathname === "/api/invoices" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:finance:read") && !hasPermission(session,"ums:finance:write")) return send(res,403,{error:"forbidden"});
      const studentId = cleanText(url.searchParams.get("studentId"),64);
      const clauses = ["i.institution_id=?"];
      const args = [session.institution_id];
      if (studentId) { clauses.push("i.student_id=?"); args.push(studentId); }
      const scope = campusIdsFor(session);
      if (scope !== null) {
        if (!scope.length) clauses.push("1=0");
        else { clauses.push("s.campus_id IN ("+scope.map(()=>"?").join(",")+")"); args.push(...scope); }
      }
      const rows = db.prepare("SELECT i.id,i.student_id,s.student_number,COALESCE(app.full_name,u.full_name,'') AS full_name,i.semester_id,i.invoice_number,i.issued_on,i.due_on,i.total_amount,i.status FROM invoices i JOIN students s ON s.institution_id=i.institution_id AND s.id=i.student_id LEFT JOIN applicants app ON app.institution_id=s.institution_id AND app.id=s.applicant_id LEFT JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id WHERE "+clauses.join(" AND ")+" ORDER BY i.issued_on DESC,i.invoice_number LIMIT 500").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/invoices" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:finance:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const studentId = cleanText(data.studentId,64);
      const semesterId = cleanText(data.semesterId,64) || null;
      const invoiceNumber = cleanText(data.invoiceNumber,48).toUpperCase();
      const issuedOn = cleanText(data.issuedOn,10);
      const dueOn = cleanText(data.dueOn,10);
      const lines = Array.isArray(data.lines) ? data.lines : [];
      if (!studentId || !/^[A-Z0-9_-]{3,48}$/.test(invoiceNumber) || !validDate(issuedOn) || !validDate(dueOn) || dueOn<issuedOn || !lines.length || lines.length>50) return send(res,400,{error:"invalid_invoice"});
      const student = db.prepare("SELECT id,campus_id,program_id,status FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      if (student.status!=="ACTIVE") return send(res,409,{error:"student_not_active"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      if (semesterId && !db.prepare("SELECT 1 FROM semesters WHERE institution_id=? AND id=?").get(session.institution_id,semesterId)) return send(res,400,{error:"invalid_semester"});
      const preparedLines = [];
      let totalAmount = 0;
      for (const line of lines) {
        const feeStructureId = cleanText(line.feeStructureId,64) || null;
        const quantity = Number(line.quantity ?? 1);
        if (!Number.isSafeInteger(quantity) || quantity<1 || quantity>10000) return send(res,400,{error:"invalid_invoice_line"});
        let description = cleanText(line.description,160);
        let unitAmount = Number(line.unitAmount);
        if (feeStructureId) {
          const fee = db.prepare("SELECT id,name,program_id,semester_id,amount,is_active FROM fee_structures WHERE institution_id=? AND id=?").get(session.institution_id,feeStructureId);
          if (!fee || !fee.is_active || (fee.program_id && fee.program_id!==student.program_id) || (fee.semester_id && fee.semester_id!==semesterId)) return send(res,400,{error:"invalid_fee_structure"});
          description = description || fee.name;
          unitAmount = fee.amount;
        }
        if (!description || !Number.isSafeInteger(unitAmount) || unitAmount<0) return send(res,400,{error:"invalid_invoice_line"});
        const lineTotal = quantity * unitAmount;
        if (!Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(totalAmount + lineTotal)) return send(res,400,{error:"invoice_amount_overflow"});
        totalAmount += lineTotal;
        preparedLines.push({feeStructureId,description,quantity,unitAmount,lineTotal});
      }
      if (totalAmount<=0) return send(res,400,{error:"empty_invoice_total"});
      const id = randomUUID();
      try {
        withTransaction(() => {
          db.prepare("INSERT INTO invoices(id,institution_id,student_id,semester_id,invoice_number,issued_on,due_on,total_amount,status) VALUES(?,?,?,?,?,?,?,?,'ISSUED')").run(id,session.institution_id,studentId,semesterId,invoiceNumber,issuedOn,dueOn,totalAmount);
          for (const line of preparedLines) db.prepare("INSERT INTO invoice_lines(id,institution_id,invoice_id,fee_structure_id,description,quantity,unit_amount,line_total) VALUES(?,?,?,?,?,?,?,?)").run(randomUUID(),session.institution_id,id,line.feeStructureId,line.description,line.quantity,line.unitAmount,line.lineTotal);
          audit(session,"invoice.issued","invoice",id,{studentId,semesterId,invoiceNumber,totalAmount,lineCount:preparedLines.length});
        });
      } catch(error) {
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"invoice_number_exists"});
        throw error;
      }
      return send(res,201,{id,studentId,invoiceNumber,totalAmount,status:"ISSUED",lines:preparedLines});
    }
    if (url.pathname === "/api/payments" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:finance:read") && !hasPermission(session,"ums:finance:write")) return send(res,403,{error:"forbidden"});
      const studentId = cleanText(url.searchParams.get("studentId"),64);
      const clauses = ["p.institution_id=?"];
      const args = [session.institution_id];
      if (studentId) { clauses.push("p.student_id=?"); args.push(studentId); }
      const scope = campusIdsFor(session);
      if (scope !== null) {
        if (!scope.length) clauses.push("1=0");
        else { clauses.push("s.campus_id IN ("+scope.map(()=>"?").join(",")+")"); args.push(...scope); }
      }
      const rows = db.prepare("SELECT p.id,p.student_id,s.student_number,p.receipt_number,p.paid_on,p.amount,p.method,p.status,p.created_at FROM payments p JOIN students s ON s.institution_id=p.institution_id AND s.id=p.student_id WHERE "+clauses.join(" AND ")+" ORDER BY p.paid_on DESC,p.receipt_number LIMIT 500").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/payments" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:finance:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const studentId = cleanText(data.studentId,64);
      const receiptNumber = cleanText(data.receiptNumber,48).toUpperCase();
      const paidOn = cleanText(data.paidOn,10);
      const amount = Number(data.amount);
      const method = cleanText(data.method,24).toUpperCase();
      const allocations = Array.isArray(data.allocations) ? data.allocations : [];
      if (!studentId || !/^[A-Z0-9_-]{3,48}$/.test(receiptNumber) || !validDate(paidOn) || !Number.isSafeInteger(amount) || amount<=0 || !/^[A-Z0-9_-]{2,24}$/.test(method) || !allocations.length || allocations.length>50) return send(res,400,{error:"invalid_payment"});
      const student = db.prepare("SELECT id,campus_id,status FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!student.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const normalized = [];
      let allocatedTotal = 0;
      for (const item of allocations) {
        const invoiceId = cleanText(item.invoiceId,64);
        const allocationAmount = Number(item.amount);
        if (!invoiceId || !Number.isSafeInteger(allocationAmount) || allocationAmount<=0 || !Number.isSafeInteger(allocatedTotal+allocationAmount)) return send(res,400,{error:"invalid_payment_allocation"});
        if (normalized.some(x=>x.invoiceId===invoiceId)) return send(res,400,{error:"duplicate_invoice_allocation"});
        normalized.push({invoiceId,amount:allocationAmount});
        allocatedTotal += allocationAmount;
      }
      if (allocatedTotal!==amount) return send(res,400,{error:"payment_allocation_mismatch"});
      const id = randomUUID();
      try {
        withTransaction(() => {
          for (const allocation of normalized) {
            const invoice = db.prepare("SELECT id,total_amount,status FROM invoices WHERE institution_id=? AND id=? AND student_id=?").get(session.institution_id,allocation.invoiceId,studentId);
            if (!invoice || invoice.status==="VOID") throw new Error("invalid_payment_invoice");
            const paid = db.prepare("SELECT COALESCE(SUM(pa.amount),0) AS total FROM payment_allocations pa JOIN payments p ON p.institution_id=pa.institution_id AND p.id=pa.payment_id WHERE pa.institution_id=? AND pa.invoice_id=? AND p.status='POSTED'").get(session.institution_id,invoice.id).total;
            if (allocation.amount > invoice.total_amount-paid) throw new Error("invoice_balance_exceeded");
          }
          db.prepare("INSERT INTO payments(id,institution_id,student_id,receipt_number,paid_on,amount,method,status,received_by) VALUES(?,?,?,?,?,?,?,'POSTED',?)").run(id,session.institution_id,studentId,receiptNumber,paidOn,amount,method,session.id);
          for (const allocation of normalized) db.prepare("INSERT INTO payment_allocations(institution_id,payment_id,invoice_id,amount) VALUES(?,?,?,?)").run(session.institution_id,id,allocation.invoiceId,allocation.amount);
          for (const allocation of normalized) {
            const paid = db.prepare("SELECT COALESCE(SUM(pa.amount),0) AS total FROM payment_allocations pa JOIN payments p ON p.institution_id=pa.institution_id AND p.id=pa.payment_id WHERE pa.institution_id=? AND pa.invoice_id=? AND p.status='POSTED'").get(session.institution_id,allocation.invoiceId).total;
            const invoice = db.prepare("SELECT total_amount FROM invoices WHERE institution_id=? AND id=?").get(session.institution_id,allocation.invoiceId);
            db.prepare("UPDATE invoices SET status=? WHERE institution_id=? AND id=?").run(paid>=invoice.total_amount ? "PAID" : "PART_PAID",session.institution_id,allocation.invoiceId);
          }
          audit(session,"payment.posted","payment",id,{studentId,receiptNumber,amount,method,allocations:normalized});
        });
      } catch(error) {
        if (["invalid_payment_invoice","invoice_balance_exceeded"].includes(error.message)) return send(res,409,{error:error.message});
        if (String(error.message).includes("UNIQUE")) return send(res,409,{error:"receipt_number_exists"});
        throw error;
      }
      return send(res,201,{id,studentId,receiptNumber,paidOn,amount,method,status:"POSTED",allocations:normalized});
    }
    const paymentReverse = url.pathname.match(/^\/api\/payments\/([^/]+)\/reverse$/);
    if (paymentReverse && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:finance:reverse")) return send(res,403,{error:"forbidden"});
      const paymentId = decodeURIComponent(paymentReverse[1]);
      const data = await readJson(req);
      const reason = cleanText(data.reason,1000);
      if (!reason) return send(res,400,{error:"reversal_reason_required"});
      const payment = db.prepare("SELECT id,student_id,status,receipt_number,amount FROM payments WHERE institution_id=? AND id=?").get(session.institution_id,paymentId);
      if (!payment) return send(res,404,{error:"payment_not_found"});
      if (payment.status!=="POSTED") return send(res,409,{error:"payment_not_reversible"});
      const scope = campusIdsFor(session);
      const student = db.prepare("SELECT campus_id FROM students WHERE institution_id=? AND id=?").get(session.institution_id,payment.student_id);
      if (scope !== null && (!student?.campus_id || !scope.includes(student.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      withTransaction(() => {
        db.prepare("UPDATE payments SET status='REVERSED' WHERE institution_id=? AND id=? AND status='POSTED'").run(session.institution_id,paymentId);
        const allocations = db.prepare("SELECT invoice_id FROM payment_allocations WHERE institution_id=? AND payment_id=?").all(session.institution_id,paymentId);
        for (const allocation of allocations) {
          const paid = db.prepare("SELECT COALESCE(SUM(pa.amount),0) AS total FROM payment_allocations pa JOIN payments p ON p.institution_id=pa.institution_id AND p.id=pa.payment_id WHERE pa.institution_id=? AND pa.invoice_id=? AND p.status='POSTED'").get(session.institution_id,allocation.invoice_id).total;
          const invoice = db.prepare("SELECT total_amount FROM invoices WHERE institution_id=? AND id=?").get(session.institution_id,allocation.invoice_id);
          db.prepare("UPDATE invoices SET status=? WHERE institution_id=? AND id=?").run(paid<=0 ? "ISSUED" : paid>=invoice.total_amount ? "PAID" : "PART_PAID",session.institution_id,allocation.invoice_id);
        }
        audit(session,"payment.reversed","payment",paymentId,{receiptNumber:payment.receipt_number,amount:payment.amount,reason});
      });
      return send(res,200,{id:paymentId,status:"REVERSED"});
    }
    if (url.pathname === "/api/assessments" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:grades:read") && !hasPermission(session,"ums:grades:write")) return send(res,403,{error:"forbidden"});
      const offeringId = cleanText(url.searchParams.get("offeringId"),64);
      if (!offeringId) return send(res,400,{error:"offering_required"});
      const offering = db.prepare("SELECT id,campus_id FROM course_offerings WHERE institution_id=? AND id=?").get(session.institution_id,offeringId);
      if (!offering) return send(res,404,{error:"offering_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!offering.campus_id || !scope.includes(offering.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const rows = db.prepare("SELECT id,offering_id,name,weight_percent,max_score,created_at FROM assessments WHERE institution_id=? AND offering_id=? ORDER BY created_at,id").all(session.institution_id,offeringId);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/assessments" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:grades:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const offeringId = cleanText(data.offeringId,64);
      const name = cleanText(data.name,120);
      const weight = Number(data.weightPercent);
      const maxScore = Number(data.maxScore);
      if (!offeringId || !name || !Number.isFinite(weight) || weight<=0 || weight>100 || !Number.isFinite(maxScore) || maxScore<=0 || maxScore>1000000) return send(res,400,{error:"invalid_assessment"});
      const offering = db.prepare("SELECT id,campus_id FROM course_offerings WHERE institution_id=? AND id=?").get(session.institution_id,offeringId);
      if (!offering) return send(res,404,{error:"offering_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!offering.campus_id || !scope.includes(offering.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const id = randomUUID();
      try {
        withTransaction(() => {
          const totalWeight = db.prepare("SELECT COALESCE(SUM(weight_percent),0) AS total FROM assessments WHERE institution_id=? AND offering_id=?").get(session.institution_id,offeringId).total;
          if (totalWeight + weight > 100.000001) throw new Error("assessment_weight_exceeded");
          db.prepare("INSERT INTO assessments(id,institution_id,offering_id,name,weight_percent,max_score) VALUES(?,?,?,?,?,?)").run(id,session.institution_id,offeringId,name,weight,maxScore);
          audit(session,"assessment.created","assessment",id,{offeringId,name,weightPercent:weight,maxScore});
        });
      } catch(error) {
        if (error.message==="assessment_weight_exceeded") return send(res,409,{error:"assessment_weight_exceeded"});
        throw error;
      }
      return send(res,201,{item:{id,offeringId,name,weightPercent:weight,maxScore}});
    }
    if (url.pathname === "/api/grades" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:grades:read") && !hasPermission(session,"ums:grades:write")) return send(res,403,{error:"forbidden"});
      const offeringId = cleanText(url.searchParams.get("offeringId"),64);
      const studentId = cleanText(url.searchParams.get("studentId"),64);
      if (!offeringId) return send(res,400,{error:"offering_required"});
      const offering = db.prepare("SELECT id,campus_id FROM course_offerings WHERE institution_id=? AND id=?").get(session.institution_id,offeringId);
      if (!offering) return send(res,404,{error:"offering_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!offering.campus_id || !scope.includes(offering.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const clauses = ["g.institution_id=?","a.offering_id=?"];
      const args = [session.institution_id,offeringId];
      if (studentId) { clauses.push("g.student_id=?"); args.push(studentId); }
      const rows = db.prepare("SELECT g.id,g.assessment_id,a.name AS assessment_name,g.student_id,s.student_number,COALESCE(app.full_name,u.full_name,'') AS full_name,g.score,a.max_score,a.weight_percent,g.status,g.updated_at FROM grades g JOIN assessments a ON a.institution_id=g.institution_id AND a.id=g.assessment_id JOIN students s ON s.institution_id=g.institution_id AND s.id=g.student_id LEFT JOIN applicants app ON app.institution_id=s.institution_id AND app.id=s.applicant_id LEFT JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id WHERE "+clauses.join(" AND ")+" ORDER BY s.student_number,a.name").all(...args);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/grades" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:grades:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const assessmentId = cleanText(data.assessmentId,64);
      const studentId = cleanText(data.studentId,64);
      const score = Number(data.score);
      if (!assessmentId || !studentId || !Number.isFinite(score) || score<0) return send(res,400,{error:"invalid_grade"});
      const assessment = db.prepare("SELECT a.id,a.offering_id,a.max_score,o.campus_id FROM assessments a JOIN course_offerings o ON o.institution_id=a.institution_id AND o.id=a.offering_id WHERE a.institution_id=? AND a.id=?").get(session.institution_id,assessmentId);
      if (!assessment) return send(res,404,{error:"assessment_not_found"});
      if (score>assessment.max_score) return send(res,400,{error:"score_exceeds_maximum"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!assessment.campus_id || !scope.includes(assessment.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const student = db.prepare("SELECT id,campus_id,status FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      if (student.status!=="ACTIVE") return send(res,409,{error:"student_not_active"});
      if (assessment.campus_id && student.campus_id!==assessment.campus_id) return send(res,409,{error:"student_campus_mismatch"});
      if (!db.prepare("SELECT 1 FROM enrollments WHERE institution_id=? AND student_id=? AND offering_id=? AND status IN ('ENROLLED','COMPLETED')").get(session.institution_id,studentId,assessment.offering_id)) return send(res,409,{error:"student_not_enrolled"});
      const existing = db.prepare("SELECT id,score,status FROM grades WHERE institution_id=? AND assessment_id=? AND student_id=?").get(session.institution_id,assessmentId,studentId);
      if (existing && existing.status!=="DRAFT") return send(res,409,{error:"grade_not_editable"});
      const id = existing?.id || randomUUID();
      const before = existing ? {score:existing.score,status:existing.status} : null;
      withTransaction(() => {
        if (existing) db.prepare("UPDATE grades SET score=?,entered_by=?,updated_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(score,session.id,session.institution_id,id);
        else db.prepare("INSERT INTO grades(id,institution_id,assessment_id,student_id,score,status,entered_by) VALUES(?,?,?,?,?,'DRAFT',?)").run(id,session.institution_id,assessmentId,studentId,score,session.id);
        audit(session,existing ? "grade.updated" : "grade.entered","grade",id,{assessmentId,studentId,before,after:{score,status:"DRAFT"}});
      });
      return send(res,existing ? 200 : 201,{id,assessmentId,studentId,score,status:"DRAFT"});
    }
    const gradeTransition = url.pathname.match(/^\/api\/grades\/([^/]+)\/(submit|approve|lock)$/);
    if (gradeTransition && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      const [,gradeId,action] = gradeTransition;
      if (action==="submit" && !hasPermission(session,"ums:grades:write")) return send(res,403,{error:"forbidden"});
      if ((action==="approve" || action==="lock") && !hasPermission(session,"ums:grades:approve")) return send(res,403,{error:"forbidden"});
      const grade = db.prepare("SELECT g.id,g.status,g.score,g.student_id,a.offering_id,o.campus_id FROM grades g JOIN assessments a ON a.institution_id=g.institution_id AND a.id=g.assessment_id JOIN course_offerings o ON o.institution_id=a.institution_id AND o.id=a.offering_id WHERE g.institution_id=? AND g.id=?").get(session.institution_id,gradeId);
      if (!grade) return send(res,404,{error:"grade_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!grade.campus_id || !scope.includes(grade.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const transitions = {submit:["DRAFT","SUBMITTED"],approve:["SUBMITTED","APPROVED"],lock:["APPROVED","LOCKED"]};
      const [expected,next] = transitions[action];
      if (grade.status!==expected) return send(res,409,{error:"invalid_grade_state"});
      withTransaction(() => {
        if (action==="approve") db.prepare("UPDATE grades SET status=?,approved_by=?,updated_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=? AND status=?").run(next,session.id,session.institution_id,gradeId,expected);
        else db.prepare("UPDATE grades SET status=?,updated_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=? AND status=?").run(next,session.institution_id,gradeId,expected);
        audit(session,"grade."+action,"grade",gradeId,{before:{status:expected,score:grade.score},after:{status:next,score:grade.score}});
      });
      return send(res,200,{id:gradeId,status:next});
    }
    if (url.pathname === "/api/attendance" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:attendance:read") && !hasPermission(session,"ums:attendance:write")) return send(res,403,{error:"forbidden"});
      const sessionId = cleanText(url.searchParams.get("sessionId"),64);
      if (!sessionId) return send(res,400,{error:"class_session_required"});
      const classSession = db.prepare("SELECT cs.id,o.campus_id FROM class_sessions cs JOIN course_offerings o ON o.institution_id=cs.institution_id AND o.id=cs.offering_id WHERE cs.institution_id=? AND cs.id=?").get(session.institution_id,sessionId);
      if (!classSession) return send(res,404,{error:"class_session_not_found"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!classSession.campus_id || !scope.includes(classSession.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const rows = db.prepare("SELECT a.id,a.session_id,a.student_id,s.student_number,COALESCE(app.full_name,u.full_name,'') AS full_name,a.status,a.note,a.recorded_by,a.recorded_at FROM attendance a JOIN students s ON s.institution_id=a.institution_id AND s.id=a.student_id LEFT JOIN applicants app ON app.institution_id=s.institution_id AND app.id=s.applicant_id LEFT JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id WHERE a.institution_id=? AND a.session_id=? ORDER BY s.student_number").all(session.institution_id,sessionId);
      return send(res,200,{items:rows});
    }
    if (url.pathname === "/api/attendance" && req.method === "POST") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:attendance:write")) return send(res,403,{error:"forbidden"});
      const data = await readJson(req);
      const sessionId = cleanText(data.sessionId,64);
      const studentId = cleanText(data.studentId,64);
      const status = cleanText(data.status,16).toUpperCase();
      const note = cleanText(data.note,1000);
      if (!sessionId || !studentId || !["PRESENT","LATE","EXCUSED","ABSENT"].includes(status)) return send(res,400,{error:"invalid_attendance"});
      const classSession = db.prepare("SELECT cs.id,cs.status AS session_status,o.campus_id,o.id AS offering_id FROM class_sessions cs JOIN course_offerings o ON o.institution_id=cs.institution_id AND o.id=cs.offering_id WHERE cs.institution_id=? AND cs.id=?").get(session.institution_id,sessionId);
      if (!classSession) return send(res,404,{error:"class_session_not_found"});
      if (classSession.session_status==="CANCELLED") return send(res,409,{error:"class_session_cancelled"});
      const scope = campusIdsFor(session);
      if (scope !== null && (!classSession.campus_id || !scope.includes(classSession.campus_id))) return send(res,403,{error:"campus_scope_denied"});
      const student = db.prepare("SELECT id,campus_id,status FROM students WHERE institution_id=? AND id=?").get(session.institution_id,studentId);
      if (!student) return send(res,404,{error:"student_not_found"});
      if (student.status!=="ACTIVE") return send(res,409,{error:"student_not_active"});
      if (classSession.campus_id && student.campus_id!==classSession.campus_id) return send(res,409,{error:"student_campus_mismatch"});
      if (!db.prepare("SELECT 1 FROM enrollments WHERE institution_id=? AND student_id=? AND offering_id=? AND status='ENROLLED'").get(session.institution_id,studentId,classSession.offering_id)) return send(res,409,{error:"student_not_enrolled"});
      const existing = db.prepare("SELECT id,status,note FROM attendance WHERE institution_id=? AND session_id=? AND student_id=?").get(session.institution_id,sessionId,studentId);
      const attendanceId = existing?.id || randomUUID();
      const before = existing ? {status:existing.status,note:existing.note} : null;
      withTransaction(() => {
        if (existing) {
          db.prepare("UPDATE attendance SET status=?,note=?,recorded_by=?,recorded_at=CURRENT_TIMESTAMP WHERE institution_id=? AND id=?").run(status,note || null,session.id,session.institution_id,attendanceId);
        } else {
          db.prepare("INSERT INTO attendance(id,institution_id,session_id,student_id,status,note,recorded_by) VALUES(?,?,?,?,?,?,?)").run(attendanceId,session.institution_id,sessionId,studentId,status,note || null,session.id);
        }
        audit(session,existing ? "attendance.corrected" : "attendance.recorded","attendance",attendanceId,{sessionId,studentId,before,after:{status,note}});
      });
      return send(res,existing ? 200 : 201,{id:attendanceId,sessionId,studentId,status,note,corrected:Boolean(existing)});
    }
    if (url.pathname === "/api/dashboard/summary" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:reports:read")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const scopedWhere = (alias, column = "campus_id") => {
        if (scope === null) return {sql:"",args:[]};
        if (!scope.length) return {sql:" AND 1=0",args:[]};
        return {sql:" AND "+alias+"."+column+" IN ("+scope.map(()=>"?").join(",")+")",args:scope};
      };
      const applicantScope = scopedWhere("a");
      const studentScope = scopedWhere("s");
      const offeringScope = scopedWhere("o");
      const pendingApplicants = hasPermission(session,"ums:admissions:read") || hasPermission(session,"ums:admissions:write")
        ? db.prepare("SELECT COUNT(*) AS total FROM applicants a WHERE a.institution_id=? AND a.status IN ('SUBMITTED','UNDER_REVIEW')"+applicantScope.sql).get(session.institution_id,...applicantScope.args).total : null;
      const activeStudents = hasPermission(session,"ums:students:read") || hasPermission(session,"ums:students:write")
        ? db.prepare("SELECT COUNT(*) AS total FROM students s WHERE s.institution_id=? AND s.status='ACTIVE'"+studentScope.sql).get(session.institution_id,...studentScope.args).total : null;
      const openOfferings = hasPermission(session,"ums:offerings:manage") || hasPermission(session,"ums:attendance:read")
        ? db.prepare("SELECT COUNT(*) AS total FROM course_offerings o WHERE o.institution_id=? AND o.status='OPEN'"+offeringScope.sql).get(session.institution_id,...offeringScope.args).total : null;
      let finance = null;
      if (hasPermission(session,"ums:finance:read")) {
        const invoiceScope = scopedWhere("s");
        finance = db.prepare(`SELECT COUNT(*) AS total,
          COALESCE(SUM(CASE WHEN i.status NOT IN ('VOID','PAID') THEN MAX(0,i.total_amount-COALESCE((SELECT SUM(pa.amount) FROM payment_allocations pa JOIN payments p ON p.institution_id=pa.institution_id AND p.id=pa.payment_id WHERE pa.institution_id=i.institution_id AND pa.invoice_id=i.id AND p.status='POSTED'),0)) ELSE 0 END),0) AS outstanding
          FROM invoices i JOIN students s ON s.institution_id=i.institution_id AND s.id=i.student_id
          WHERE i.institution_id=? AND i.status NOT IN ('VOID','PAID')${invoiceScope.sql}`).get(session.institution_id,...invoiceScope.args);
      }
      return send(res,200,{pendingApplicants,activeStudents,openOfferings,outstandingInvoices:finance?.total ?? null,outstandingAmount:finance?.outstanding ?? null});
    }
    if (url.pathname === "/api/audit-logs" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:audit:read")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const where = scope === null ? "" : !scope.length ? " AND 1=0" : " AND l.campus_id IN ("+scope.map(()=>"?").join(",")+")";
      const args = [session.institution_id,...(scope === null ? [] : scope)];
      const requested = Number(url.searchParams.get("limit") || 50);
      const limit = Number.isInteger(requested) ? Math.max(1,Math.min(100,requested)) : 50;
      const items = db.prepare("SELECT l.id,l.action,l.entity_type,l.entity_id,l.created_at,u.full_name AS actor_name FROM audit_logs l LEFT JOIN users u ON u.institution_id=l.institution_id AND u.id=l.actor_user_id WHERE l.institution_id=?"+where+" ORDER BY l.created_at DESC,l.id DESC LIMIT ?").all(...args,limit);
      return send(res,200,{items});
    }
    if (url.pathname === "/api/reports/students.csv" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:reports:read") || (!hasPermission(session,"ums:students:read") && !hasPermission(session,"ums:students:write"))) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const scopeSql = scope === null ? "" : !scope.length ? " AND 1=0" : " AND s.campus_id IN ("+scope.map(()=>"?").join(",")+")";
      const rows = db.prepare("SELECT s.student_number,s.status,s.cohort_year,s.admitted_on,COALESCE(u.full_name,a.full_name) AS full_name,p.code AS program_code,c.code AS campus_code FROM students s JOIN programs p ON p.institution_id=s.institution_id AND p.id=s.program_id LEFT JOIN campuses c ON c.institution_id=s.institution_id AND c.id=s.campus_id LEFT JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id LEFT JOIN applicants a ON a.institution_id=s.institution_id AND a.id=s.applicant_id WHERE s.institution_id=?"+scopeSql+" ORDER BY s.student_number").all(session.institution_id,...(scope === null ? [] : scope));
      const cell = value => { const raw=String(value ?? ""); const safe=/^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/g,'""') + '"'; };
      const csv = ["student_number,full_name,program_code,campus_code,status,cohort_year,admitted_on",...rows.map(row=>[row.student_number,row.full_name,row.program_code,row.campus_code,row.status,row.cohort_year,row.admitted_on].map(cell).join(","))].join("\r\n");
      res.writeHead(200,{"content-type":"text/csv; charset=utf-8","content-disposition":"attachment; filename=\"university-students.csv\"","cache-control":"no-store","x-content-type-options":"nosniff"});
      res.end("\uFEFF"+csv);
      return;
    }
    if (url.pathname === "/api/reports/invoices.csv" && req.method === "GET") {
      const session = sessionFor(req);
      if (!session) return send(res,401,{error:"unauthenticated"});
      if (!hasPermission(session,"ums:reports:read") || !hasPermission(session,"ums:finance:read")) return send(res,403,{error:"forbidden"});
      const scope = campusIdsFor(session);
      const scopeSql = scope === null ? "" : !scope.length ? " AND 1=0" : " AND s.campus_id IN ("+scope.map(()=>"?").join(",")+")";
      const rows = db.prepare(`SELECT i.invoice_number,s.student_number,COALESCE(u.full_name,a.full_name) AS student_name,i.issued_on,i.due_on,i.total_amount,i.status,
        COALESCE((SELECT SUM(pa.amount) FROM payment_allocations pa JOIN payments p ON p.institution_id=pa.institution_id AND p.id=pa.payment_id WHERE pa.institution_id=i.institution_id AND pa.invoice_id=i.id AND p.status='POSTED'),0) AS paid_amount
        FROM invoices i JOIN students s ON s.institution_id=i.institution_id AND s.id=i.student_id
        LEFT JOIN users u ON u.institution_id=s.institution_id AND u.id=s.user_id
        LEFT JOIN applicants a ON a.institution_id=s.institution_id AND a.id=s.applicant_id
        WHERE i.institution_id=?${scopeSql} ORDER BY i.issued_on DESC,i.invoice_number`).all(session.institution_id,...(scope === null ? [] : scope));
      const cell = value => { const raw=String(value ?? ""); const safe=/^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/g,'""') + '"'; };
      const csv = ["invoice_number,student_number,student_name,issued_on,due_on,total_amount,paid_amount,balance,status",...rows.map(row=>[row.invoice_number,row.student_number,row.student_name,row.issued_on,row.due_on,row.total_amount,row.paid_amount,Math.max(0,row.total_amount-row.paid_amount),row.status].map(cell).join(","))].join("\r\n");
      res.writeHead(200,{"content-type":"text/csv; charset=utf-8","content-disposition":"attachment; filename=\"university-invoices.csv\"","cache-control":"no-store","x-content-type-options":"nosniff"});
      res.end("\uFEFF"+csv);
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      return send(res, 501, { error:"api_not_implemented" });
    }
    const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const publicRoot = resolve(ROOT, "public");
    const file = resolve(publicRoot, "." + pathname);
    if (!file.startsWith(publicRoot + sep)) return send(res, 404, { error:"not_found" });
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type":mime[extname(file)] || "application/octet-stream",
      "x-content-type-options":"nosniff",
      "content-security-policy":"default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      "referrer-policy":"strict-origin-when-cross-origin"
    });
    res.end(body);
  } catch (error) {
    process.stderr.write("University request error: " + String(error?.message || error) + "\n");
    const status = error.status || (error.code === "ENOENT" ? 404 : 500);
    send(res, status, { error:status === 404 ? "not_found" : status === 413 ? "body_too_large" : status === 400 ? "invalid_json" : "internal_error" });
  }
});
server.listen(PORT, HOST, () => {
  process.stdout.write("University Management local server: http://" + HOST + ":" + PORT + "\n");
  process.stdout.write("SQLite database: " + DB_PATH + "\n");
});
const shutdown = () => server.close(() => { db.close(); process.exit(0); });
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
