import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync('apps/lpk-management/public/index.html','utf8');

test('institution identity controls stay blank and pending until formal approval',()=>{
  assert.match(html,/<input name="institutionName" maxlength="180"(?![^>]*\\bvalue=)[^>]*>/,'institution name must not be prefilled');
  assert.match(html,/<input name="address" maxlength="500"(?![^>]*\\bvalue=)[^>]*>/,'institution address must not be prefilled');
  assert.match(html,/<input name="directorName" maxlength="160"(?![^>]*\\bvalue=)[^>]*>/,'signatory name must not be prefilled');
  assert.match(html,/<input name="directorTitle" maxlength="160"(?![^>]*\\bvalue=)[^>]*>/,'signatory title must not be prefilled');
  assert.match(html,/<input name="logo" type="file"[^>]*>/,'logo upload must be optional and empty initially');
  assert.match(html,/<input name="signature" type="file"[^>]*>/,'signature upload must be optional and empty initially');
  assert.match(html,/<select name="officialIdentityStatus">\\s*<option value="pending">Menunggu pengesahan<\\/option>\\s*<option value="verified">Disahkan/,'pending must be the default identity status');
  assert.match(html,/Identitas resmi berstatus menunggu pengesahan/,'the interface must explain the approval gate');
});
