import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
test("University core migration creates institution-scoped academic and finance schema", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  db.exec(await readFile(resolve(root, "migrations/0001_core.sql"), "utf8"));
  db.exec(await readFile(resolve(root, "seeders/0001_permissions.sql"), "utf8"));
  const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name));
  for (const name of ["institutions","campuses","faculties","departments","programs","academic_years","semesters","users","roles","role_permissions","applicants","students","courses","course_offerings","enrollments","class_sessions","attendance","assessments","grades","invoices","payments","payment_allocations","audit_logs"]) assert.ok(tables.has(name), "missing table "+name);
  assert.ok(db.prepare("SELECT COUNT(*) AS n FROM permissions").get().n >= 20);
  db.close();
});
