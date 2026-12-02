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
