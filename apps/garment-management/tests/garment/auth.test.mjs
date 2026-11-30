import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { spawnSync } from "node:child_process";
import { login, refresh, logout } from "../../src/garment-auth.js";

globalThis.crypto ??= webcrypto;
const secret = "test-only-auth-secret-at-least-32-characters-long";
const encode = (bytes) => Buffer.from(bytes).toString("base64url");

async function passwordHash(password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, 256
  ));
  return "pbkdf2-sha256$310000$" + encode(salt) + "$" + encode(bits);
}

function makeDb(user) {
  const sessions = new Map();
  const attempts = new Map();
  const calls = [];
  const db = {
    sessions, attempts, calls,
    prepare(sql) {
      return { bind(...values) {
        return {
          async all() {
            calls.push({ sql, values, op: "all" });
            if (sql.includes("WHERE lower(u.email)")) return { results: user && user.email.toLowerCase() === values[0] ? [user] : [] };
            return { results: [] };
          },
          async first() {
            calls.push({ sql, values, op: "first" });
            if (sql.includes("FROM auth_login_attempts")) return attempts.get(values[0]) || null;
            if (sql.includes("FROM auth_sessions s JOIN users")) {
              const [hash] = values;
              for (const [id, session] of sessions) {
                if (session.refresh_token_hash === hash) return {
                  id, organization_id: session.organization_id, user_id: session.user_id,
                  expires_at: session.expires_at, revoked_at: session.revoked_at || null,
                  branch_id: user.branch_id, email: user.email, full_name: user.full_name,
                  is_active: user.is_active, organization_active: 1
                };
              }
              return null;
            }
            if (sql.includes("FROM users u JOIN organizations")) {
              return user && user.id === values[1] && user.organization_id === values[0]
                ? { ...user, organization_active: 1 } : null;
            }
            return null;
          },
          async run() {
            calls.push({ sql, values, op: "run" });
            if (sql.includes("INSERT INTO auth_sessions")) {
              const [id, organization_id, user_id, refresh_token_hash, expires_at] = values;
              sessions.set(id, { id, organization_id, user_id, refresh_token_hash, expires_at, revoked_at: null });
              return { success: true, meta: { changes: 1 } };
            }
            if (sql.includes("UPDATE auth_sessions SET refresh_token_hash")) {
              const [newHash, expiresAt, id, oldHash, now] = values;
              const session = sessions.get(id);
              if (!session || session.refresh_token_hash !== oldHash || session.revoked_at || session.expires_at <= now) {
                return { success: true, meta: { changes: 0 } };
              }
              session.refresh_token_hash = newHash; session.expires_at = expiresAt;
              return { success: true, meta: { changes: 1 } };
            }
            if (sql.includes("UPDATE auth_sessions SET revoked_at")) {
              const [hash] = values;
              for (const session of sessions.values()) if (session.refresh_token_hash === hash && !session.revoked_at) {
                session.revoked_at = new Date().toISOString();
              }
              return { success: true, meta: { changes: 1 } };
            }
            if (sql.includes("DELETE FROM auth_login_attempts")) { attempts.delete(values[0]); return { success: true, meta: { changes: 1 } }; }
            if (sql.includes("INSERT INTO auth_login_attempts")) {
              attempts.set(values[0], { failed_count: values[1], window_started_at: values[2], locked_until: values[3] });
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 1 } };
          }
        };
      }};
    }
  };
  return db;
}

function req(path, body) {
  return new Request("https://test.local" + path, {
    method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "192.0.2.1" },
    body: JSON.stringify(body)
  });
}

test("login verifies PBKDF2 password and creates opaque refresh session", async () => {
  const user = { id: "u-1", organization_id: "org-1", branch_id: null, email: "admin@example.test",
    full_name: "Admin", password_hash: await passwordHash("A-very-strong-password-123!"),
    is_active: 1, organization_active: 1, locked_until: null };
  const DB = makeDb(user);
  const response = await login(req("/api/v1/auth/login", { email: user.email, password: "A-very-strong-password-123!" }), { DB, AUTH_SECRET: secret });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.token_type, "Bearer");
  assert.ok(body.access_token.split(".").length === 3);
  assert.equal(body.refresh_token.length, 43);
  assert.equal(DB.sessions.size, 1);
  assert.notEqual([...DB.sessions.values()][0].refresh_token_hash, body.refresh_token);
});

test("login rejects incorrect password without issuing a session", async () => {
  const user = { id: "u-1", organization_id: "org-1", branch_id: null, email: "admin@example.test",
    full_name: "Admin", password_hash: await passwordHash("A-very-strong-password-123!"),
    is_active: 1, organization_active: 1, locked_until: null };
  const DB = makeDb(user);
  const response = await login(req("/api/v1/auth/login", { email: user.email, password: "wrong-password" }), { DB, AUTH_SECRET: secret });
  assert.equal(response.status, 401);
  assert.equal(DB.sessions.size, 0);
  assert.equal(DB.attempts.size, 1);
});

test("refresh rotates the token and rejects replay of the previous token", async () => {
  const user = { id: "u-1", organization_id: "org-1", branch_id: null, email: "admin@example.test",
    full_name: "Admin", password_hash: await passwordHash("unused"), is_active: 1, organization_active: 1, locked_until: null };
  const DB = makeDb(user);
  const loginResponse = await login(req("/api/v1/auth/login", { email: user.email, password: "unused" }), { DB, AUTH_SECRET: secret });
  const loggedIn = await loginResponse.json();
  const refreshed = await refresh(req("/api/v1/auth/refresh", { refresh_token: loggedIn.refresh_token }), { DB, AUTH_SECRET: secret });
  assert.equal(refreshed.status, 200);
  const next = await refreshed.json();
  assert.notEqual(next.refresh_token, loggedIn.refresh_token);
  const replay = await refresh(req("/api/v1/auth/refresh", { refresh_token: loggedIn.refresh_token }), { DB, AUTH_SECRET: secret });
  assert.equal(replay.status, 401);
});

test("logout revokes refresh token", async () => {
  const user = { id: "u-1", organization_id: "org-1", branch_id: null, email: "admin@example.test",
    full_name: "Admin", password_hash: await passwordHash("unused"), is_active: 1, organization_active: 1, locked_until: null };
  const DB = makeDb(user);
  const loggedIn = await (await login(req("/api/v1/auth/login", { email: user.email, password: "unused" }), { DB, AUTH_SECRET: secret })).json();
  const response = await logout(req("/api/v1/auth/logout", { refresh_token: loggedIn.refresh_token }), { DB });
  assert.equal(response.status, 200);
  const replay = await refresh(req("/api/v1/auth/refresh", { refresh_token: loggedIn.refresh_token }), { DB, AUTH_SECRET: secret });
  assert.equal(replay.status, 401);
});

test("five failed logins lock the email/IP key for fifteen minutes", async () => {
  const user = { id: "u-1", organization_id: "org-1", branch_id: null, email: "admin@example.test",
    full_name: "Admin", password_hash: await passwordHash("A-very-strong-password-123!"),
    is_active: 1, organization_active: 1, locked_until: null };
  const DB = makeDb(user);
  for (let i = 0; i < 5; i++) {
    const response = await login(req("/api/v1/auth/login", { email: user.email, password: "wrong-password" }), { DB, AUTH_SECRET: secret });
    assert.equal(response.status, 401);
  }
  const blocked = await login(req("/api/v1/auth/login", { email: user.email, password: "A-very-strong-password-123!" }), { DB, AUTH_SECRET: secret });
  assert.equal(blocked.status, 429);
  assert.equal(DB.sessions.size, 0);
});

test("password provisioning utility emits a valid PBKDF2 hash from stdin", async () => {
  const password = "Utility-test-password-2026!";
  const result = spawnSync(process.execPath, ["apps/garment-management/scripts/hash-garment-password.mjs"], {
    input: password, encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  const parts = result.stdout.trim().split("$");
  assert.equal(parts[0], "pbkdf2-sha256");
  assert.equal(Number(parts[1]), 310000);
  const salt = Buffer.from(parts[2], "base64url");
  const expected = Buffer.from(parts[3], "base64url");
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const actual = Buffer.from(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, 256
  ));
  assert.deepEqual(actual, expected);
});
