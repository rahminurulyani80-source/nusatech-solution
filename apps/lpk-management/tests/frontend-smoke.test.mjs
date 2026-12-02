import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const html=readFileSync('apps/lpk-management/public/index.html','utf8');
test('LPK dashboard inline JavaScript parses',()=>{
 const scripts=[...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];
 assert.ok(scripts.length>0,'inline application script should exist');
 assert.doesNotThrow(()=>new Script(scripts.at(-1)[1]),'inline application script should parse');
});
