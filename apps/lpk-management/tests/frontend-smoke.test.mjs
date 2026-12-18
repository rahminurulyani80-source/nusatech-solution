import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const html=readFileSync('apps/lpk-management/public/index.html','utf8');
const scriptStart=html.lastIndexOf('<script>');
const scriptEnd=html.indexOf('</script>',scriptStart);
const applicationScript=html.slice(scriptStart+'<script>'.length,scriptEnd);

test('participant navigation exposes learner panels while retaining admin-only controls',()=>{
 assert.ok(scriptStart>=0&&scriptEnd>scriptStart,'inline application script should exist');
 assert.match(applicationScript,/const allowed=\['exams','results','finance','learning','assessment','alumni'\]/);
 assert.match(applicationScript,/\$\('learningAdmin'\)\.classList\.add\('hidden'\)/);
 assert.match(applicationScript,/\$\('invoiceAdmin'\)\.classList\.add\('hidden'\)/);
 assert.match(applicationScript,/\$\('alumniReportAdmin'\)\.classList\.add\('hidden'\)/);
});

test('LPK dashboard inline JavaScript parses',()=>{
 assert.ok(scriptStart>=0&&scriptEnd>scriptStart,'inline application script should exist');
 assert.doesNotThrow(()=>new Script(applicationScript),'inline application script should parse');
});

test('admissions dashboard exposes staff intake, requirements and document review controls',()=>{
 assert.match(html,/data-tab="admissions"/);
 assert.match(html,/id="admissionRequirementForm"/);
 assert.match(html,/id="applicationForm"/);
 assert.match(applicationScript,/applicationDocumentForm/);
 assert.match(applicationScript,/verifyAdmissionDoc/);
 assert.match(applicationScript,/acceptApplication/);
 assert.match(applicationScript,/data-tab="admissions"/);
});

test('certificate schema and verification support expiry-aware QR status',()=>{const schema=readFileSync('apps/lpk-management/migrations/001_initial.sql','utf8');const server=readFileSync('apps/lpk-management/src/server.js','utf8');assert.match(schema,/expires_on TEXT/);assert.ok(server.includes('certificateColumns.has(\'expires_on\')'));assert.ok(server.includes("date(c.expires_on)>=date('now')"));});
test('competency assessment supports configurable rubric criteria and scored evidence',()=>{const schema=readFileSync('apps/lpk-management/migrations/001_initial.sql','utf8');const server=readFileSync('apps/lpk-management/src/server.js','utf8');assert.match(schema,/CREATE TABLE IF NOT EXISTS competency_rubric_criteria/);assert.match(schema,/CREATE TABLE IF NOT EXISTS practical_assessment_rubric_scores/);assert.ok(server.includes('rubricScores'));});
test('exam question schema and routes support essay/manual grading',()=>{
 const schema=readFileSync('apps/lpk-management/migrations/001_initial.sql','utf8');
 const server=readFileSync('apps/lpk-management/src/server.js','utf8');
 assert.match(schema,/question_type TEXT NOT NULL DEFAULT 'mcq'/);
 assert.match(schema,/answer_text TEXT/);
 assert.match(schema,/awarded_points REAL/);
 assert.ok(server.includes('/grade'));
 assert.ok(server.includes('awaiting_manual_grading'));
});
test('public applicant portal exposes accessible registration and consent controls',()=>{
 const page=readFileSync('apps/lpk-management/public/apply.html','utf8');
 assert.match(page,/<html lang="id">/);
 assert.match(page,/id="applicationForm"/);
 assert.match(page,/id="programId"/);
 assert.match(page,/id="consent" type="checkbox" required/);
 assert.match(page,/api\/public\/applications/);
 assert.match(page,/api\/public\/programs/);
 assert.match(page,/aria-live="polite"/);
});
test('super-admin session dashboard has a guarded revoke control',()=>{
 assert.match(html,/id="sessionAdmin"/);
 assert.match(applicationScript,/api\/admin\/sessions/);
 assert.match(applicationScript,/revokeAdminSession/);
 assert.match(applicationScript,/me\?\.role!=='super_admin'/);
});

test('essay exams can be authored, completed and manually graded from the browser UI',()=>{
 assert.match(html,/name="questionType"/);
 assert.match(html,/id="mcqFields"/);
 assert.match(html,/essayGradeForm/);
 assert.match(applicationScript,/q\.questionType==='essay'/);
 assert.match(applicationScript,/awaiting_manual_grading/);
 assert.match(applicationScript,/api\('\/essay-attempts'\)/);
 assert.match(applicationScript,/api\('\/attempts\/'\+form\.dataset\.attempt\+'\/grade'/);
});

test('role-specific refresh avoids administrator-only dashboard and instructor-only pages are scoped',()=>{
 assert.match(applicationScript,/const d=isAdmin\?await api\('\/dashboard'\)/);
 assert.match(applicationScript,/isInstructor\?Promise\.resolve\(\{items:\[\]\}\):api\('\/exams'\)/);
 assert.match(applicationScript,/const allowed=\['attendance','classes','learning','results'\]/);
 assert.match(applicationScript,/\$\('adminStats'\)\.classList\.toggle\('hidden',!isAdmin\)/);
});

test('administrator browser supports atomic bulk question-bank import',()=>{
 assert.match(html,/id="questionImportForm"/);
 assert.match(html,/id="questionImportExam"/);
 assert.match(applicationScript,/parsed=JSON\.parse\(raw\)/);
 assert.match(applicationScript,/questions\/import/);
});



test('unapproved institution identity is omitted from generated certificates',()=>{
 const server=readFileSync('apps/lpk-management/src/server.js','utf8');
 assert.ok(server.includes("institutionName=identityVerified?setting('institution_name'):''"),'pending identity must not be replaced with a fabricated institution label');
 assert.ok(server.includes("logoData=identityVerified?assetData(setting('logo_key')):''"),'unapproved logo must not appear on certificates');
 assert.ok(server.includes("signatureData=identityVerified?assetData(setting('signature_key')):''"),'unapproved signature must not appear on certificates');
});

test('HTML escaping helper neutralizes hostile participant and applicant text before innerHTML rendering',()=>{
 const start=applicationScript.indexOf('function esc(v){');
 const end=applicationScript.indexOf('function money',start);
 assert.ok(start>=0&&end>start,'shared HTML escaping helper should exist');
 const source=applicationScript.slice(start,end);
 const escapeHtml=new Function('return ('+source+')')();
 const hostile='<img src=x onerror=alert(1)> & "quoted" \'single\'';
 assert.equal(escapeHtml(hostile),'&lt;img src=x onerror=alert(1)&gt; &amp; &quot;quoted&quot; &#39;single&#39;');
 assert.equal(escapeHtml(null),'');
 assert.equal(escapeHtml(0),'0');
});

test('finance UI exposes controlled refund and void actions with server-backed guards',()=>{
 const server=readFileSync('apps/lpk-management/src/server.js','utf8');
 const refundMigration=readFileSync('apps/lpk-management/migrations/002_payment_refunds.sql','utf8');
 assert.match(refundMigration,/CREATE TABLE IF NOT EXISTS payment_refunds/);
 assert.match(refundMigration,/REFERENCES payments\(id\)/);
 assert.match(refundMigration,/CHECK\(amount>0\)/);
 assert.match(server,/migrations\/002_payment_refunds\.sql/);
 assert.match(html,/class="refund-payment"/);
 assert.match(html,/id="refundList"/);
 assert.match(applicationScript,/paymentData\.refunds\.map/);
 assert.match(applicationScript,/ledger\.refunds\.map/);
 assert.match(html,/class="void-invoice"/);
 assert.match(applicationScript,/api\('\/payments\/'\+b\.dataset\.id\+'\/refunds','POST'/);
 assert.match(applicationScript,/api\('\/invoices\/'\+b\.dataset\.id\+'\/void','POST'/);
 assert.match(server,/payment_refunds/);
 assert.match(server,/REFUND_PAYMENT/);
 assert.match(server,/VOID_INVOICE/);
 assert.match(server,/Tagihan dengan pembayaran bersih tidak nol tidak dapat dibatalkan/);
});
