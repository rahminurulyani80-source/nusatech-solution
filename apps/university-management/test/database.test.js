import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('database initialization applies ordered migrations and permission seed', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'university-test-'));
  const dbPath = join(dir, 'test.sqlite');
  try {
    const run = spawnSync(process.execPath, ['scripts/init-db.js'], {
      cwd: new URL('..', import.meta.url),
      env: { ...process.env, UNIVERSITY_DB_PATH: dbPath },
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const Database = (await import('better-sqlite3')).default;
    const db = new Database(dbPath);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM schema_migrations").get().n, 3);
    assert.ok(db.prepare("SELECT COUNT(*) AS n FROM permissions").get().n >= 10);
    assert.equal(db.pragma('foreign_keys', { simple: true }), 1);
    db.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
