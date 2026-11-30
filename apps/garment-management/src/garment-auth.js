const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;
const PBKDF2_ITERATIONS = 310000;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer" }
});

const encode = (bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
const decode = (value) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};
const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return encode(bytes);
};
const sha256 = async (value) => encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));

async function signAccessToken(claims, secret) {
  const header = encode(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = encode(new TextEncoder().encode(JSON.stringify(claims)));
  const data = header + "." + payload;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = encode(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))));
  return data + "." + signature;
}

async function verifyAccessToken(token, secret) {
  if (!secret || typeof token !== "string" || token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signaturePart] = parts;
  try {
    const header = JSON.parse(new TextDecoder().decode(decode(headerPart)));
    const claims = JSON.parse(new TextDecoder().decode(decode(payloadPart)));
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("HMAC", key, decode(signaturePart),
      new TextEncoder().encode(headerPart + "." + payloadPart));
    const now = Math.floor(Date.now() / 1000);
    if (!valid || typeof claims.sub !== "string" || typeof claims.organization_id !== "string" ||
        !claims.organization_id || !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
        !Number.isSafeInteger(claims.iat) || claims.iat > now + 60 ||
        claims.exp - claims.iat > ACCESS_TTL_SECONDS + 5) return null;
    return claims;
  } catch {
    return null;
  }
}

async function verifyPassword(password, stored) {
  if (typeof password !== "string" || password.length < 1 || password.length > 256 ||
      typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isSafeInteger(iterations) || iterations < 100000 || iterations > 1000000) return false;
  let salt, expected;
  try { salt = decode(parts[2]); expected = decode(parts[3]); } catch { return false; }
  if (salt.length < 16 || expected.length !== 32) return false;
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" }, material, expected.length * 8
  ));
  if (bits.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i];
  return diff === 0;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, material, 256
  ));
  return "pbkdf2-sha256$" + PBKDF2_ITERATIONS + "$" + encode(salt) + "$" + encode(bits);
}

async function loadPermissions(db, organizationId, userId) {
  const result = await db.prepare(
    "SELECT DISTINCT rp.permission_code FROM user_roles ur JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id JOIN permissions p ON p.code = rp.permission_code WHERE ur.organization_id = ? AND ur.user_id = ? ORDER BY rp.permission_code"
  ).bind(organizationId, userId).all();
  return (result.results || []).map((row) => row.permission_code);
}

async function loadActiveUser(db, organizationId, userId) {
  return db.prepare(
    "SELECT u.id, u.organization_id, u.branch_id, u.email, u.full_name, u.password_hash, u.password_change_required, u.auth_token_version, u.is_active, u.locked_until, o.is_active AS organization_active FROM users u JOIN organizations o ON o.id = u.organization_id WHERE u.organization_id = ? AND u.id = ? LIMIT 1"
  ).bind(organizationId, userId).first();
}

async function issueAccessToken(env, user) {
  const now = Math.floor(Date.now() / 1000);
  return signAccessToken({
    sub: user.id, organization_id: user.organization_id, branch_id: user.branch_id || null,
    iat: now, exp: now + ACCESS_TTL_SECONDS, ver: Number(user.auth_token_version || 0)
  }, env.AUTH_SECRET);
}

async function issueTokens(db, env, user) {
  const now = Math.floor(Date.now() / 1000);
  const accessToken = await issueAccessToken(env, user);
  const refreshToken = randomToken();
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date((now + REFRESH_TTL_SECONDS) * 1000).toISOString();
  await db.prepare(
    "INSERT INTO auth_sessions (id, organization_id, user_id, refresh_token_hash, expires_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(sessionId, user.organization_id, user.id, await sha256(refreshToken), expiresAt).run();
  return {
    access_token: accessToken, token_type: "Bearer", expires_in: ACCESS_TTL_SECONDS,
    refresh_token: refreshToken, refresh_expires_at: expiresAt,
    user: { id: user.id, email: user.email, full_name: user.full_name, organization_id: user.organization_id, password_change_required: Number(user.password_change_required || 0) === 1 }
  };
}

async function recordFailedLogin(db, attemptKey) {
  const now = new Date();
  const windowStart = new Date(now.getTime() - 15 * 60 * 1000).toISOString();
  const existing = await db.prepare(
    "SELECT failed_count, window_started_at, locked_until FROM auth_login_attempts WHERE attempt_key = ?"
  ).bind(attemptKey).first();
  let count = 1;
  let started = now.toISOString();
  if (existing && existing.window_started_at > windowStart) {
    count = Number(existing.failed_count) + 1;
    started = existing.window_started_at;
  }
  const lockedUntil = count >= 5 ? new Date(now.getTime() + 15 * 60 * 1000).toISOString() : null;
  await db.prepare(
    "INSERT INTO auth_login_attempts (attempt_key, failed_count, window_started_at, locked_until) VALUES (?, ?, ?, ?) ON CONFLICT(attempt_key) DO UPDATE SET failed_count = excluded.failed_count, window_started_at = excluded.window_started_at, locked_until = excluded.locked_until"
  ).bind(attemptKey, count, started, lockedUntil).run();
}

export async function authenticate(request, env, permission) {
  if (!env.DB || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
    return { error: json({ error: "service_not_configured" }, 503) };
  }
  const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get("authorization") || "");
  const claims = match && await verifyAccessToken(match[1], env.AUTH_SECRET);
  if (!claims) return { error: json({ error: "unauthorized" }, 401) };
  const user = await loadActiveUser(env.DB, claims.organization_id, claims.sub);
  if (!user || user.is_active !== 1 || user.organization_active !== 1) {
    return { error: json({ error: "unauthorized" }, 401) };
  }
  if (Number(claims.ver ?? 0) !== Number(user.auth_token_version || 0)) return { error: json({ error: "unauthorized" }, 401) };
  if (Number(user.password_change_required || 0) === 1 &&
      new URL(request.url).pathname !== "/api/v1/auth/password/change") {
    return { error: json({ error: "password_change_required" }, 403) };
  }
  const permissions = await loadPermissions(env.DB, claims.organization_id, claims.sub);
  if (!permissions.includes(permission)) return { error: json({ error: "forbidden" }, 403) };
  return { claims: { ...claims, branch_id: user.branch_id }, user, permissions };
}

export async function login(request, env) {
  if (!env.DB || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32) return json({ error: "service_not_configured" }, 503);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.email !== "string" || body.email.length > 254 ||
      typeof body.password !== "string" || body.password.length > 256) {
    return json({ error: "invalid_credentials" }, 401);
  }
  const email = body.email.trim().toLowerCase();
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const attemptKey = await sha256(email + "|" + ip);
  const attempt = await env.DB.prepare(
    "SELECT failed_count, window_started_at, locked_until FROM auth_login_attempts WHERE attempt_key = ?"
  ).bind(attemptKey).first();
  if (attempt?.locked_until && attempt.locked_until > new Date().toISOString()) {
    return json({ error: "too_many_attempts", retry_after: attempt.locked_until }, 429);
  }
  const user = await env.DB.prepare(
    "SELECT u.id, u.organization_id, u.branch_id, u.email, u.full_name, u.password_hash, u.password_change_required, u.auth_token_version, u.is_active, u.locked_until, o.is_active AS organization_active FROM users u JOIN organizations o ON o.id = u.organization_id WHERE lower(u.email) = ? LIMIT 2"
  ).bind(email).all();
  const match = user.results?.length === 1 ? user.results[0] : null;
  const valid = match && match.is_active === 1 && match.organization_active === 1 &&
    (!match.locked_until || match.locked_until <= new Date().toISOString()) &&
    await verifyPassword(body.password, match.password_hash);
  if (!valid) {
    await recordFailedLogin(env.DB, attemptKey);
    return json({ error: "invalid_credentials" }, 401);
  }
  await env.DB.prepare("DELETE FROM auth_login_attempts WHERE attempt_key = ?").bind(attemptKey).run();
  const tokens = await issueTokens(env.DB, env, match);
  return json(tokens);
}

export async function refresh(request, env) {
  if (!env.DB || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32) return json({ error: "service_not_configured" }, 503);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.refresh_token !== "string" || body.refresh_token.length < 40 || body.refresh_token.length > 128) {
    return json({ error: "invalid_refresh_token" }, 401);
  }
  const hash = await sha256(body.refresh_token);
  const session = await env.DB.prepare(
    "SELECT s.id, s.organization_id, s.user_id, s.expires_at, s.revoked_at, u.id AS active_user_id, u.branch_id, u.email, u.full_name, u.password_change_required, u.auth_token_version, u.is_active, o.is_active AS organization_active FROM auth_sessions s JOIN users u ON u.organization_id = s.organization_id AND u.id = s.user_id JOIN organizations o ON o.id = u.organization_id WHERE s.refresh_token_hash = ? LIMIT 1"
  ).bind(hash).first();
  if (!session || session.revoked_at || session.expires_at <= new Date().toISOString() ||
      session.is_active !== 1 || session.organization_active !== 1) {
    return json({ error: "invalid_refresh_token" }, 401);
  }
  const user = { id: session.user_id, organization_id: session.organization_id, branch_id: session.branch_id,
    email: session.email, full_name: session.full_name, password_change_required: Number(session.password_change_required || 0), auth_token_version: Number(session.auth_token_version || 0) };
  const newRefreshToken = randomToken();
  const newExpiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000).toISOString();
  try {
    const rotated = await env.DB.prepare(
      "UPDATE auth_sessions SET refresh_token_hash = ?, expires_at = ?, last_used_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ? AND refresh_token_hash = ? AND revoked_at IS NULL AND expires_at > ?"
    ).bind(await sha256(newRefreshToken), newExpiresAt, session.id, hash, new Date().toISOString()).run();
    if (rotated.meta?.changes !== 1) return json({ error: "invalid_refresh_token" }, 401);
    return json({
      access_token: await issueAccessToken(env, user), token_type: "Bearer",
      expires_in: ACCESS_TTL_SECONDS, refresh_token: newRefreshToken,
      refresh_expires_at: newExpiresAt,
      user: { id: user.id, email: user.email, full_name: user.full_name, organization_id: user.organization_id }
    });
  } catch {
    return json({ error: "refresh_failed" }, 401);
  }
}

export async function changePassword(request, env) {
  if (!env.DB || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32) return json({ error: "service_not_configured" }, 503);
  const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get("authorization") || "");
  const claims = match && await verifyAccessToken(match[1], env.AUTH_SECRET);
  if (!claims) return json({ error: "unauthorized" }, 401);
  const user = await loadActiveUser(env.DB, claims.organization_id, claims.sub);
  if (!user || user.is_active !== 1 || user.organization_active !== 1 || Number(claims.ver ?? 0) !== Number(user.auth_token_version || 0)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.current_password !== "string" ||
      typeof body.new_password !== "string" || body.new_password.length < 12 ||
      body.new_password.length > 256 || body.new_password === body.current_password) {
    return json({ error: "invalid_password_change", message: "Password baru harus 12–256 karakter dan berbeda dari password lama." }, 422);
  }
  if (!await verifyPassword(body.current_password, user.password_hash)) {
    return json({ error: "invalid_current_password" }, 401);
  }
  const passwordHash = await hashPassword(body.new_password);
  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE users SET password_hash = ?, password_change_required = 0, auth_token_version = auth_token_version + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND id = ? AND is_active = 1"
    ).bind(passwordHash, claims.organization_id, claims.sub),
    env.DB.prepare(
      "UPDATE auth_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND user_id = ? AND revoked_at IS NULL"
    ).bind(claims.organization_id, claims.sub),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'USER_PASSWORD_CHANGED', 'user', ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE organization_id = ? AND id = ? AND password_hash = ? AND password_change_required = 0)"
    ).bind(crypto.randomUUID(), claims.organization_id, user.branch_id || null, claims.sub, claims.sub,
      JSON.stringify({ password_change_required: true }), JSON.stringify({ password_change_required: false }),
      crypto.randomUUID(), claims.organization_id, claims.sub, passwordHash)
  ]);
  if (Number(results?.[0]?.meta?.changes || 0) !== 1) return json({ error: "password_change_conflict" }, 409);
  const updatedUser = { ...user, password_hash: passwordHash, password_change_required: 0, auth_token_version: Number(user.auth_token_version || 0) + 1 };
  return json(await issueTokens(env.DB, env, updatedUser));
}

export async function logout(request, env) {
  if (!env.DB) return json({ error: "service_not_configured" }, 503);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.refresh_token !== "string") return json({ error: "invalid_request" }, 422);
  const hash = await sha256(body.refresh_token);
  await env.DB.prepare(
    "UPDATE auth_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE refresh_token_hash = ? AND revoked_at IS NULL"
  ).bind(hash).run();
  return json({ success: true });
}
