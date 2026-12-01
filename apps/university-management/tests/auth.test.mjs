import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync } from "node:crypto";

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

test("local auth supports institution-scoped login, session check and CSRF-protected logout", async () => {
  const temp = await mkdtemp(resolve(tmpdir(), "ums-auth-XXXXXX"));
  const port = await freePort();
  const dbPath = resolve(temp, "university.sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys=ON");
  db.exec("CREATE TABLE _ums_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  for (const name of (await readdir(resolve(ROOT, "migrations"))).filter(n=>n.endsWith(".sql")).sort()) {
    db.exec(await readFile(resolve(ROOT, "migrations", name), "utf8"));
    db.prepare("INSERT INTO _ums_migrations(name) VALUES(?)").run(name);
  }
  db.exec(await readFile(resolve(ROOT, "seeders/0001_permissions.sql"), "utf8"));
  const institutionId = "test-institution";
  const userId = "test-admin";
  const roleId = "test-role";
  const salt = randomBytes(16).toString("hex");
  const password = "University-Test-Password-2026!";
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(new Date());
  const yearCode = today.slice(0,4);
  const passwordHash = "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
  db.prepare("INSERT INTO institutions(id,code,name) VALUES(?,?,?)").run(institutionId,"TESTU","Test University");
  db.prepare("INSERT INTO institutions(id,code,name) VALUES(?,?,?)").run("other-institution","OTHER","Other University");
  db.prepare("INSERT INTO campuses(id,institution_id,code,name) VALUES(?,?,?,?)").run("other-campus","other-institution","OTHER1","Other Campus");
  db.prepare("INSERT INTO users(id,institution_id,email,full_name,password_hash) VALUES(?,?,?,?,?)").run(userId,institutionId,"admin@testu.local","Test Admin",passwordHash);
  db.prepare("INSERT INTO roles(id,institution_id,code,name) VALUES(?,?,?,?)").run(roleId,institutionId,"ADMIN","Administrator");
  db.prepare("INSERT INTO role_permissions(institution_id,role_id,permission_code) SELECT ?,?,code FROM permissions").run(institutionId,roleId);
  db.prepare("INSERT INTO user_roles(institution_id,user_id,role_id) VALUES(?,?,?)").run(institutionId,userId,roleId);
  db.close();

  const child = spawn(process.execPath, ["--experimental-sqlite", resolve(ROOT, "src/local-server.js")], {
    cwd: REPO,
    env: { ...process.env, UMS_DATA_DIR:temp, PORT:String(port), HOST:"127.0.0.1" },
    stdio:["ignore","pipe","pipe"]
  });
  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", chunk => { stderr += chunk; });
  const base = "http://127.0.0.1:" + port;
  try {
    let ready = false;
    for (let i=0;i<60;i++) {
      try { const response = await fetch(base + "/api/health"); if (response.ok) { ready=true; break; } } catch {}
      if (child.exitCode !== null) break;
      await delay(100);
    }
    assert.equal(ready, true, "server did not become ready: " + stderr);
    const invalid = await fetch(base + "/api/auth/login", {
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:"TESTU",email:"admin@testu.local",password:"incorrect"})
    });
    assert.equal(invalid.status,401);

    // Five failures for one identity lock the key for 15 minutes.
    for (let attempt=0;attempt<5;attempt++) {
      const throttledAttempt = await fetch(base + "/api/auth/login", {
        method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({institutionCode:"TESTU",email:"throttle@testu.local",password:"wrong-password"})
      });
      assert.equal(throttledAttempt.status,401);
    }
    const lockedAttempt = await fetch(base + "/api/auth/login", {
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:"TESTU",email:"throttle@testu.local",password:"wrong-password"})
    });
    assert.equal(lockedAttempt.status,429);
    assert.ok(Number(lockedAttempt.headers.get("retry-after")) > 0);

    const login = await fetch(base + "/api/auth/login", {
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:"TESTU",email:"admin@testu.local",password})
    });
    assert.equal(login.status,200);
    const payload = await login.json();
    assert.equal(payload.user.institution.code,"TESTU");
    assert.ok(payload.permissions.includes("ums:institution:manage"));
    const setCookie = login.headers.get("set-cookie");
    assert.ok(setCookie && setCookie.includes("HttpOnly") && setCookie.includes("SameSite=Strict"));
    const cookie = setCookie.split(";")[0];
    const csrfHeaders = {"content-type":"application/json","x-csrf-token":payload.csrfToken,cookie};
    const campusResponse = await fetch(base + "/api/campuses",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({code:"MAIN",name:"Main Campus",address:"Local test"})
    });
    assert.equal(campusResponse.status,201);
    const campus = (await campusResponse.json()).item;
    const crossTenantFaculty = await fetch(base + "/api/faculties",{method:"POST",headers:csrfHeaders,body:JSON.stringify({campusId:"other-campus",code:"BAD",name:"Cross Tenant"})});
    assert.equal(crossTenantFaculty.status,400);
    const facultyResponse = await fetch(base + "/api/faculties",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({campusId:campus.id,code:"SCI",name:"Faculty of Science"})
    });
    assert.equal(facultyResponse.status,201);
    const faculty = (await facultyResponse.json()).item;
    const departmentResponse = await fetch(base + "/api/departments",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({facultyId:faculty.id,code:"CS",name:"Computer Science"})
    });
    assert.equal(departmentResponse.status,201);
    const department = (await departmentResponse.json()).item;
    const programResponse = await fetch(base + "/api/programs",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({departmentId:department.id,code:"CS-BSC",name:"Computer Science",degreeLevel:"BACHELOR",defaultCredits:3})
    });
    assert.equal(programResponse.status,201);
    const program = (await programResponse.json()).item;
    const invalidYear = await fetch(base + "/api/academic-years",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({code:"BADYEAR",name:"Invalid Year",startsOn:"2026-02-30",endsOn:"2027-06-30"})
    });
    assert.equal(invalidYear.status,400);
    const yearResponse = await fetch(base + "/api/academic-years",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({code:yearCode,name:"Academic Year "+yearCode,startsOn:yearCode+"-01-01",endsOn:yearCode+"-12-31"})
    });
    assert.equal(yearResponse.status,201);
    const academicYear = (await yearResponse.json()).item;
    const semesterResponse = await fetch(base + "/api/semesters",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({academicYearId:academicYear.id,code:"ODD",name:"Odd Semester",startsOn:yearCode+"-01-01",endsOn:yearCode+"-12-31",registrationOpensOn:yearCode+"-01-01",registrationClosesOn:yearCode+"-12-31",status:"REGISTRATION"})
    });
    assert.equal(semesterResponse.status,201);
    const courseResponse = await fetch(base + "/api/courses",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({programId:program.id,code:"CS101",name:"Introduction to Computing",creditUnits:3})
    });
    assert.equal(courseResponse.status,201);
    const course = (await courseResponse.json()).item;
    const prerequisiteCourseResponse = await fetch(base + "/api/courses",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({programId:program.id,code:"MATH101",name:"Basic Mathematics",creditUnits:3})
    });
    assert.equal(prerequisiteCourseResponse.status,201);
    const prerequisiteCourse = (await prerequisiteCourseResponse.json()).item;
    const prerequisiteResponse = await fetch(base + "/api/course-prerequisites",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({courseId:course.id,prerequisiteCourseId:prerequisiteCourse.id})
    });
    assert.equal(prerequisiteResponse.status,201);
    const cyclicPrerequisite = await fetch(base + "/api/course-prerequisites",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({courseId:prerequisiteCourse.id,prerequisiteCourseId:course.id})
    });
    assert.equal(cyclicPrerequisite.status,409);
    assert.equal((await cyclicPrerequisite.json()).error,"prerequisite_cycle");
    const courses = await fetch(base + "/api/courses?programId="+encodeURIComponent(program.id),{headers:{cookie}});
    assert.equal(courses.status,200);
    assert.equal((await courses.json()).items.length,2);
    const offeringResponse = await fetch(base + "/api/course-offerings",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({campusId:campus.id,semesterId:(await semesterResponse.json()).item.id,courseId:course.id,sectionCode:"A",capacity:30})
    });
    assert.equal(offeringResponse.status,201);
    const offering = (await offeringResponse.json()).item;
    const secondOfferingResponse = await fetch(base + "/api/course-offerings",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({campusId:campus.id,semesterId:offering.semesterId,courseId:prerequisiteCourse.id,sectionCode:"A",capacity:30})
    });
    assert.equal(secondOfferingResponse.status,201);
    const secondOffering = (await secondOfferingResponse.json()).item;
    const classSession = await fetch(base + "/api/class-sessions",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({offeringId:offering.id,startsAt:today+"T23:00:00+07:00",endsAt:today+"T23:30:00+07:00",room:"R101",topic:"Introduction"})
    });
    assert.equal(classSession.status,201);
    const timetableConflict = await fetch(base + "/api/class-sessions",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({offeringId:secondOffering.id,startsAt:today+"T23:15:00+07:00",endsAt:today+"T23:45:00+07:00",room:"r101"})
    });
    assert.equal(timetableConflict.status,409);
    const applicantResponse = await fetch(base + "/api/applicants",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({campusId:campus.id,programId:program.id,fullName:"Test Applicant",email:"applicant@example.test",phone:"08123456789"})
    });
    assert.equal(applicantResponse.status,201);
    const applicant = (await applicantResponse.json()).item;
    assert.equal(applicant.status,"SUBMITTED");
    const applicantDocumentUpload = await fetch(base + "/api/applicants/"+applicant.id+"/documents",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({documentType:"DIPLOMA",fileName:"diploma.pdf",mimeType:"application/pdf",contentBase64:Buffer.from("%PDF-1.4\\nTest PDF\\n").toString("base64")})
    });
    assert.equal(applicantDocumentUpload.status,201);
    const applicantDocument = (await applicantDocumentUpload.json()).item;
    const applicantDocuments = await fetch(base + "/api/applicants/"+applicant.id+"/documents",{headers:{cookie}});
    assert.equal(applicantDocuments.status,200);
    assert.equal((await applicantDocuments.json()).items.length,1);
    const documentDownload = await fetch(base + "/api/applicant-documents/"+applicantDocument.id+"/download",{headers:{cookie}});
    assert.equal(documentDownload.status,200);
    assert.ok((await documentDownload.text()).startsWith("%PDF-1.4"));
    const documentReview = await fetch(base + "/api/applicant-documents/"+applicantDocument.id+"/review",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({status:"ACCEPTED",note:"Document verified"})
    });
    assert.equal(documentReview.status,200);
    const applicants = await fetch(base + "/api/applicants",{headers:{cookie}});
    assert.equal(applicants.status,200);
    assert.equal((await applicants.json()).items.length,1);
    const decision = await fetch(base + "/api/applicants/"+applicant.id+"/decision",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({decision:"ACCEPTED",note:"All admission requirements verified"})
    });
    if (decision.status !== 200) throw new Error("Admission decision failed with HTTP " + decision.status + "; server stderr: " + stderr);
    assert.equal(decision.status,200);
    const enrollment = await fetch(base + "/api/applicants/"+applicant.id+"/enroll",{
      method:"POST",headers:csrfHeaders,body:"{}"
    });
    if (enrollment.status !== 201) throw new Error("Applicant enrollment failed with HTTP " + enrollment.status + "; server stderr: " + stderr);
    assert.equal(enrollment.status,201);
    const student = (await enrollment.json()).student;
    assert.match(student.studentNumber,/^STU-[0-9]{4}-[A-F0-9]+$/);
    const studentList = await fetch(base + "/api/students",{headers:{cookie}});
    if (studentList.status !== 200) throw new Error("Student list failed with HTTP " + studentList.status + "; server stderr: " + stderr);
    assert.equal(studentList.status,200);
    assert.equal((await studentList.json()).items.length,1);
    const duplicateEnrollment = await fetch(base + "/api/applicants/"+applicant.id+"/enroll",{
      method:"POST",headers:csrfHeaders,body:"{}"
    });
    assert.equal(duplicateEnrollment.status,409);
    const blockedRegistration = await fetch(base + "/api/course-registrations",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({studentId:student.id,offeringId:offering.id})
    });
    assert.equal(blockedRegistration.status,409);
    assert.equal((await blockedRegistration.json()).error,"prerequisite_not_completed");
    const testDb = new DatabaseSync(resolve(temp,"university.sqlite"));
    testDb.prepare("INSERT INTO enrollments(id,institution_id,student_id,offering_id,status) VALUES(?,?,?,?, 'COMPLETED')").run("completed-prerequisite",institutionId,student.id,secondOffering.id);
    testDb.close();
    const prerequisiteAssessmentResponse = await fetch(base + "/api/assessments",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({offeringId:secondOffering.id,name:"Final Exam",weightPercent:100,maxScore:100})
    });
    assert.equal(prerequisiteAssessmentResponse.status,201);
    const prerequisiteAssessment = (await prerequisiteAssessmentResponse.json()).item;
    const prerequisiteGradeResponse = await fetch(base + "/api/grades",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({assessmentId:prerequisiteAssessment.id,studentId:student.id,score:90})
    });
    assert.equal(prerequisiteGradeResponse.status,201);
    const prerequisiteGrade = await prerequisiteGradeResponse.json();
    const prerequisiteSubmitted = await fetch(base + "/api/grades/"+prerequisiteGrade.id+"/submit",{method:"POST",headers:csrfHeaders,body:"{}"});
    assert.equal(prerequisiteSubmitted.status,200);
    const prerequisiteApproved = await fetch(base + "/api/grades/"+prerequisiteGrade.id+"/approve",{method:"POST",headers:csrfHeaders,body:"{}"});
    assert.equal(prerequisiteApproved.status,200);
    const prerequisiteLocked = await fetch(base + "/api/grades/"+prerequisiteGrade.id+"/lock",{method:"POST",headers:csrfHeaders,body:"{}"});
    assert.equal(prerequisiteLocked.status,200);
    const transcript = await fetch(base + "/api/transcripts?studentId="+encodeURIComponent(student.id),{headers:{cookie}});
    assert.equal(transcript.status,200);
    const transcriptData = await transcript.json();
    assert.equal(transcriptData.items.length,1);
    assert.equal(transcriptData.items[0].gradeStatus,"FINAL");
    assert.equal(transcriptData.items[0].finalPercent,90);
    const registered = await fetch(base + "/api/course-registrations",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({studentId:student.id,offeringId:offering.id})
    });
    assert.equal(registered.status,201);
    const registration = await registered.json();
    const registrationList = await fetch(base + "/api/course-registrations?studentId="+encodeURIComponent(student.id),{headers:{cookie}});
    assert.equal(registrationList.status,200);
    assert.equal((await registrationList.json()).items.length,2);
    const classSessionItem = (await classSession.json()).item;
    const attendanceResponse = await fetch(base + "/api/attendance",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({sessionId:classSessionItem.id,studentId:student.id,status:"PRESENT",note:"On time"})
    });
    assert.equal(attendanceResponse.status,201);
    assert.equal((await attendanceResponse.json()).status,"PRESENT");
    const attendanceList = await fetch(base + "/api/attendance?sessionId="+encodeURIComponent(classSessionItem.id),{headers:{cookie}});
    assert.equal(attendanceList.status,200);
    assert.equal((await attendanceList.json()).items.length,1);
    const attendanceCorrection = await fetch(base + "/api/attendance",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({sessionId:classSessionItem.id,studentId:student.id,status:"LATE",note:"Corrected after lecturer review"})
    });
    assert.equal(attendanceCorrection.status,200);
    assert.equal((await attendanceCorrection.json()).corrected,true);
    const correctedAttendance = await fetch(base + "/api/attendance?sessionId="+encodeURIComponent(classSessionItem.id),{headers:{cookie}});
    assert.equal((await correctedAttendance.json()).items[0].status,"LATE");
    const assessmentResponse = await fetch(base + "/api/assessments",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({offeringId:offering.id,name:"Midterm",weightPercent:40,maxScore:100})
    });
    assert.equal(assessmentResponse.status,201);
    const assessment = (await assessmentResponse.json()).item;
    const excessiveAssessment = await fetch(base + "/api/assessments",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({offeringId:offering.id,name:"Final",weightPercent:70,maxScore:100})
    });
    assert.equal(excessiveAssessment.status,409);
    assert.equal((await excessiveAssessment.json()).error,"assessment_weight_exceeded");
    const gradeResponse = await fetch(base + "/api/grades",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({assessmentId:assessment.id,studentId:student.id,score:88})
    });
    assert.equal(gradeResponse.status,201);
    const grade = await gradeResponse.json();
    const submittedGrade = await fetch(base + "/api/grades/"+grade.id+"/submit",{method:"POST",headers:csrfHeaders,body:"{}"});
    assert.equal(submittedGrade.status,200);
    assert.equal((await submittedGrade.json()).status,"SUBMITTED");
    const approvedGrade = await fetch(base + "/api/grades/"+grade.id+"/approve",{method:"POST",headers:csrfHeaders,body:"{}"});
    assert.equal(approvedGrade.status,200);
    assert.equal((await approvedGrade.json()).status,"APPROVED");
    const lockedGrade = await fetch(base + "/api/grades/"+grade.id+"/lock",{method:"POST",headers:csrfHeaders,body:"{}"});
    assert.equal(lockedGrade.status,200);
    assert.equal((await lockedGrade.json()).status,"LOCKED");
    const grades = await fetch(base + "/api/grades?offeringId="+encodeURIComponent(offering.id),{headers:{cookie}});
    assert.equal(grades.status,200);
    assert.equal((await grades.json()).items[0].score,88);
    const feeStructureResponse = await fetch(base + "/api/fee-structures",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({code:"TUITION-2026",name:"Tuition Fee",programId:program.id,semesterId:academicYear.id,amount:250000})
    });
    assert.equal(feeStructureResponse.status,400);
    const feeStructureValid = await fetch(base + "/api/fee-structures",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({code:"TUITION-2026",name:"Tuition Fee",programId:program.id,semesterId:offering.semesterId,amount:250000})
    });
    assert.equal(feeStructureValid.status,201);
    const feeStructure = (await feeStructureValid.json()).item;
    const invoiceResponse = await fetch(base + "/api/invoices",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({studentId:student.id,semesterId:offering.semesterId,invoiceNumber:"INV-2026-001",issuedOn:today,dueOn:yearCode+"-12-31",lines:[{feeStructureId:feeStructure.id,quantity:1}]})
    });
    assert.equal(invoiceResponse.status,201);
    const invoice = await invoiceResponse.json();
    assert.equal(invoice.totalAmount,250000);
    const paymentResponse = await fetch(base + "/api/payments",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({studentId:student.id,receiptNumber:"RCPT-2026-001",paidOn:today,amount:100000,method:"TRANSFER",allocations:[{invoiceId:invoice.id,amount:100000}]})
    });
    assert.equal(paymentResponse.status,201);
    const payment = await paymentResponse.json();
    const invoiceList = await fetch(base + "/api/invoices?studentId="+encodeURIComponent(student.id),{headers:{cookie}});
    assert.equal((await invoiceList.json()).items[0].status,"PART_PAID");
    const reversedPayment = await fetch(base + "/api/payments/"+payment.id+"/reverse",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({reason:"Bank transfer was duplicated"})
    });
    assert.equal(reversedPayment.status,200);
    const afterReversal = await fetch(base + "/api/invoices?studentId="+encodeURIComponent(student.id),{headers:{cookie}});
    assert.equal((await afterReversal.json()).items[0].status,"ISSUED");
    const fullPayment = await fetch(base + "/api/payments",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({studentId:student.id,receiptNumber:"RCPT-2026-002",paidOn:today,amount:250000,method:"TRANSFER",allocations:[{invoiceId:invoice.id,amount:250000}]})
    });
    assert.equal(fullPayment.status,201);
    const paidInvoice = await fetch(base + "/api/invoices?studentId="+encodeURIComponent(student.id),{headers:{cookie}});
    assert.equal((await paidInvoice.json()).items[0].status,"PAID");
    const overpayment = await fetch(base + "/api/payments",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({studentId:student.id,receiptNumber:"RCPT-2026-003",paidOn:today,amount:1,method:"CASH",allocations:[{invoiceId:invoice.id,amount:1}]})
    });
    assert.equal(overpayment.status,409);
    for (const clearanceType of ["ACADEMIC","FINANCE","LIBRARY"]) {
      const clearance = await fetch(base + "/api/graduation/clearances",{
        method:"POST",headers:csrfHeaders,body:JSON.stringify({studentId:student.id,clearanceType,status:"CLEARED",note:"Verified by test"})
      });
      assert.equal(clearance.status,201);
    }
    const eligibility = await fetch(base + "/api/graduation/"+student.id+"/eligibility",{headers:{cookie}});
    assert.equal(eligibility.status,200);
    assert.equal((await eligibility.json()).eligible,true);
    const studentLeave = await fetch(base + "/api/students/"+student.id+"/status",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({status:"LEAVE",reason:"Approved academic leave"})
    });
    assert.equal(studentLeave.status,200);
    const studentReturn = await fetch(base + "/api/students/"+student.id+"/status",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({status:"ACTIVE",reason:"Returned from leave"})
    });
    assert.equal(studentReturn.status,200);
    const dropped = await fetch(base + "/api/course-registrations/"+registration.id+"/drop",{
      method:"POST",headers:csrfHeaders,body:"{}"
    });
    assert.equal(dropped.status,200);
    const graduation = await fetch(base + "/api/graduation/"+student.id+"/approve",{
      method:"POST",headers:csrfHeaders,body:"{}"
    });
    assert.equal(graduation.status,200);
    assert.equal((await graduation.json()).studentStatus,"GRADUATED");
    const graduatedStudents = await fetch(base + "/api/students?status=GRADUATED",{headers:{cookie}});
    assert.equal(graduatedStudents.status,200);
    assert.equal((await graduatedStudents.json()).items.length,1);
    const profileUpdate = await fetch(base + "/api/students/"+student.id+"/profile",{
      method:"PUT",headers:csrfHeaders,body:JSON.stringify({preferredName:"Test Student",birthDate:yearCode+"-01-01",phone:"+628123456789",personalEmail:"student@example.test",address:"Test Address",emergencyContactName:"Test Guardian",emergencyContactPhone:"+628123456780"})
    });
    assert.equal(profileUpdate.status,201);
    const profileRead = await fetch(base + "/api/students/"+student.id+"/profile",{headers:{cookie}});
    assert.equal((await profileRead.json()).profile.preferred_name,"Test Student");
    const guardianResponse = await fetch(base + "/api/students/"+student.id+"/guardians",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({fullName:"Primary Guardian",relationship:"MOTHER",phone:"+628123456780",email:"guardian@example.test",isPrimary:true})
    });
    assert.equal(guardianResponse.status,201);
    const guardian = (await guardianResponse.json()).item;
    const guardians = await fetch(base + "/api/students/"+student.id+"/guardians",{headers:{cookie}});
    assert.equal((await guardians.json()).items.length,1);
    const guardianDeactivate = await fetch(base + "/api/guardians/"+guardian.id+"/status",{
      method:"PATCH",headers:csrfHeaders,body:JSON.stringify({isActive:false})
    });
    assert.equal(guardianDeactivate.status,200);
    const structure = await fetch(base + "/api/academic/structure",{headers:{cookie}});
    assert.equal(structure.status,200);
    const structureData = await structure.json();
    assert.equal(structureData.faculties.length,1);
    assert.equal(structureData.departments.length,1);
    assert.equal(structureData.programs.length,1);
    const duplicateCampus = await fetch(base + "/api/campuses",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({code:"MAIN",name:"Duplicate Campus"})
    });
    assert.equal(duplicateCampus.status,409);
    const roleResponse = await fetch(base + "/api/roles",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({code:"CAMPUS_VIEWER",name:"Campus Viewer",permissions:["ums:students:read","ums:attendance:read"]})
    });
    assert.equal(roleResponse.status,201);
    const role = (await roleResponse.json()).item;
    const rolePermissionsUpdate = await fetch(base + "/api/roles/"+encodeURIComponent(role.id)+"/permissions",{
      method:"PUT",headers:csrfHeaders,body:JSON.stringify({permissions:["ums:students:read"]})
    });
    assert.equal(rolePermissionsUpdate.status,200);
    const roleListing = await fetch(base + "/api/roles",{headers:{cookie}});
    assert.equal(roleListing.status,200);
    const listedRole = (await roleListing.json()).items.find(item=>item.id===role.id);
    assert.deepEqual(listedRole.permissions,["ums:students:read"]);
    // Restore attendance-read for the lecturer fixture after proving role permission replacement.
    const lecturerRolePermissions = await fetch(base + "/api/roles/"+encodeURIComponent(role.id)+"/permissions",{
      method:"PUT",headers:csrfHeaders,body:JSON.stringify({permissions:["ums:students:read","ums:attendance:read"]})
    });
    assert.equal(lecturerRolePermissions.status,200);
    const userResponse = await fetch(base + "/api/users",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({email:"viewer@testu.local",fullName:"Campus Viewer",password:"Viewer-Password-2026!",roleIds:[role.id],campusId:campus.id,campusIds:[campus.id]})
    });
    assert.equal(userResponse.status,201);
    const createdUser = (await userResponse.json()).item;
    const userList = await fetch(base + "/api/users",{headers:{cookie}});
    assert.equal(userList.status,200);
    assert.equal((await userList.json()).items.length,2);
    const viewerLogin = await fetch(base + "/api/auth/login",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:"TESTU",email:"viewer@testu.local",password:"Viewer-Password-2026!"})
    });
    assert.equal(viewerLogin.status,200);
    const viewerPayload = await viewerLogin.json();
    const viewerCookie = viewerLogin.headers.get("set-cookie").split(";")[0];
    const viewerSessions = await fetch(base + "/api/users/"+createdUser.id+"/sessions",{headers:{cookie}});
    assert.equal(viewerSessions.status,200);
    assert.equal((await viewerSessions.json()).items.length,1);
    const revokeOwnSession = await fetch(base + "/api/users/"+userId+"/sessions",{
      method:"DELETE",headers:csrfHeaders,body:"{}"
    });
    assert.equal(revokeOwnSession.status,409);
    const viewerStudents = await fetch(base + "/api/students",{headers:{cookie:viewerCookie}});
    assert.equal(viewerStudents.status,200);
    const viewerDashboard = await fetch(base + "/api/dashboard/summary",{headers:{cookie:viewerCookie}});
    assert.equal(viewerDashboard.status,403);
    const viewerAudit = await fetch(base + "/api/audit-logs",{headers:{cookie:viewerCookie}});
    assert.equal(viewerAudit.status,403);
    const viewerStudentExport = await fetch(base + "/api/reports/students.csv",{headers:{cookie:viewerCookie}});
    assert.equal(viewerStudentExport.status,403);
    const viewerInvoiceExport = await fetch(base + "/api/reports/invoices.csv",{headers:{cookie:viewerCookie}});
    assert.equal(viewerInvoiceExport.status,403);
    const assignLecturer = await fetch(base + "/api/course-offerings/"+offering.id+"/lecturer",{
      method:"PATCH",headers:csrfHeaders,body:JSON.stringify({lecturerUserId:createdUser.id})
    });
    assert.equal(assignLecturer.status,200);
    const assignSecondLecturer = await fetch(base + "/api/course-offerings/"+secondOffering.id+"/lecturer",{
      method:"PATCH",headers:csrfHeaders,body:JSON.stringify({lecturerUserId:createdUser.id})
    });
    assert.equal(assignSecondLecturer.status,200);
    const lecturerSessions = await fetch(base + "/api/class-sessions?offeringId="+encodeURIComponent(offering.id),{headers:{cookie:viewerCookie}});
    assert.equal(lecturerSessions.status,200);
    assert.equal((await lecturerSessions.json()).items.length,1);
    const lecturerConflict = await fetch(base + "/api/class-sessions",{
      method:"POST",headers:csrfHeaders,body:JSON.stringify({offeringId:secondOffering.id,startsAt:today+"T23:00:00+07:00",endsAt:today+"T23:30:00+07:00",room:"R202"})
    });
    assert.equal(lecturerConflict.status,409);
    assert.equal((await lecturerConflict.json()).error,"timetable_conflict");
    const viewerForbidden = await fetch(base + "/api/campuses",{
      method:"POST",headers:{"content-type":"application/json","x-csrf-token":viewerPayload.csrfToken,cookie:viewerCookie},body:JSON.stringify({code:"NOPE",name:"No Permission"})
    });
    assert.equal(viewerForbidden.status,403);
    const revokeViewerSessions = await fetch(base + "/api/users/"+createdUser.id+"/sessions",{
      method:"DELETE",headers:csrfHeaders,body:"{}"
    });
    assert.equal(revokeViewerSessions.status,200);
    assert.equal((await revokeViewerSessions.json()).revokedSessions,1);
    const revokedByAdmin = await fetch(base + "/api/auth/me",{headers:{cookie:viewerCookie}});
    assert.equal(revokedByAdmin.status,401);
    const disableViewer = await fetch(base + "/api/users/"+createdUser.id+"/status",{
      method:"PATCH",headers:csrfHeaders,body:JSON.stringify({status:"DISABLED"})
    });
    assert.equal(disableViewer.status,200);
    const revokedViewerSession = await fetch(base + "/api/auth/me",{headers:{cookie:viewerCookie}});
    assert.equal(revokedViewerSession.status,401);
    const me = await fetch(base + "/api/auth/me",{headers:{cookie}});
    assert.equal(me.status,200);
    assert.equal((await me.json()).user.email,"admin@testu.local");
    const dashboard = await fetch(base + "/api/dashboard/summary",{headers:{cookie}});
    assert.equal(dashboard.status,200);
    const dashboardData = await dashboard.json();
    assert.equal(typeof dashboardData.pendingApplicants,"number");
    assert.equal(typeof dashboardData.activeStudents,"number");
    assert.equal(typeof dashboardData.openOfferings,"number");
    assert.equal(typeof dashboardData.outstandingInvoices,"number");
    assert.equal(typeof dashboardData.outstandingAmount,"number");
    const auditLogs = await fetch(base + "/api/audit-logs?limit=10",{headers:{cookie}});
    assert.equal(auditLogs.status,200);
    assert.ok((await auditLogs.json()).items.length>0);
    const studentExport = await fetch(base + "/api/reports/students.csv",{headers:{cookie}});
    assert.equal(studentExport.status,200);
    assert.match(studentExport.headers.get("content-type"),/text\/csv/);
    const studentCsv = await studentExport.text();
    assert.match(studentCsv,/student_number,full_name,program_code/);
    assert.match(studentCsv,/Primary|Test/);
    const invoiceExport = await fetch(base + "/api/reports/invoices.csv",{headers:{cookie}});
    assert.equal(invoiceExport.status,200);
    const invoiceCsv = await invoiceExport.text();
    assert.match(invoiceCsv,/invoice_number,student_number,student_name/);
    assert.match(invoiceCsv,/INV-2026-001/);

    const rejectedLogout = await fetch(base + "/api/auth/logout",{method:"POST",headers:{cookie,"content-type":"application/json"}});
    assert.equal(rejectedLogout.status,403);
    const logout = await fetch(base + "/api/auth/logout",{
      method:"POST",headers:{cookie,"content-type":"application/json","x-csrf-token":payload.csrfToken},body:"{}"
    });
    assert.equal(logout.status,200);
    const after = await fetch(base + "/api/auth/me",{headers:{cookie}});
    assert.equal(after.status,401);

    // Incrementing the account auth version must revoke every older session.
    const freshLogin = await fetch(base + "/api/auth/login", {
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:"TESTU",email:"admin@testu.local",password})
    });
    assert.equal(freshLogin.status,200);
    const freshPayload = await freshLogin.json();
    const freshCookie = freshLogin.headers.get("set-cookie").split(";")[0];
    const invalidCurrentPassword = await fetch(base + "/api/auth/change-password",{
      method:"POST",headers:{"content-type":"application/json","x-csrf-token":freshPayload.csrfToken,cookie:freshCookie},
      body:JSON.stringify({currentPassword:"incorrect",newPassword:"University-New-Password-2026!"})
    });
    assert.equal(invalidCurrentPassword.status,401);
    const invalidNewPassword = await fetch(base + "/api/auth/change-password",{
      method:"POST",headers:{"content-type":"application/json","x-csrf-token":freshPayload.csrfToken,cookie:freshCookie},
      body:JSON.stringify({currentPassword:password,newPassword:"short"})
    });
    assert.equal(invalidNewPassword.status,400);
    const changedPassword = await fetch(base + "/api/auth/change-password",{
      method:"POST",headers:{"content-type":"application/json","x-csrf-token":freshPayload.csrfToken,cookie:freshCookie},
      body:JSON.stringify({currentPassword:password,newPassword:"University-New-Password-2026!"})
    });
    assert.equal(changedPassword.status,200);
    assert.equal((await changedPassword.json()).sessionsRevoked,true);
    const revokedAfterPasswordChange = await fetch(base + "/api/auth/me",{headers:{cookie:freshCookie}});
    assert.equal(revokedAfterPasswordChange.status,401);
    const oldPasswordLogin = await fetch(base + "/api/auth/login",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:"TESTU",email:"admin@testu.local",password})
    });
    assert.equal(oldPasswordLogin.status,401);
    const newPasswordLogin = await fetch(base + "/api/auth/login",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:"TESTU",email:"admin@testu.local",password:"University-New-Password-2026!"})
    });
    assert.equal(newPasswordLogin.status,200);
    const newPasswordCookie = newPasswordLogin.headers.get("set-cookie").split(";")[0];
    const authDb = new DatabaseSync(dbPath);
    authDb.exec("PRAGMA busy_timeout=5000");
    authDb.prepare("UPDATE users SET auth_version=auth_version+1 WHERE institution_id=? AND id=?")
      .run(institutionId,userId);
    authDb.close();
    const revokedByVersion = await fetch(base + "/api/auth/me",{headers:{cookie:newPasswordCookie}});
    assert.equal(revokedByVersion.status,401);
  } finally {
    child.kill("SIGTERM");
    await Promise.race([new Promise(resolveExit=>child.once("exit",resolveExit)),delay(2000)]);
    await rm(temp,{recursive:true,force:true});
  }
});
