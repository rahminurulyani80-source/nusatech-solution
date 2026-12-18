import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('public applicant page exposes OTP verification and application status lookup',()=>{
 const html=readFileSync('apps/lpk-management/public/apply.html','utf8');
 assert.match(html,/id="requestOtp"/);
 assert.match(html,/id="verifyEmail"/);
 assert.match(html,/id="verifyPhone"/);
 assert.match(html,/id="statusForm"/);
 assert.match(html,/api\/public\/application-status/);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new vm.Script(scripts[0][1]),'public applicant JavaScript must parse');
});

test('finance officer UI is scoped to billing and finance workflows',()=>{
 const html=readFileSync('apps/lpk-management/public/index.html','utf8');
 assert.match(html,/finance_officer/);
 assert.ok(html.includes("api('/finance/participants')"));
 assert.match(html,/financeReportForm/);
});

test('login page exposes secure password recovery controls',()=>{
 const html=readFileSync('apps/lpk-management/public/index.html','utf8');
 assert.match(html,/passwordResetRequestForm/);
 assert.match(html,/passwordResetConfirmForm/);
 assert.ok(html.includes('/api/public/password-reset/request'));
 assert.ok(html.includes('/api/public/password-reset/confirm'));
});

test('exam administration exposes attempt and remedial policy fields',()=>{
 const html=readFileSync('apps/lpk-management/public/index.html','utf8');
 assert.match(html,/name="maxAttempts"/);
 assert.match(html,/name="retakeDelayMinutes"/);
});
