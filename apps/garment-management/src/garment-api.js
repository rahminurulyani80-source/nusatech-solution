import { authenticate, login, refresh, logout, changePassword } from "./garment-auth.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer" }
});

function validText(value, max = 160) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

function validEmail(value) {
  return typeof value === "string" && value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function requestId() {
  return crypto.randomUUID();
}

async function hashUserPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, 256
  ));
  const toBase64Url = bytes => {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  };
  return "pbkdf2-sha256$310000$" + toBase64Url(salt) + "$" + toBase64Url(bits);
}

async function createOrganizationUser(request, env, claims, actorPermissions) {
  const body = await request.json().catch(() => null);
  if (!body || !validEmail(body.email) || !validText(body.full_name, 160) ||
      typeof body.password !== "string" || body.password.length < 12 || body.password.length > 256 ||
      !validText(body.role_id, 64)) {
    return json({ error: "invalid_user_input", message: "Email, nama, role, dan password 12-256 karakter wajib diisi." }, 422);
  }
  const email = body.email.trim().toLowerCase();
  const role = await env.DB.prepare(
    "SELECT id FROM roles WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, body.role_id).first();
  if (!role) return json({ error: "role_not_found" }, 404);

  const rolePermissions = await env.DB.prepare(
    "SELECT permission_code FROM role_permissions WHERE organization_id = ? AND role_id = ?"
  ).bind(claims.organization_id, body.role_id).all();
  const allowed = new Set(actorPermissions || []);
  const requested = (rolePermissions.results || []).map(row => row.permission_code);
  if (requested.some(permission => !allowed.has(permission))) {
    return json({ error: "role_assignment_forbidden" }, 403);
  }

  const duplicate = await env.DB.prepare(
    "SELECT id FROM users WHERE organization_id = ? AND email = ? LIMIT 1"
  ).bind(claims.organization_id, email).first();
  if (duplicate) return json({ error: "email_already_exists" }, 409);

  const branchId = body.branch_id || null;
  if (branchId) {
    const branch = await env.DB.prepare(
      "SELECT id FROM branches WHERE organization_id = ? AND id = ? AND is_active = 1 LIMIT 1"
    ).bind(claims.organization_id, branchId).first();
    if (!branch) return json({ error: "branch_not_found" }, 404);
  }

  const userId = requestId();
  const auditId = requestId();
  const requestKey = requestId();
  const passwordHash = await hashUserPassword(body.password);
  const statements = [
    env.DB.prepare(
      "INSERT INTO users (id, organization_id, branch_id, email, full_name, password_hash, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)"
    ).bind(userId, claims.organization_id, branchId, email, body.full_name.trim(), passwordHash),
    env.DB.prepare(
      "INSERT INTO user_roles (organization_id, user_id, role_id) VALUES (?, ?, ?)"
    ).bind(claims.organization_id, userId, body.role_id),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) VALUES (?, ?, ?, ?, 'USER_CREATED', 'user', ?, NULL, ?, ?)"
    ).bind(auditId, claims.organization_id, claims.branch_id || null, claims.sub, userId,
      JSON.stringify({ email, full_name: body.full_name.trim(), role_id: body.role_id, is_active: true }), requestKey)
  ];
  await env.DB.batch(statements);
  return json({ data: { id: userId, email, full_name: body.full_name.trim(), role_id: body.role_id, is_active: true } }, 201);
}

async function updateOrganizationUserProfile(request, env, claims, targetId) {
  const body = await request.json().catch(() => null);
  if (!body || !validEmail(body.email) || !validText(body.full_name, 160) ||
      (body.branch_id != null && typeof body.branch_id !== "string")) {
    return json({ error: "invalid_user_profile", message: "Nama dan email wajib valid." }, 422);
  }
  const email = body.email.trim().toLowerCase();
  const fullName = body.full_name.trim();
  const before = await env.DB.prepare(
    "SELECT id, email, full_name, branch_id FROM users WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, targetId).first();
  if (!before) return json({ error: "user_not_found" }, 404);
  if (email !== before.email.toLowerCase()) {
    const duplicate = await env.DB.prepare(
      "SELECT id FROM users WHERE organization_id = ? AND email = ? AND id <> ? LIMIT 1"
    ).bind(claims.organization_id, email, targetId).first();
    if (duplicate) return json({ error: "email_already_exists" }, 409);
  }
  const branchId = Object.prototype.hasOwnProperty.call(body, "branch_id") ? (body.branch_id || null) : before.branch_id;
  if (branchId) {
    const branch = await env.DB.prepare(
      "SELECT id FROM branches WHERE organization_id = ? AND id = ? AND is_active = 1 LIMIT 1"
    ).bind(claims.organization_id, branchId).first();
    if (!branch) return json({ error: "branch_not_found" }, 404);
  }
  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE users SET email = ?, full_name = ?, branch_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND id = ?"
    ).bind(email, fullName, branchId, claims.organization_id, targetId),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'USER_PROFILE_UPDATED', 'user', ?, ?, ?, ? WHERE changes() = 1"
    ).bind(requestId(), claims.organization_id, claims.branch_id || null, claims.sub, targetId,
      JSON.stringify({ email: before.email, full_name: before.full_name, branch_id: before.branch_id }),
      JSON.stringify({ email, full_name: fullName, branch_id: branchId }), requestId())
  ]);
  if (Number(results?.[0]?.meta?.changes || 0) !== 1) return json({ error: "user_update_conflict" }, 409);
  return json({ data: { id: targetId, email, full_name: fullName, branch_id: branchId } });
}

async function updateOrganizationUserRoles(request, env, claims, actorPermissions, targetId) {
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.role_ids) || body.role_ids.length < 1 ||
      body.role_ids.length > 20 || body.role_ids.some(id => !validText(id, 64)) ||
      new Set(body.role_ids).size !== body.role_ids.length) {
    return json({ error: "invalid_user_roles", message: "Pilih 1 sampai 20 peran yang unik." }, 422);
  }
  const target = await env.DB.prepare(
    "SELECT id, email, full_name, is_active FROM users WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, targetId).first();
  if (!target) return json({ error: "user_not_found" }, 404);

  const placeholders = body.role_ids.map(() => "?").join(",");
  const roleRows = await env.DB.prepare(
    "SELECT id FROM roles WHERE organization_id = ? AND id IN (${placeholders})"
  ).bind(claims.organization_id, ...body.role_ids).all();
  const validRoleIds = new Set((roleRows.results || []).map(row => row.id));
  if (validRoleIds.size !== body.role_ids.length) return json({ error: "role_not_found" }, 404);

  const requestedPermissions = await env.DB.prepare(
    "SELECT DISTINCT rp.permission_code FROM role_permissions rp WHERE rp.organization_id = ? AND rp.role_id IN (${placeholders})"
  ).bind(claims.organization_id, ...body.role_ids).all();
  const requested = (requestedPermissions.results || []).map(row => row.permission_code);
  const allowed = new Set(actorPermissions || []);
  if (requested.some(permission => !allowed.has(permission))) {
    return json({ error: "role_assignment_forbidden" }, 403);
  }

  const currentRoles = await env.DB.prepare(
    "SELECT role_id FROM user_roles WHERE organization_id = ? AND user_id = ? ORDER BY role_id"
  ).bind(claims.organization_id, targetId).all();
  const currentRoleIds = (currentRoles.results || []).map(row => row.role_id).sort();
  const currentAdmin = await env.DB.prepare(
    "SELECT EXISTS (SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id WHERE ur.organization_id = ? AND ur.user_id = ? AND rp.permission_code = 'garment:users:manage') AS can_manage_users"
  ).bind(claims.organization_id, targetId).first();
  const nextIsAdmin = requested.includes("garment:users:manage");
  if (target.is_active === 1 && Number(currentAdmin?.can_manage_users || 0) === 1 && !nextIsAdmin) {
    const activeAdmins = await env.DB.prepare(
      "SELECT COUNT(DISTINCT u.id) AS total FROM users u JOIN user_roles ur ON ur.organization_id = u.organization_id AND ur.user_id = u.id JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id WHERE u.organization_id = ? AND u.is_active = 1 AND rp.permission_code = 'garment:users:manage'"
    ).bind(claims.organization_id).first();
    if (Number(activeAdmins?.total || 0) <= 1) {
      return json({ error: "last_active_administrator", message: "Peran ini akan menghapus administrator aktif terakhir." }, 409);
    }
  }

  const nextRoleIds = [...body.role_ids].sort();
  const statements = [
    env.DB.prepare(
      "DELETE FROM user_roles WHERE organization_id = ? AND user_id = ? AND (? = 0 OR NOT EXISTS (SELECT 1 FROM users u WHERE u.organization_id = ? AND u.id = ? AND u.is_active = 1) OR NOT EXISTS (SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id WHERE ur.organization_id = ? AND ur.user_id = ? AND rp.permission_code = 'garment:users:manage') OR (SELECT COUNT(DISTINCT u.id) FROM users u JOIN user_roles ur ON ur.organization_id = u.organization_id AND ur.user_id = u.id JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id WHERE u.organization_id = ? AND u.is_active = 1 AND rp.permission_code = 'garment:users:manage') > 1)"
    ).bind(claims.organization_id, targetId, nextIsAdmin ? 0 : 1,
      claims.organization_id, targetId, claims.organization_id, targetId, claims.organization_id),
    ...nextRoleIds.map(roleId => env.DB.prepare(
      "INSERT INTO user_roles (organization_id, user_id, role_id) SELECT ?, ?, ? WHERE changes() > 0"
    ).bind(claims.organization_id, targetId, roleId)),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'USER_ROLES_UPDATED', 'user', ?, ?, ?, ? WHERE changes() > 0"
    ).bind(requestId(), claims.organization_id, claims.branch_id || null, claims.sub, targetId,
      JSON.stringify({ role_ids: currentRoleIds }), JSON.stringify({ role_ids: nextRoleIds }), requestId())
  ];
  const results = await env.DB.batch(statements);
  if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
    return json({ error: "last_active_administrator", message: "Perubahan peran dibatalkan agar administrator aktif terakhir tetap tersedia." }, 409);
  }
  return json({ data: { id: targetId, role_ids: nextRoleIds } });
}

async function resetOrganizationUserPassword(env, claims, targetId) {
  const target = await env.DB.prepare(
    "SELECT id, email, full_name, is_active FROM users WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, targetId).first();
  if (!target || target.is_active !== 1) return json({ error: "active_user_not_found" }, 404);

  const randomBytes = crypto.getRandomValues(new Uint8Array(24));
  const temporaryPassword = Array.from(randomBytes, byte => byte.toString(16).padStart(2, "0")).join("");
  const passwordHash = await hashUserPassword(temporaryPassword);
  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE users SET password_hash = ?, password_change_required = 1, auth_token_version = auth_token_version + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND id = ? AND is_active = 1"
    ).bind(passwordHash, claims.organization_id, targetId),
    env.DB.prepare(
      "UPDATE auth_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND user_id = ? AND revoked_at IS NULL"
    ).bind(claims.organization_id, targetId),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'USER_PASSWORD_RESET', 'user', ?, NULL, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE organization_id = ? AND id = ? AND password_hash = ? AND password_change_required = 1)"
    ).bind(requestId(), claims.organization_id, claims.branch_id || null, claims.sub, targetId,
      JSON.stringify({ password_reset: true, password_change_required: true }), requestId(),
      claims.organization_id, targetId, passwordHash)
  ]);
  if (Number(results?.[0]?.meta?.changes || 0) !== 1) return json({ error: "password_reset_conflict" }, 409);
  return json({ data: { id: targetId, temporary_password: temporaryPassword, must_change_password: true } });
}

async function updateOrganizationUserStatus(request, env, claims) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.is_active !== "boolean") return json({ error: "invalid_user_status" }, 422);
  const targetId = new URL(request.url).pathname.split("/").filter(Boolean).at(-2);
  if (!targetId || targetId.length > 64) return json({ error: "invalid_user_id" }, 400);
  if (targetId === claims.sub && body.is_active === false) return json({ error: "cannot_disable_self" }, 409);
  const target = await env.DB.prepare("SELECT u.id, u.email, u.full_name, u.is_active, EXISTS (SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id WHERE ur.organization_id = u.organization_id AND ur.user_id = u.id AND rp.permission_code = 'garment:users:manage') AS can_manage_users FROM users u WHERE u.organization_id = ? AND u.id = ? LIMIT 1").bind(claims.organization_id, targetId).first();
  if (!target) return json({ error: "user_not_found" }, 404);
  const nextActive = body.is_active ? 1 : 0;
  if (target.is_active === nextActive) return json({ data: { id: target.id, is_active: Boolean(nextActive), unchanged: true } });
  if (nextActive === 0 && target.can_manage_users) {
    const admins = await env.DB.prepare("SELECT COUNT(DISTINCT u.id) AS total FROM users u JOIN user_roles ur ON ur.organization_id = u.organization_id AND ur.user_id = u.id JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id WHERE u.organization_id = ? AND u.is_active = 1 AND rp.permission_code = 'garment:users:manage'").bind(claims.organization_id).first();
    if (Number(admins && admins.total || 0) <= 1) return json({ error: "last_active_administrator", message: "Pengguna ini adalah administrator aktif terakhir dan tidak dapat dinonaktifkan." }, 409);
  }
  const auditId = requestId(); const requestKey = requestId();
  const statements = [
    env.DB.prepare("UPDATE users SET is_active = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND id = ? AND is_active = ? AND (? = 1 OR (? = 0 AND ? = 0) OR EXISTS (SELECT 1 FROM users u JOIN user_roles ur ON ur.organization_id = u.organization_id AND ur.user_id = u.id JOIN role_permissions rp ON rp.organization_id = ur.organization_id AND rp.role_id = ur.role_id WHERE u.organization_id = ? AND u.is_active = 1 AND rp.permission_code = 'garment:users:manage' GROUP BY u.organization_id HAVING COUNT(DISTINCT u.id) > 1))").bind(nextActive, claims.organization_id, targetId, target.is_active, nextActive, nextActive, target.can_manage_users ? 1 : 0, claims.organization_id),
    env.DB.prepare("INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, ?, 'user', ?, ?, ?, ? WHERE changes() > 0").bind(auditId, claims.organization_id, claims.branch_id || null, claims.sub, nextActive ? "USER_ACTIVATED" : "USER_DEACTIVATED", targetId, JSON.stringify({ email: target.email, is_active: Boolean(target.is_active) }), JSON.stringify({ email: target.email, is_active: Boolean(nextActive) }), requestKey)
  ];
  const results = await env.DB.batch(statements);
  const changed = Number(results && results[0] && results[0].meta && results[0].meta.changes || 0);
  if (!changed) return json({ error: "last_active_administrator", message: "Status tidak berubah; periksa kembali administrator aktif." }, 409);
  return json({ data: { id: target.id, is_active: Boolean(nextActive) } });
}
async function listOrganizationUsers(request, env, claims) {
  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get("limit") || 100);
  const limit = Number.isSafeInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 200) : 100;
  const result = await env.DB.prepare(
    "SELECT u.id, u.email, u.full_name, u.branch_id, u.is_active, u.last_login_at, u.created_at, GROUP_CONCAT(DISTINCT r.code) AS role_codes, GROUP_CONCAT(DISTINCT r.name) AS role_names, GROUP_CONCAT(DISTINCT ur.role_id) AS role_ids FROM users u LEFT JOIN user_roles ur ON ur.organization_id = u.organization_id AND ur.user_id = u.id LEFT JOIN roles r ON r.organization_id = ur.organization_id AND r.id = ur.role_id WHERE u.organization_id = ? GROUP BY u.id ORDER BY u.full_name LIMIT ?"
  ).bind(claims.organization_id, limit).all();
  return json({ data: result.results || [] });
}

async function listOrganizationRoles(request, env, claims) {
  const result = await env.DB.prepare(
    "SELECT r.id, r.code, r.name, r.is_system, COUNT(DISTINCT ur.user_id) AS user_count, GROUP_CONCAT(DISTINCT rp.permission_code) AS permission_codes FROM roles r LEFT JOIN user_roles ur ON ur.organization_id = r.organization_id AND ur.role_id = r.id LEFT JOIN role_permissions rp ON rp.organization_id = r.organization_id AND rp.role_id = r.id WHERE r.organization_id = ? GROUP BY r.id ORDER BY r.is_system DESC, r.name"
  ).bind(claims.organization_id).all();
  return json({ data: result.results || [] });
}

async function listBuyers(request, env, claims) {
  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get("limit") || 50);
  const limit = Number.isSafeInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 50;
  const result = await env.DB.prepare(
    "SELECT id, code, name, email, phone, is_active, created_at FROM buyers WHERE organization_id = ? ORDER BY name LIMIT ?"
  ).bind(claims.organization_id, limit).all();
  return json({ data: result.results || [] });
}

async function createBuyer(request, env, claims) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" && body.email.trim() ? body.email.trim() : null;
  const phone = typeof body?.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
  if (!body || !validText(body.code, 40) || !validText(body.name, 160) ||
      (body.email != null && typeof body.email !== "string") ||
      (body.phone != null && typeof body.phone !== "string") ||
      (email != null && !validEmail(email)) || (phone != null && phone.length > 40)) {
    return json({ error: "validation_failed", fields: ["code", "name", "email", "phone"] }, 422);
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO buyers (id, organization_id, code, name, email, phone) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(id, claims.organization_id, body.code.trim(), body.name.trim(), email, phone),
      env.DB.prepare(
        "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_json, request_id) VALUES (?, ?, ?, ?, 'CREATE', 'buyer', ?, ?, ?)"
      ).bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub,
        id, JSON.stringify({ code: body.code.trim(), name: body.name.trim() }), requestId())
    ]);
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "buyer_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id, code: body.code.trim(), name: body.name.trim() } }, 201);
}

async function updateBuyer(request, env, claims, buyerId) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" && body.email.trim() ? body.email.trim() : null;
  const phone = typeof body?.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
  if (!body || !validText(body.code, 40) || !validText(body.name, 160) ||
      (body.email != null && typeof body.email !== "string") || (body.phone != null && typeof body.phone !== "string") ||
      (email != null && !validEmail(email)) || (phone != null && phone.length > 40)) {
    return json({ error: "validation_failed", fields: ["code", "name", "email", "phone"] }, 422);
  }
  const before = await env.DB.prepare("SELECT id, code, name, email, phone, is_active FROM buyers WHERE organization_id = ? AND id = ? LIMIT 1")
    .bind(claims.organization_id, buyerId).first();
  if (!before) return json({ error: "buyer_not_found" }, 404);
  if (before.is_active !== 1) return json({ error: "buyer_archived" }, 409);
  try {
    const results = await env.DB.batch([
      env.DB.prepare("UPDATE buyers SET code = ?, name = ?, email = ?, phone = ? WHERE organization_id = ? AND id = ? AND is_active = 1")
        .bind(body.code.trim(), body.name.trim(), email, phone, claims.organization_id, buyerId),
      env.DB.prepare("INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'UPDATE', 'buyer', ?, ?, ?, ? WHERE changes() = 1")
        .bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub, buyerId,
          JSON.stringify({ code: before.code, name: before.name, email: before.email, phone: before.phone }),
          JSON.stringify({ code: body.code.trim(), name: body.name.trim(), email, phone }), requestId())
    ]);
    if (results[0]?.meta?.changes !== 1) return json({ error: "buyer_update_conflict" }, 409);
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "buyer_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id: buyerId, code: body.code.trim(), name: body.name.trim(), email, phone } });
}


async function archiveBuyer(env, claims, buyerId) {
  const before = await env.DB.prepare(
    "SELECT id, code, name, is_active FROM buyers WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, buyerId).first();
  if (!before) return json({ error: "buyer_not_found" }, 404);
  if (before.is_active !== 1) return json({ error: "buyer_already_archived" }, 409);

  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE buyers SET is_active = 0 WHERE organization_id = ? AND id = ? AND is_active = 1"
    ).bind(claims.organization_id, buyerId),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'ARCHIVE', 'buyer', ?, ?, ?, ? WHERE changes() = 1"
    ).bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub,
      buyerId, JSON.stringify({ code: before.code, name: before.name, is_active: 1 }),
      JSON.stringify({ code: before.code, name: before.name, is_active: 0 }), requestId())
  ]);
  if (results[0]?.meta?.changes !== 1) return json({ error: "buyer_archive_conflict" }, 409);
  return json({ data: { id: buyerId, is_active: 0 } });
}

async function archiveStyle(env, claims, styleId) {
  const before = await env.DB.prepare(
    "SELECT id, style_code, name, is_active FROM styles WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, styleId).first();
  if (!before) return json({ error: "style_not_found" }, 404);
  if (before.is_active !== 1) return json({ error: "style_already_archived" }, 409);

  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE styles SET is_active = 0 WHERE organization_id = ? AND id = ? AND is_active = 1"
    ).bind(claims.organization_id, styleId),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'ARCHIVE', 'style', ?, ?, ?, ? WHERE changes() = 1"
    ).bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub,
      styleId, JSON.stringify({ code: before.style_code, name: before.name, is_active: 1 }),
      JSON.stringify({ code: before.style_code, name: before.name, is_active: 0 }), requestId())
  ]);
  if (results[0]?.meta?.changes !== 1) return json({ error: "style_archive_conflict" }, 409);
  return json({ data: { id: styleId, is_active: 0 } });
}


async function listSuppliers(request, env, claims) {
  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get("limit") || 50);
  const limit = Number.isSafeInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 50;
  const result = await env.DB.prepare(
    "SELECT id, code, name, email, phone, is_active, created_at FROM suppliers WHERE organization_id = ? ORDER BY name LIMIT ?"
  ).bind(claims.organization_id, limit).all();
  return json({ data: result.results || [] });
}

async function createSupplier(request, env, claims) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" && body.email.trim() ? body.email.trim() : null;
  const phone = typeof body?.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
  if (!body || !validText(body.code, 40) || !validText(body.name, 160) ||
      (body.email != null && typeof body.email !== "string") ||
      (body.phone != null && typeof body.phone !== "string") ||
      (email != null && !validEmail(email)) || (phone != null && phone.length > 40)) {
    return json({ error: "validation_failed", fields: ["code", "name", "email", "phone"] }, 422);
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO suppliers (id, organization_id, code, name, email, phone) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(id, claims.organization_id, body.code.trim(), body.name.trim(), email, phone),
      env.DB.prepare("INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_json, request_id) VALUES (?, ?, ?, ?, 'CREATE', 'supplier', ?, ?, ?)")
        .bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub, id,
          JSON.stringify({ code: body.code.trim(), name: body.name.trim(), email, phone }), requestId())
    ]);
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "supplier_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id, code: body.code.trim(), name: body.name.trim(), email, phone } }, 201);
}

async function updateSupplier(request, env, claims, supplierId) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" && body.email.trim() ? body.email.trim() : null;
  const phone = typeof body?.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
  if (!body || !validText(body.code, 40) || !validText(body.name, 160) ||
      (body.email != null && typeof body.email !== "string") || (body.phone != null && typeof body.phone !== "string") ||
      (email != null && !validEmail(email)) || (phone != null && phone.length > 40)) {
    return json({ error: "validation_failed", fields: ["code", "name", "email", "phone"] }, 422);
  }
  const before = await env.DB.prepare("SELECT id, code, name, email, phone, is_active FROM suppliers WHERE organization_id = ? AND id = ? LIMIT 1")
    .bind(claims.organization_id, supplierId).first();
  if (!before) return json({ error: "supplier_not_found" }, 404);
  if (before.is_active !== 1) return json({ error: "supplier_archived" }, 409);
  try {
    const results = await env.DB.batch([
      env.DB.prepare("UPDATE suppliers SET code = ?, name = ?, email = ?, phone = ? WHERE organization_id = ? AND id = ? AND is_active = 1")
        .bind(body.code.trim(), body.name.trim(), email, phone, claims.organization_id, supplierId),
      env.DB.prepare("INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'UPDATE', 'supplier', ?, ?, ?, ? WHERE changes() = 1")
        .bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub, supplierId,
          JSON.stringify({ code: before.code, name: before.name, email: before.email, phone: before.phone }),
          JSON.stringify({ code: body.code.trim(), name: body.name.trim(), email, phone }), requestId())
    ]);
    if (results[0]?.meta?.changes !== 1) return json({ error: "supplier_update_conflict" }, 409);
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "supplier_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id: supplierId, code: body.code.trim(), name: body.name.trim(), email, phone } });
}

async function archiveSupplier(env, claims, supplierId) {
  const before = await env.DB.prepare("SELECT id, code, name, is_active FROM suppliers WHERE organization_id = ? AND id = ? LIMIT 1")
    .bind(claims.organization_id, supplierId).first();
  if (!before) return json({ error: "supplier_not_found" }, 404);
  if (before.is_active !== 1) return json({ error: "supplier_already_archived" }, 409);
  const results = await env.DB.batch([
    env.DB.prepare("UPDATE suppliers SET is_active = 0 WHERE organization_id = ? AND id = ? AND is_active = 1")
      .bind(claims.organization_id, supplierId),
    env.DB.prepare("INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'ARCHIVE', 'supplier', ?, ?, ?, ? WHERE changes() = 1")
      .bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub, supplierId,
        JSON.stringify({ code: before.code, name: before.name, is_active: 1 }),
        JSON.stringify({ code: before.code, name: before.name, is_active: 0 }), requestId())
  ]);
  if (results[0]?.meta?.changes !== 1) return json({ error: "supplier_archive_conflict" }, 409);
  return json({ data: { id: supplierId, is_active: 0 } });
}


async function listMaterials(request, env, claims) {
  const result = await env.DB.prepare("SELECT id, code, name, category, unit_code, is_active FROM materials WHERE organization_id = ? ORDER BY code LIMIT 100").bind(claims.organization_id).all();
  return json({ data: result.results || [] });
}
async function saveMaterial(request, env, claims, id = null) {
  const body = await request.json().catch(() => null);
  if (!body || !validText(body.code,40) || !validText(body.name,160) || !validText(body.category,80) || !validText(body.unit_code,20)) return json({error:"validation_failed"},422);
  const values = [body.code.trim(),body.name.trim(),body.category.trim(),body.unit_code.trim()];
  if (!id) {
    const newId = crypto.randomUUID();
    try {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO materials(id,organization_id,code,name,category,unit_code) VALUES(?,?,?,?,?,?)").bind(newId,claims.organization_id,...values),
        env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','material',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,newId,JSON.stringify({code:values[0],name:values[1],category:values[2],unit_code:values[3]}),requestId())
      ]);
    } catch(error) { if(String(error).includes("UNIQUE")) return json({error:"material_code_exists"},409); throw error; }
    return json({data:{id:newId,code:values[0],name:values[1],category:values[2],unit_code:values[3]}},201);
  }
  const before=await env.DB.prepare("SELECT id,code,name,category,unit_code,is_active FROM materials WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
  if(!before)return json({error:"material_not_found"},404);
  if(before.is_active!==1)return json({error:"material_archived"},409);
  try {
    const result=await env.DB.batch([
      env.DB.prepare("UPDATE materials SET code=?,name=?,category=?,unit_code=? WHERE organization_id=? AND id=? AND is_active=1").bind(...values,claims.organization_id,id),
      env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'UPDATE','material',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify(before),JSON.stringify({code:values[0],name:values[1],category:values[2],unit_code:values[3]}),requestId())
    ]);
    if(result[0]?.meta?.changes!==1)return json({error:"material_update_conflict"},409);
  } catch(error) { if(String(error).includes("UNIQUE"))return json({error:"material_code_exists"},409); throw error; }
  return json({data:{id,code:values[0],name:values[1],category:values[2],unit_code:values[3]}});
}
async function archiveMaterial(env,claims,id) {
  const before=await env.DB.prepare("SELECT id,code,name,is_active FROM materials WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
  if(!before)return json({error:"material_not_found"},404);
  if(before.is_active!==1)return json({error:"material_already_archived"},409);
  const result=await env.DB.batch([
    env.DB.prepare("UPDATE materials SET is_active=0 WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,id),
    env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'ARCHIVE','material',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify(before),JSON.stringify({code:before.code,name:before.name,is_active:0}),requestId())
  ]);
  if(result[0]?.meta?.changes!==1)return json({error:"material_archive_conflict"},409);
  return json({data:{id,is_active:0}});
}
async function listWarehouses(request,env,claims) {
  const result=await env.DB.prepare("SELECT id,branch_id,code,name,is_active FROM warehouses WHERE organization_id=? ORDER BY code LIMIT 100").bind(claims.organization_id).all();
  return json({data:result.results||[]});
}
async function saveWarehouse(request,env,claims,id=null) {
  const body=await request.json().catch(()=>null);
  if(!body||!validText(body.code,40)||!validText(body.name,160)||(body.branch_id!=null&&typeof body.branch_id!=="string"))return json({error:"validation_failed"},422);
  const branchId=body.branch_id||null;
  if(branchId){const branch=await env.DB.prepare("SELECT id FROM branches WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,branchId).first();if(!branch)return json({error:"branch_not_found"},404);}
  if(!id){
    const newId=crypto.randomUUID();
    try{
      await env.DB.batch([
        env.DB.prepare("INSERT INTO warehouses(id,organization_id,branch_id,code,name) VALUES(?,?,?,?,?)").bind(newId,claims.organization_id,branchId,body.code.trim(),body.name.trim()),
        env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','warehouse',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,newId,JSON.stringify({code:body.code.trim(),name:body.name.trim(),branch_id:branchId}),requestId())
      ]);
    }catch(error){if(String(error).includes("UNIQUE"))return json({error:"warehouse_code_exists"},409);throw error;}
    return json({data:{id:newId,branch_id:branchId,code:body.code.trim(),name:body.name.trim()}},201);
  }
  const before=await env.DB.prepare("SELECT id,branch_id,code,name,is_active FROM warehouses WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
  if(!before)return json({error:"warehouse_not_found"},404);
  if(before.is_active!==1)return json({error:"warehouse_archived"},409);
  try{
    const result=await env.DB.batch([
      env.DB.prepare("UPDATE warehouses SET branch_id=?,code=?,name=? WHERE organization_id=? AND id=? AND is_active=1").bind(branchId,body.code.trim(),body.name.trim(),claims.organization_id,id),
      env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'UPDATE','warehouse',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify(before),JSON.stringify({branch_id:branchId,code:body.code.trim(),name:body.name.trim()}),requestId())
    ]);
    if(result[0]?.meta?.changes!==1)return json({error:"warehouse_update_conflict"},409);
  }catch(error){if(String(error).includes("UNIQUE"))return json({error:"warehouse_code_exists"},409);throw error;}
  return json({data:{id,branch_id:branchId,code:body.code.trim(),name:body.name.trim()}});
}
async function archiveWarehouse(env,claims,id) {
  const before=await env.DB.prepare("SELECT id,code,name,is_active FROM warehouses WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
  if(!before)return json({error:"warehouse_not_found"},404);
  if(before.is_active!==1)return json({error:"warehouse_already_archived"},409);
  const result=await env.DB.batch([
    env.DB.prepare("UPDATE warehouses SET is_active=0 WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,id),
    env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'ARCHIVE','warehouse',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify(before),JSON.stringify({code:before.code,name:before.name,is_active:0}),requestId())
  ]);
  if(result[0]?.meta?.changes!==1)return json({error:"warehouse_archive_conflict"},409);
  return json({data:{id,is_active:0}});
}


async function inventoryBalances(request,env,claims) {
  const result=await env.DB.prepare(
    "SELECT l.id AS lot_id,l.lot_number,l.material_id,m.code AS material_code,m.name AS material_name,l.warehouse_id,w.code AS warehouse_code,w.name AS warehouse_name,l.supplier_id,COALESCE(SUM(sm.quantity_delta),0) AS quantity_on_hand FROM inventory_lots l JOIN materials m ON m.organization_id=l.organization_id AND m.id=l.material_id JOIN warehouses w ON w.organization_id=l.organization_id AND w.id=l.warehouse_id LEFT JOIN stock_movements sm ON sm.organization_id=l.organization_id AND sm.lot_id=l.id WHERE l.organization_id=? GROUP BY l.id ORDER BY l.received_at DESC LIMIT 500"
  ).bind(claims.organization_id).all();
  return json({data:result.results||[]});
}
async function receiveInventory(request,env,claims) {
 const body=await request.json().catch(()=>null),quantity=Number(body?.quantity);
 if(!body||!validText(body.warehouse_id,80)||!validText(body.material_id,80)||!validText(body.lot_number,80)||!isValidDate(body.received_at)||
    !Number.isFinite(quantity)||quantity<=0||quantity>100000000||!validText(body.idempotency_key,120)||
    (body.supplier_id!=null&&!validText(body.supplier_id,80))||(body.purchase_order_line_id!=null&&!validText(body.purchase_order_line_id,80))||
    (body.reference_id!=null&&!validText(body.reference_id,100)))
  return json({error:"validation_failed"},422);
 const [warehouse,material]=await Promise.all([
  env.DB.prepare("SELECT id FROM warehouses WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,body.warehouse_id).first(),
  env.DB.prepare("SELECT id FROM materials WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,body.material_id).first()
 ]);
 if(!warehouse||!material)return json({error:"warehouse_or_material_not_found"},404);
 let supplierId=body.supplier_id||null,purchaseLine=null;
 if(body.purchase_order_line_id){
  purchaseLine=await env.DB.prepare("SELECT l.id,l.material_id,l.ordered_quantity,l.received_quantity,p.supplier_id,p.warehouse_id,p.status FROM supplier_purchase_order_lines l JOIN supplier_purchase_orders p ON p.organization_id=l.organization_id AND p.id=l.purchase_order_id WHERE l.organization_id=? AND l.id=?").bind(claims.organization_id,body.purchase_order_line_id).first();
  if(!purchaseLine)return json({error:"purchase_order_line_not_found"},404);
  if(!["APPROVED","PARTIALLY_RECEIVED"].includes(purchaseLine.status))return json({error:"purchase_order_not_open_for_receipt"},409);
  if(purchaseLine.material_id!==body.material_id||purchaseLine.warehouse_id!==body.warehouse_id||(supplierId&&supplierId!==purchaseLine.supplier_id))return json({error:"receipt_does_not_match_purchase_order_line"},409);
  if(Number(purchaseLine.received_quantity)+quantity>Number(purchaseLine.ordered_quantity))return json({error:"received_quantity_exceeds_order"},409);
  supplierId=purchaseLine.supplier_id;
 }
 if(supplierId){
  const supplier=await env.DB.prepare("SELECT id FROM suppliers WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,supplierId).first();
  if(!supplier)return json({error:"supplier_not_found"},404);
 }
 const existing=await env.DB.prepare("SELECT id FROM inventory_lots WHERE organization_id=? AND warehouse_id=? AND material_id=? AND lot_number=?").bind(claims.organization_id,body.warehouse_id,body.material_id,body.lot_number.trim()).first();
 const lotId=existing?.id||crypto.randomUUID(),movementId=crypto.randomUUID();
 const statements=[
  env.DB.prepare("INSERT OR IGNORE INTO inventory_lots(id,organization_id,warehouse_id,material_id,lot_number,received_at,supplier_id) VALUES(?,?,?,?,?,?,?)").bind(lotId,claims.organization_id,body.warehouse_id,body.material_id,body.lot_number.trim(),body.received_at,supplierId),
  env.DB.prepare("INSERT INTO stock_movements(id,organization_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,idempotency_key,posted_by) VALUES(?,?,?,'RECEIPT',?,'RECEIPT',?,?,?)").bind(movementId,claims.organization_id,lotId,quantity,body.reference_id||body.purchase_order_line_id||movementId,body.idempotency_key.trim(),claims.sub)
 ];
 if(purchaseLine)statements.push(env.DB.prepare("UPDATE supplier_purchase_order_lines SET received_quantity=received_quantity+? WHERE organization_id=? AND id=? AND received_quantity+?<=ordered_quantity").bind(quantity,claims.organization_id,purchaseLine.id,quantity));
 statements.push(env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'RECEIPT','inventory_lot',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,lotId,JSON.stringify({movement_id:movementId,quantity,lot_number:body.lot_number.trim(),material_id:body.material_id,warehouse_id:body.warehouse_id,purchase_order_line_id:body.purchase_order_line_id||null}),requestId()));
 try{await env.DB.batch(statements);}catch(error){if(String(error).includes("UNIQUE"))return json({error:"duplicate_idempotency_key_or_lot"},409);throw error;}
 if(purchaseLine){
  const totals=await env.DB.prepare("SELECT SUM(ordered_quantity) AS ordered,SUM(received_quantity) AS received FROM supplier_purchase_order_lines WHERE organization_id=? AND purchase_order_id=(SELECT purchase_order_id FROM supplier_purchase_order_lines WHERE organization_id=? AND id=?)").bind(claims.organization_id,claims.organization_id,purchaseLine.id).first();
  const status=Number(totals?.received||0)>=Number(totals?.ordered||0)?"RECEIVED":"PARTIALLY_RECEIVED";
  await env.DB.prepare("UPDATE supplier_purchase_orders SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=(SELECT purchase_order_id FROM supplier_purchase_order_lines WHERE organization_id=? AND id=?) AND status IN ('APPROVED','PARTIALLY_RECEIVED')").bind(status,claims.organization_id,claims.organization_id,purchaseLine.id).run();
 }
 return json({data:{lot_id:lotId,movement_id:movementId,quantity_delta:quantity,purchase_order_line_id:body.purchase_order_line_id||null}},201);
}
async function issueInventory(request,env,claims) {
  const body=await request.json().catch(()=>null);
  const quantity=Number(body?.quantity);
  if(!body||!validText(body.lot_id,80)||!Number.isFinite(quantity)||quantity<=0||quantity>100000000||
     !validText(body.idempotency_key,120)||!validText(body.reference_type,40)||!validText(body.reference_id,100))
    return json({error:"validation_failed",fields:["lot_id","quantity","idempotency_key","reference_type","reference_id"]},422);
  const lot=await env.DB.prepare("SELECT id,material_id FROM inventory_lots WHERE organization_id=? AND id=?").bind(claims.organization_id,body.lot_id).first();
 if(body.reference_type==="PRODUCTION"){
  const job=await env.DB.prepare("SELECT id,status,bom_id,planned_quantity FROM production_orders WHERE organization_id=? AND id=?").bind(claims.organization_id,body.reference_id).first();
  if(!job)return json({error:"production_order_not_found"},404);
  if(job.status!=="IN_PROGRESS")return json({error:"production_order_not_in_progress"},409);
  if(job.bom_id){
   const bomLine=await env.DB.prepare("SELECT quantity_per_unit,wastage_percent FROM style_bom_materials WHERE organization_id=? AND bom_id=? AND material_id=?").bind(claims.organization_id,job.bom_id,lot.material_id).first();
   if(!bomLine)return json({error:"material_not_in_active_bom"},409);
   const issued=await env.DB.prepare("SELECT COALESCE(SUM(-sm.quantity_delta),0) AS quantity FROM stock_movements sm JOIN inventory_lots l ON l.organization_id=sm.organization_id AND l.id=sm.lot_id WHERE sm.organization_id=? AND sm.reference_type='PRODUCTION' AND sm.reference_id=? AND sm.movement_type='ISSUE' AND l.material_id=?").bind(claims.organization_id,job.id,lot.material_id).first();
   const allowed=Number(job.planned_quantity)*Number(bomLine.quantity_per_unit)*(1+Number(bomLine.wastage_percent)/100);
   if(Number(issued?.quantity||0)+quantity>allowed+1e-9)return json({error:"bom_material_consumption_exceeded"},409);
  }
 }
  if(!lot)return json({error:"lot_not_found"},404);
  const movementId=crypto.randomUUID();
  try{
    const results=await env.DB.batch([
      env.DB.prepare("INSERT INTO stock_movements(id,organization_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,idempotency_key,posted_by) SELECT ?,?,?, 'ISSUE', ?,?,?,?,? WHERE COALESCE((SELECT SUM(quantity_delta) FROM stock_movements WHERE organization_id=? AND lot_id=?),0) >= ?")
        .bind(movementId,claims.organization_id,body.lot_id,-quantity,body.reference_type.trim(),body.reference_id.trim(),body.idempotency_key.trim(),claims.sub,claims.organization_id,body.lot_id,quantity),
      env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) SELECT ?,?,?,?,'ISSUE','inventory_lot',?,?,? WHERE changes()=1")
        .bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,body.lot_id,JSON.stringify({movement_id:movementId,quantity,reference_type:body.reference_type.trim(),reference_id:body.reference_id.trim()}),requestId())
    ]);
    if(results[0]?.meta?.changes!==1)return json({error:"insufficient_stock_or_duplicate_request"},409);
  }catch(error){if(String(error).includes("UNIQUE"))return json({error:"duplicate_idempotency_key"},409);throw error;}
  return json({data:{movement_id:movementId,lot_id:body.lot_id,quantity_delta:-quantity}},201);
}


async function listProductionOrders(request,env,claims){
 const result=await env.DB.prepare("SELECT p.id,p.job_number,p.customer_order_id,o.po_number,p.order_line_id,p.planned_quantity,p.produced_quantity,p.status,p.planned_start_date,p.planned_end_date,p.bom_id,p.output_warehouse_id FROM production_orders p JOIN customer_orders o ON o.organization_id=p.organization_id AND o.id=p.customer_order_id WHERE p.organization_id=? ORDER BY p.created_at DESC LIMIT 200").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function createProductionOrder(request,env,claims){
 const body=await request.json().catch(()=>null), qty=Number(body?.planned_quantity);
 if(!body||!validText(body.order_line_id,80)||!validText(body.job_number,60)||!validText(body.output_warehouse_id,80)||!Number.isSafeInteger(qty)||qty<=0||!isValidDate(body.planned_start_date)||!isValidDate(body.planned_end_date)||body.planned_end_date<body.planned_start_date)return json({error:"validation_failed"},422);
 const line=await env.DB.prepare("SELECT l.id,l.order_id,l.style_id,l.quantity,o.status FROM customer_order_lines l JOIN customer_orders o ON o.organization_id=l.organization_id AND o.id=l.order_id WHERE l.organization_id=? AND l.id=?").bind(claims.organization_id,body.order_line_id).first();
 if(!line)return json({error:"order_line_not_found"},404);
 const activeBom=await env.DB.prepare("SELECT id FROM style_boms WHERE organization_id=? AND style_id=? AND status='ACTIVE'").bind(claims.organization_id,line.style_id).first();
 if(!activeBom)return json({error:"active_style_bom_required"},409);
 const outputWarehouse=await env.DB.prepare("SELECT id FROM warehouses WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,body.output_warehouse_id).first();
 if(!outputWarehouse)return json({error:"output_warehouse_not_found"},404);

 if(!["APPROVED","IN_PRODUCTION"].includes(line.status))return json({error:"order_not_approved_for_production"},409);
 const reserved=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN status='COMPLETED' THEN produced_quantity ELSE planned_quantity END),0) AS total FROM production_orders WHERE organization_id=? AND order_line_id=? AND status<>'CANCELLED'").bind(claims.organization_id,body.order_line_id).first();
 if(Number(reserved?.total||0)+qty>line.quantity)return json({error:"planned_quantity_exceeds_order"},409);
 const id=crypto.randomUUID();
 try{
  await env.DB.batch([
   env.DB.prepare("INSERT INTO production_orders(id,organization_id,branch_id,customer_order_id,order_line_id,job_number,planned_quantity,planned_start_date,planned_end_date,created_by,bom_id,output_warehouse_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,claims.organization_id,claims.branch_id||null,line.order_id,body.order_line_id,body.job_number.trim(),qty,body.planned_start_date,body.planned_end_date,claims.sub,activeBom?.id||null,body.output_warehouse_id),
   env.DB.prepare("UPDATE customer_orders SET status='IN_PRODUCTION',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=? AND status='APPROVED'").bind(claims.organization_id,line.order_id),
   env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','production_order',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({job_number:body.job_number.trim(),order_line_id:body.order_line_id,planned_quantity:qty}),requestId())
  ]);
 }catch(error){if(String(error).includes("UNIQUE"))return json({error:"job_number_exists"},409);throw error;}
 return json({data:{id,job_number:body.job_number.trim(),planned_quantity:qty,status:"PLANNED"}},201);
}
async function changeProductionStatus(request,env,claims,id){
 const body=await request.json().catch(()=>null);
 if(!body||!["IN_PROGRESS","COMPLETED","CANCELLED"].includes(body.status))return json({error:"invalid_status"},422);
 const before=await env.DB.prepare("SELECT p.id,p.job_number,p.status,p.planned_quantity,p.produced_quantity,p.order_line_id,p.customer_order_id,p.output_warehouse_id,l.style_id FROM production_orders p JOIN customer_order_lines l ON l.organization_id=p.organization_id AND l.id=p.order_line_id WHERE p.organization_id=? AND p.id=?").bind(claims.organization_id,id).first();
 if(!before)return json({error:"production_order_not_found"},404);
 const allowed={PLANNED:["IN_PROGRESS","CANCELLED"],IN_PROGRESS:["COMPLETED","CANCELLED"],COMPLETED:[],CANCELLED:[]};
 if(!(allowed[before.status]||[]).includes(body.status))return json({error:"invalid_production_transition"},409);
 const produced=body.status==="COMPLETED"?Number(body.produced_quantity):before.produced_quantity;
 if(body.status==="COMPLETED"&&(!Number.isSafeInteger(produced)||produced<=0||produced>before.planned_quantity))return json({error:"invalid_produced_quantity"},422);
 if(body.status==="COMPLETED"&&!before.output_warehouse_id)return json({error:"production_output_warehouse_required"},409);
 const now=new Date().toISOString();
 const statements=[
  env.DB.prepare("UPDATE production_orders SET status=?,produced_quantity=?,started_at=CASE WHEN ?='IN_PROGRESS' AND started_at IS NULL THEN ? ELSE started_at END,completed_at=CASE WHEN ?='COMPLETED' THEN ? ELSE completed_at END,updated_at=? WHERE organization_id=? AND id=? AND status=?").bind(body.status,produced,body.status,now,body.status,now,now,claims.organization_id,id,before.status)
 ];
 let lotId=null;
 if(body.status==="COMPLETED"){
  lotId=crypto.randomUUID();
  statements.push(env.DB.prepare("INSERT INTO finished_goods_lots(id,organization_id,warehouse_id,style_id,order_line_id,production_order_id,lot_number,received_at,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(lotId,claims.organization_id,before.output_warehouse_id,before.style_id,before.order_line_id,id,before.job_number,now,claims.sub));
  statements.push(env.DB.prepare("INSERT INTO finished_goods_movements(id,organization_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,idempotency_key,posted_by) VALUES(?,?,?,'PRODUCTION_RECEIPT',?,'PRODUCTION',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,lotId,produced,id,"production-receipt:"+id,claims.sub));
 }
 statements.push(env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'STATUS_CHANGE','production_order',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({status:before.status,produced_quantity:before.produced_quantity}),JSON.stringify({status:body.status,produced_quantity:produced,finished_goods_lot_id:lotId}),requestId()));
 const result=await env.DB.batch(statements);
 if(result[0]?.meta?.changes!==1)return json({error:"production_status_conflict"},409);
 return json({data:{id,status:body.status,produced_quantity:produced,finished_goods_lot_id:lotId}});
}

async function resolveQcRework(request,env,claims,id){
 const body=await request.json().catch(()=>null);
 if(!body||body.result!=="PASS")return json({error:"only_pass_resolution_is_supported"},422);
 const before=await env.DB.prepare("SELECT id,production_order_id,inspection_number,inspected_quantity,accepted_quantity,rejected_quantity,result FROM qc_inspections WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
 if(!before)return json({error:"qc_inspection_not_found"},404);
 if(!["HOLD","FAIL"].includes(before.result))return json({error:"qc_inspection_not_on_hold"},409);
 const job=await env.DB.prepare("SELECT customer_order_id FROM production_orders WHERE organization_id=? AND id=?").bind(claims.organization_id,before.production_order_id).first();
 if(!job)return json({error:"production_order_not_found"},404);
 const result=await env.DB.batch([
  env.DB.prepare("UPDATE qc_inspections SET accepted_quantity=inspected_quantity,rejected_quantity=0,result='PASS' WHERE organization_id=? AND id=? AND result IN ('HOLD','FAIL')").bind(claims.organization_id,id),
  env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'REWORK_PASS','qc_inspection',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({result:before.result,accepted_quantity:before.accepted_quantity,rejected_quantity:before.rejected_quantity}),JSON.stringify({result:"PASS",accepted_quantity:before.inspected_quantity,rejected_quantity:0}),requestId())
 ]);
 if(result[0]?.meta?.changes!==1)return json({error:"qc_rework_conflict"},409);
 const orderTotals=await env.DB.prepare("SELECT COALESCE(SUM(quantity),0) AS ordered FROM customer_order_lines WHERE organization_id=? AND order_id=?").bind(claims.organization_id,job.customer_order_id).first();
 const passed=await env.DB.prepare("SELECT COALESCE(SUM(q.accepted_quantity),0) AS accepted FROM production_orders p JOIN qc_inspections q ON q.organization_id=p.organization_id AND q.production_order_id=p.id WHERE p.organization_id=? AND p.customer_order_id=? AND q.result='PASS'").bind(claims.organization_id,job.customer_order_id).first();
 if(Number(passed?.accepted||0)>=Number(orderTotals?.ordered||0))await env.DB.prepare("UPDATE customer_orders SET status='IN_PRODUCTION',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=? AND status='QC_HOLD'").bind(claims.organization_id,job.customer_order_id).run();
 return json({data:{id,result:"PASS",accepted_quantity:before.inspected_quantity,rejected_quantity:0}});
}

async function listQcInspections(request,env,claims){
 const result=await env.DB.prepare("SELECT q.id,q.inspection_number,q.production_order_id,p.job_number,q.inspected_quantity,q.accepted_quantity,q.rejected_quantity,q.result,q.notes,q.inspected_at FROM qc_inspections q JOIN production_orders p ON p.organization_id=q.organization_id AND p.id=q.production_order_id WHERE q.organization_id=? ORDER BY q.inspected_at DESC LIMIT 200").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function createQcInspection(request,env,claims){
 const body=await request.json().catch(()=>null),inspected=Number(body?.inspected_quantity),accepted=Number(body?.accepted_quantity),rejected=Number(body?.rejected_quantity);
 if(!body||!validText(body.production_order_id,80)||!validText(body.inspection_number,60)||![inspected,accepted,rejected].every(Number.isSafeInteger)||inspected<=0||accepted<0||rejected<0||accepted+rejected!==inspected||!["PASS","FAIL","HOLD"].includes(body.result)||(body.result==="PASS"&&rejected!==0)||(body.result==="FAIL"&&accepted!==0)|| (body.notes!=null&&typeof body.notes!=="string"))return json({error:"validation_failed"},422);
 const job=await env.DB.prepare("SELECT id,customer_order_id,status,produced_quantity FROM production_orders WHERE organization_id=? AND id=?").bind(claims.organization_id,body.production_order_id).first();
 if(!job)return json({error:"production_order_not_found"},404);
 if(job.status!=="COMPLETED")return json({error:"production_not_completed"},409);
 const totals=await env.DB.prepare("SELECT COALESCE(SUM(inspected_quantity),0) AS inspected FROM qc_inspections WHERE organization_id=? AND production_order_id=?").bind(claims.organization_id,body.production_order_id).first();
 if(Number(totals?.inspected||0)+inspected>job.produced_quantity)return json({error:"inspection_exceeds_produced_quantity"},409);
 const id=crypto.randomUUID();
 try{
  await env.DB.batch([
   env.DB.prepare("INSERT INTO qc_inspections(id,organization_id,production_order_id,inspection_number,inspected_quantity,accepted_quantity,rejected_quantity,result,notes,inspected_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id,claims.organization_id,body.production_order_id,body.inspection_number.trim(),inspected,accepted,rejected,body.result,body.notes||null,claims.sub),
   env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','qc_inspection',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({inspection_number:body.inspection_number,inspected,accepted,rejected,result:body.result}),requestId())
  ]);
 }catch(error){if(String(error).includes("UNIQUE"))return json({error:"inspection_number_exists"},409);throw error;}
 if(body.result!=="PASS"){
  await env.DB.prepare("UPDATE customer_orders SET status='QC_HOLD',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=?").bind(claims.organization_id,job.customer_order_id).run();
 }else{
  const orderTotals=await env.DB.prepare("SELECT COALESCE(SUM(quantity),0) AS ordered FROM customer_order_lines WHERE organization_id=? AND order_id=?").bind(claims.organization_id,job.customer_order_id).first();
  const passed=await env.DB.prepare("SELECT COALESCE(SUM(q.accepted_quantity),0) AS accepted FROM production_orders p JOIN qc_inspections q ON q.organization_id=p.organization_id AND q.production_order_id=p.id WHERE p.organization_id=? AND p.customer_order_id=? AND q.result='PASS'").bind(claims.organization_id,job.customer_order_id).first();
  if(Number(passed?.accepted||0)>=Number(orderTotals?.ordered||0))await env.DB.prepare("UPDATE customer_orders SET status='IN_PRODUCTION',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=? AND status='QC_HOLD'").bind(claims.organization_id,job.customer_order_id).run();
 }
 return json({data:{id,inspection_number:body.inspection_number,inspected_quantity:inspected,accepted_quantity:accepted,rejected_quantity:rejected,result:body.result}},201);
}


async function listPackingBatches(request,env,claims){
 const result=await env.DB.prepare("SELECT b.id,b.batch_number,b.customer_order_id,o.po_number,b.status,b.carton_count,b.packed_quantity FROM packing_batches b JOIN customer_orders o ON o.organization_id=b.organization_id AND o.id=b.customer_order_id WHERE b.organization_id=? ORDER BY b.created_at DESC LIMIT 200").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function createPackingBatch(request,env,claims){
 const body=await request.json().catch(()=>null);
 if(!body||!validText(body.customer_order_id,80)||!validText(body.batch_number,60))return json({error:"validation_failed"},422);
 const order=await env.DB.prepare("SELECT id,status FROM customer_orders WHERE organization_id=? AND id=?").bind(claims.organization_id,body.customer_order_id).first();
 if(!order)return json({error:"order_not_found"},404);
 if(!["IN_PRODUCTION","PACKING"].includes(order.status))return json({error:"order_not_ready_for_packing"},409);
 const totals=await env.DB.prepare("SELECT COALESCE(SUM(l.quantity),0) AS ordered_quantity,COALESCE(SUM((SELECT COALESCE(SUM(q.accepted_quantity),0) FROM production_orders p JOIN qc_inspections q ON q.organization_id=p.organization_id AND q.production_order_id=p.id WHERE p.organization_id=l.organization_id AND p.order_line_id=l.id AND q.result='PASS')),0) AS qc_accepted FROM customer_order_lines l WHERE l.organization_id=? AND l.order_id=?").bind(claims.organization_id,body.customer_order_id).first();
 if(!totals||Number(totals.ordered_quantity)<=0||Number(totals.qc_accepted)<Number(totals.ordered_quantity))return json({error:"qc_accepted_quantity_incomplete"},409);
 const id=crypto.randomUUID();
 try{
  await env.DB.batch([
   env.DB.prepare("INSERT INTO packing_batches(id,organization_id,customer_order_id,batch_number,created_by) VALUES(?,?,?,?,?)").bind(id,claims.organization_id,body.customer_order_id,body.batch_number.trim(),claims.sub),
   env.DB.prepare("UPDATE customer_orders SET status='PACKING',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=? AND status IN ('IN_PRODUCTION','QC_HOLD')").bind(claims.organization_id,body.customer_order_id),
   env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','packing_batch',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({batch_number:body.batch_number,customer_order_id:body.customer_order_id}),requestId())
  ]);
 }catch(error){if(String(error).includes("UNIQUE"))return json({error:"packing_batch_number_exists"},409);throw error;}
 return json({data:{id,batch_number:body.batch_number,status:"OPEN"}},201);
}
async function addPackingCarton(request,env,claims,batchId){
 const body=await request.json().catch(()=>null);
 if(!body||!validText(body.carton_number,60)||!Array.isArray(body.items)||body.items.length<1||body.items.length>100||
    (body.gross_weight_grams!=null&&(!Number.isSafeInteger(body.gross_weight_grams)||body.gross_weight_grams<=0))||
    (body.net_weight_grams!=null&&(!Number.isSafeInteger(body.net_weight_grams)||body.net_weight_grams<=0))||
    (body.gross_weight_grams!=null&&body.net_weight_grams!=null&&body.net_weight_grams>body.gross_weight_grams))return json({error:"validation_failed"},422);
 const batch=await env.DB.prepare("SELECT id,customer_order_id,status FROM packing_batches WHERE organization_id=? AND id=?").bind(claims.organization_id,batchId).first();
 if(!batch)return json({error:"packing_batch_not_found"},404);
 if(batch.status!=="OPEN")return json({error:"packing_batch_not_open"},409);
 const items=[];let total=0;const lineIds=new Set();
 for(const item of body.items){
  const qty=Number(item?.quantity);
  if(!validText(item?.order_line_id,80)||!Number.isSafeInteger(qty)||qty<=0||lineIds.has(item.order_line_id))return json({error:"invalid_or_duplicate_carton_item"},422);
  lineIds.add(item.order_line_id);
  const line=await env.DB.prepare("SELECT id,quantity FROM customer_order_lines WHERE organization_id=? AND order_id=? AND id=?").bind(claims.organization_id,batch.customer_order_id,item.order_line_id).first();
  if(!line)return json({error:"order_line_not_found"},404);
  const accepted=await env.DB.prepare("SELECT COALESCE(SUM(q.accepted_quantity),0) AS quantity FROM production_orders p JOIN qc_inspections q ON q.organization_id=p.organization_id AND q.production_order_id=p.id WHERE p.organization_id=? AND p.order_line_id=? AND q.result='PASS'").bind(claims.organization_id,item.order_line_id).first();
  const packed=await env.DB.prepare("SELECT COALESCE(SUM(i.quantity),0) AS quantity FROM packing_carton_items i JOIN packing_cartons c ON c.organization_id=i.organization_id AND c.id=i.carton_id JOIN packing_batches b ON b.organization_id=c.organization_id AND b.id=c.packing_batch_id WHERE i.organization_id=? AND i.order_line_id=?").bind(claims.organization_id,item.order_line_id).first();
  if(Number(packed?.quantity||0)+qty>Number(accepted?.quantity||0))return json({error:"packed_quantity_exceeds_qc_accepted"},409);
  const lots=await env.DB.prepare("SELECT l.id,COALESCE(SUM(m.quantity_delta),0) AS available FROM finished_goods_lots l JOIN production_orders p ON p.organization_id=l.organization_id AND p.id=l.production_order_id LEFT JOIN finished_goods_movements m ON m.organization_id=l.organization_id AND m.lot_id=l.id WHERE l.organization_id=? AND l.order_line_id=? AND p.status='COMPLETED' AND (SELECT COALESCE(SUM(q.accepted_quantity),0) FROM qc_inspections q WHERE q.organization_id=p.organization_id AND q.production_order_id=p.id AND q.result='PASS')>=p.produced_quantity GROUP BY l.id HAVING COALESCE(SUM(m.quantity_delta),0)>0 ORDER BY l.received_at").bind(claims.organization_id,item.order_line_id).all();
  let remaining=qty;const allocations=[];
  for(const lot of lots.results||[]){if(remaining<=0)break;const take=Math.min(remaining,Number(lot.available));if(take>0){allocations.push({lot_id:lot.id,quantity:take});remaining-=take;}}
  if(remaining>0)return json({error:"finished_goods_stock_insufficient_or_qc_not_released"},409);
  items.push({order_line_id:item.order_line_id,quantity:qty,allocations});total+=qty;
 }
 const cartonId=crypto.randomUUID();
 const statements=[env.DB.prepare("INSERT INTO packing_cartons(id,organization_id,packing_batch_id,carton_number,gross_weight_grams,net_weight_grams) VALUES(?,?,?,?,?,?)").bind(cartonId,claims.organization_id,batchId,body.carton_number.trim(),body.gross_weight_grams||null,body.net_weight_grams||null)];
 for(const item of items){
  statements.push(env.DB.prepare("INSERT INTO packing_carton_items(id,organization_id,carton_id,order_line_id,quantity) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),claims.organization_id,cartonId,item.order_line_id,item.quantity));
  for(const allocation of item.allocations)statements.push(env.DB.prepare("INSERT INTO finished_goods_movements(id,organization_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,idempotency_key,posted_by) VALUES(?,?,?,'PACKING_ISSUE',?,'PACKING',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,allocation.lot_id,-allocation.quantity,batchId+":"+cartonId,"packing:"+cartonId+":"+allocation.lot_id,claims.sub));
 }
 statements.push(env.DB.prepare("UPDATE packing_batches SET carton_count=carton_count+1,packed_quantity=packed_quantity+? WHERE organization_id=? AND id=? AND status='OPEN'").bind(total,claims.organization_id,batchId));
 statements.push(env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','packing_carton',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,cartonId,JSON.stringify({batch_id:batchId,carton_number:body.carton_number,items}),requestId()));
 try{await env.DB.batch(statements);}catch(error){if(String(error).includes("UNIQUE"))return json({error:"carton_number_exists_or_stock_already_issued"},409);throw error;}
 return json({data:{id:cartonId,carton_number:body.carton_number,packed_quantity:total}},201);
}
async function packBatch(request,env,claims,batchId){
 const batch=await env.DB.prepare("SELECT id,customer_order_id,status,packed_quantity FROM packing_batches WHERE organization_id=? AND id=?").bind(claims.organization_id,batchId).first();
 if(!batch)return json({error:"packing_batch_not_found"},404);
 if(batch.status!=="OPEN")return json({error:"packing_batch_not_open"},409);
 const totals=await env.DB.prepare("SELECT COALESCE(SUM(quantity),0) AS quantity FROM customer_order_lines WHERE organization_id=? AND order_id=?").bind(claims.organization_id,batch.customer_order_id).first();
 if(Number(batch.packed_quantity)<Number(totals?.quantity||0))return json({error:"packing_quantity_incomplete"},409);
 const result=await env.DB.batch([
  env.DB.prepare("UPDATE packing_batches SET status='PACKED' WHERE organization_id=? AND id=? AND status='OPEN'").bind(claims.organization_id,batchId),
  env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'STATUS_CHANGE','packing_batch',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,batchId,JSON.stringify({status:"OPEN"}),JSON.stringify({status:"PACKED"}),requestId())
 ]);
 if(result[0]?.meta?.changes!==1)return json({error:"packing_batch_conflict"},409);
 return json({data:{id:batchId,status:"PACKED"}});
}
async function listPackingCartons(request,env,claims,batchId){
 const batch=await env.DB.prepare("SELECT id FROM packing_batches WHERE organization_id=? AND id=?").bind(claims.organization_id,batchId).first();
 if(!batch)return json({error:"packing_batch_not_found"},404);
 const result=await env.DB.prepare("SELECT c.id AS carton_id,c.carton_number,c.gross_weight_grams,c.net_weight_grams,i.order_line_id,i.quantity FROM packing_cartons c LEFT JOIN packing_carton_items i ON i.organization_id=c.organization_id AND i.carton_id=c.id WHERE c.organization_id=? AND c.packing_batch_id=? ORDER BY c.carton_number,i.order_line_id").bind(claims.organization_id,batchId).all();
 return json({data:result.results||[]});
}
async function listShipments(request,env,claims){
 const result=await env.DB.prepare("SELECT s.id,s.shipment_number,s.customer_order_id,o.po_number,s.packing_batch_id,s.status,s.carrier,s.tracking_number,s.shipped_at,s.delivered_at FROM shipments s JOIN customer_orders o ON o.organization_id=s.organization_id AND o.id=s.customer_order_id WHERE s.organization_id=? ORDER BY s.created_at DESC LIMIT 200").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function createShipment(request,env,claims){
 const body=await request.json().catch(()=>null);
 if(!body||!validText(body.packing_batch_id,80)||!validText(body.shipment_number,60))return json({error:"validation_failed"},422);
 const batch=await env.DB.prepare("SELECT id,customer_order_id,status FROM packing_batches WHERE organization_id=? AND id=?").bind(claims.organization_id,body.packing_batch_id).first();
 if(!batch)return json({error:"packing_batch_not_found"},404);
 if(batch.status!=="PACKED")return json({error:"packing_batch_not_complete"},409);
 const order=await env.DB.prepare("SELECT id,status FROM customer_orders WHERE organization_id=? AND id=?").bind(claims.organization_id,batch.customer_order_id).first();
 if(!order||order.status!=="PACKING")return json({error:"order_not_in_packing_status"},409);
 const existing=await env.DB.prepare("SELECT id FROM shipments WHERE organization_id=? AND packing_batch_id=? AND status<>'CANCELLED'").bind(claims.organization_id,batch.id).first();
 if(existing)return json({error:"packing_batch_already_shipped"},409);
 const id=crypto.randomUUID();
 try{
  await env.DB.batch([
   env.DB.prepare("INSERT INTO shipments(id,organization_id,customer_order_id,packing_batch_id,shipment_number,created_by) VALUES(?,?,?,?,?,?)").bind(id,claims.organization_id,batch.customer_order_id,batch.id,body.shipment_number.trim(),claims.sub),
   env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','shipment',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({shipment_number:body.shipment_number,packing_batch_id:batch.id}),requestId())
  ]);
 }catch(error){if(String(error).includes("UNIQUE"))return json({error:"shipment_number_exists"},409);throw error;}
 return json({data:{id,shipment_number:body.shipment_number,status:"READY"}},201);
}
async function changeShipmentStatus(request,env,claims,id){
 const body=await request.json().catch(()=>null);
 if(!body||!["SHIPPED","DELIVERED"].includes(body.status))return json({error:"invalid_status"},422);
 const before=await env.DB.prepare("SELECT id,customer_order_id,packing_batch_id,shipment_number,status FROM shipments WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
 if(!before)return json({error:"shipment_not_found"},404);
 if(body.status==="SHIPPED"&&(before.status!=="READY"||!validText(body.carrier,120)||!validText(body.tracking_number,120)))return json({error:"carrier_and_tracking_required_or_invalid_transition"},409);
 if(body.status==="DELIVERED"&&before.status!=="SHIPPED")return json({error:"invalid_shipment_transition"},409);
 if(body.status==="SHIPPED"){
  const order=await env.DB.prepare("SELECT status FROM customer_orders WHERE organization_id=? AND id=?").bind(claims.organization_id,before.customer_order_id).first();
  const batch=await env.DB.prepare("SELECT status FROM packing_batches WHERE organization_id=? AND id=?").bind(claims.organization_id,before.packing_batch_id).first();
  if(order?.status!=="PACKING"||batch?.status!=="PACKED")return json({error:"order_or_packing_batch_not_ready"},409);
 }
 const now=new Date().toISOString();
 const result=await env.DB.batch([
  env.DB.prepare("UPDATE shipments SET status=?,carrier=COALESCE(?,carrier),tracking_number=COALESCE(?,tracking_number),shipped_at=CASE WHEN ?='SHIPPED' THEN ? ELSE shipped_at END,delivered_at=CASE WHEN ?='DELIVERED' THEN ? ELSE delivered_at END WHERE organization_id=? AND id=? AND status=?").bind(body.status,body.carrier||null,body.tracking_number||null,body.status,now,body.status,now,claims.organization_id,id,before.status),
  env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'STATUS_CHANGE','shipment',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({status:before.status}),JSON.stringify({status:body.status,carrier:body.carrier||null,tracking_number:body.tracking_number||null}),requestId()),
  env.DB.prepare("UPDATE customer_orders SET status='SHIPPED',updated_at=? WHERE organization_id=? AND id=? AND status='PACKING' AND ?='SHIPPED'").bind(now,claims.organization_id,before.customer_order_id,body.status),
  env.DB.prepare("UPDATE packing_batches SET status='SHIPPED' WHERE organization_id=? AND id=? AND status='PACKED' AND ?='SHIPPED'").bind(claims.organization_id,before.packing_batch_id,body.status),
  env.DB.prepare("UPDATE customer_orders SET status='CLOSED',updated_at=? WHERE organization_id=? AND id=? AND status='SHIPPED' AND ?='DELIVERED'").bind(now,claims.organization_id,before.customer_order_id,body.status)
 ]);
 if(result[0]?.meta?.changes!==1)return json({error:"shipment_status_conflict"},409);
 return json({data:{id,status:body.status}});
}


async function listSupplierPurchaseOrders(request,env,claims){
 const result=await env.DB.prepare("SELECT p.id,p.po_number,p.supplier_id,s.name AS supplier_name,p.warehouse_id,w.name AS warehouse_name,p.order_date,p.expected_date,p.status,l.id AS line_id,l.material_id,m.code AS material_code,m.name AS material_name,l.ordered_quantity,l.received_quantity,l.unit_cost_minor FROM supplier_purchase_orders p JOIN suppliers s ON s.organization_id=p.organization_id AND s.id=p.supplier_id JOIN warehouses w ON w.organization_id=p.organization_id AND w.id=p.warehouse_id LEFT JOIN supplier_purchase_order_lines l ON l.organization_id=p.organization_id AND l.purchase_order_id=p.id LEFT JOIN materials m ON m.organization_id=l.organization_id AND m.id=l.material_id WHERE p.organization_id=? ORDER BY p.order_date DESC,p.po_number,l.line_number LIMIT 500").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function createSupplierPurchaseOrder(request,env,claims){
 const body=await request.json().catch(()=>null);
 if(!body||!validText(body.po_number,60)||!validText(body.supplier_id,80)||!validText(body.warehouse_id,80)||!isValidDate(body.order_date)||(body.expected_date!=null&&!isValidDate(body.expected_date))||!Array.isArray(body.lines)||body.lines.length<1||body.lines.length>100)return json({error:"validation_failed"},422);
 const [supplier,warehouse]=await Promise.all([
  env.DB.prepare("SELECT id FROM suppliers WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,body.supplier_id).first(),
  env.DB.prepare("SELECT id FROM warehouses WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,body.warehouse_id).first()
 ]);
 if(!supplier||!warehouse)return json({error:"supplier_or_warehouse_not_found"},404);
 const seen=new Set(),lines=[];
 for(const line of body.lines){
  const qty=Number(line?.ordered_quantity),cost=Number(line?.unit_cost_minor??0);
  if(!validText(line?.material_id,80)||!Number.isFinite(qty)||qty<=0||qty>100000000||!Number.isSafeInteger(cost)||cost<0||seen.has(line.material_id))return json({error:"invalid_purchase_order_line"},422);
  const material=await env.DB.prepare("SELECT id FROM materials WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,line.material_id).first();
  if(!material)return json({error:"material_not_found"},404);
  seen.add(line.material_id);lines.push({material_id:line.material_id,ordered_quantity:qty,unit_cost_minor:cost});
 }
 const id=crypto.randomUUID(),statements=[
  env.DB.prepare("INSERT INTO supplier_purchase_orders(id,organization_id,supplier_id,warehouse_id,po_number,order_date,expected_date,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,claims.organization_id,body.supplier_id,body.warehouse_id,body.po_number.trim(),body.order_date,body.expected_date||null,body.notes||null,claims.sub)
 ];
 lines.forEach((line,index)=>statements.push(env.DB.prepare("INSERT INTO supplier_purchase_order_lines(id,organization_id,purchase_order_id,material_id,line_number,ordered_quantity,unit_cost_minor) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID(),claims.organization_id,id,line.material_id,index+1,line.ordered_quantity,line.unit_cost_minor)));
 statements.push(env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','supplier_purchase_order',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({po_number:body.po_number,supplier_id:body.supplier_id,warehouse_id:body.warehouse_id,lines}),requestId()));
 try{await env.DB.batch(statements);}catch(error){if(String(error).includes("UNIQUE"))return json({error:"supplier_po_number_exists"},409);throw error;}
 return json({data:{id,po_number:body.po_number,status:"DRAFT",line_count:lines.length}},201);
}
async function changeSupplierPurchaseOrderStatus(request,env,claims,id){
 const body=await request.json().catch(()=>null);
 if(!body||!["APPROVED","CANCELLED"].includes(body.status))return json({error:"invalid_status"},422);
 const before=await env.DB.prepare("SELECT id,po_number,status FROM supplier_purchase_orders WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
 if(!before)return json({error:"supplier_purchase_order_not_found"},404);
 if(before.status!=="DRAFT")return json({error:"supplier_purchase_order_not_editable"},409);
 const result=await env.DB.batch([
  env.DB.prepare("UPDATE supplier_purchase_orders SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id=? AND id=? AND status='DRAFT'").bind(body.status,claims.organization_id,id),
  env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'STATUS_CHANGE','supplier_purchase_order',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({status:before.status}),JSON.stringify({status:body.status}),requestId())
 ]);
 if(result[0]?.meta?.changes!==1)return json({error:"supplier_po_status_conflict"},409);
 return json({data:{id,status:body.status}});
}
async function listStyleBoms(request,env,claims){
 const result=await env.DB.prepare("SELECT b.id,b.style_id,s.style_code,s.name AS style_name,b.version,b.status,b.effective_from,COUNT(bm.id) AS material_count FROM style_boms b JOIN styles s ON s.organization_id=b.organization_id AND s.id=b.style_id LEFT JOIN style_bom_materials bm ON bm.organization_id=b.organization_id AND bm.bom_id=b.id WHERE b.organization_id=? GROUP BY b.id ORDER BY s.style_code,b.version DESC LIMIT 200").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function createStyleBom(request,env,claims){
 const body=await request.json().catch(()=>null);
 if(!body||!validText(body.style_id,80)||!validText(body.version,40)||!Array.isArray(body.lines)||body.lines.length<1||body.lines.length>100||(body.effective_from!=null&&!isValidDate(body.effective_from)))return json({error:"validation_failed"},422);
 const style=await env.DB.prepare("SELECT id FROM styles WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,body.style_id).first();
 if(!style)return json({error:"style_not_found"},404);
 const seen=new Set(),lines=[];
 for(const line of body.lines){
  const qty=Number(line?.quantity_per_unit),waste=Number(line?.wastage_percent??0);
  if(!validText(line?.material_id,80)||!Number.isFinite(qty)||qty<=0||!Number.isFinite(waste)||waste<0||waste>100||seen.has(line.material_id))return json({error:"invalid_bom_line"},422);
  const material=await env.DB.prepare("SELECT id FROM materials WHERE organization_id=? AND id=? AND is_active=1").bind(claims.organization_id,line.material_id).first();
  if(!material)return json({error:"material_not_found"},404);
  seen.add(line.material_id);lines.push({material_id:line.material_id,quantity_per_unit:qty,wastage_percent:waste});
 }
 const id=crypto.randomUUID(),statements=[
  env.DB.prepare("INSERT INTO style_boms(id,organization_id,style_id,version,effective_from,created_by) VALUES(?,?,?,?,?,?)").bind(id,claims.organization_id,body.style_id,body.version.trim(),body.effective_from||null,claims.sub)
 ];
 lines.forEach(line=>statements.push(env.DB.prepare("INSERT INTO style_bom_materials(id,organization_id,bom_id,material_id,quantity_per_unit,wastage_percent) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),claims.organization_id,id,line.material_id,line.quantity_per_unit,line.wastage_percent)));
 statements.push(env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,after_json,request_id) VALUES(?,?,?,?, 'CREATE','style_bom',?,?,?)").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({style_id:body.style_id,version:body.version,lines}),requestId()));
 try{await env.DB.batch(statements);}catch(error){if(String(error).includes("UNIQUE"))return json({error:"bom_version_exists"},409);throw error;}
 return json({data:{id,style_id:body.style_id,version:body.version,status:"DRAFT",line_count:lines.length}},201);
}
async function activateStyleBom(env,claims,id){
 const bom=await env.DB.prepare("SELECT id,style_id,status FROM style_boms WHERE organization_id=? AND id=?").bind(claims.organization_id,id).first();
 if(!bom)return json({error:"bom_not_found"},404);
 if(bom.status==="OBSOLETE")return json({error:"bom_obsolete"},409);
 const lines=await env.DB.prepare("SELECT COUNT(*) AS total FROM style_bom_materials WHERE organization_id=? AND bom_id=?").bind(claims.organization_id,id).first();
 if(Number(lines?.total||0)<1)return json({error:"bom_requires_material_lines"},409);
 const result=await env.DB.batch([
  env.DB.prepare("UPDATE style_boms SET status='OBSOLETE' WHERE organization_id=? AND style_id=? AND status='ACTIVE' AND id<>?").bind(claims.organization_id,bom.style_id,id),
  env.DB.prepare("UPDATE style_boms SET status='ACTIVE' WHERE organization_id=? AND id=? AND status IN ('DRAFT','ACTIVE')").bind(claims.organization_id,id),
  env.DB.prepare("INSERT INTO audit_logs(id,organization_id,branch_id,actor_user_id,action,entity_type,entity_id,before_json,after_json,request_id) SELECT ?,?,?,?,'STATUS_CHANGE','style_bom',?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),claims.organization_id,claims.branch_id||null,claims.sub,id,JSON.stringify({status:bom.status}),JSON.stringify({status:"ACTIVE"}),requestId())
 ]);
 if(result[1]?.meta?.changes!==1)return json({error:"bom_activation_conflict"},409);
 return json({data:{id,status:"ACTIVE"}});
}

async function finishedGoodsBalances(request,env,claims){
 const result=await env.DB.prepare("SELECT l.id AS lot_id,l.lot_number,l.style_id,s.style_code,s.name AS style_name,l.order_line_id,l.production_order_id,p.job_number,l.warehouse_id,w.name AS warehouse_name,p.produced_quantity,COALESCE(SUM(m.quantity_delta),0) AS quantity_on_hand,COALESCE((SELECT SUM(q.accepted_quantity) FROM qc_inspections q WHERE q.organization_id=p.organization_id AND q.production_order_id=p.id AND q.result='PASS'),0) AS qc_accepted_quantity,CASE WHEN COALESCE((SELECT SUM(q.accepted_quantity) FROM qc_inspections q WHERE q.organization_id=p.organization_id AND q.production_order_id=p.id AND q.result='PASS'),0)>=p.produced_quantity THEN 'QC_RELEASED' ELSE 'QC_HOLD' END AS qc_status FROM finished_goods_lots l JOIN styles s ON s.organization_id=l.organization_id AND s.id=l.style_id JOIN warehouses w ON w.organization_id=l.organization_id AND w.id=l.warehouse_id JOIN production_orders p ON p.organization_id=l.organization_id AND p.id=l.production_order_id LEFT JOIN finished_goods_movements m ON m.organization_id=l.organization_id AND m.lot_id=l.id WHERE l.organization_id=? GROUP BY l.id ORDER BY l.received_at DESC LIMIT 500").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function listInventoryMovements(request,env,claims){
 const result=await env.DB.prepare("SELECT sm.id,sm.movement_type,sm.quantity_delta,sm.reference_type,sm.reference_id,sm.idempotency_key,sm.posted_at,sm.posted_by,l.lot_number,m.code AS material_code,m.name AS material_name,w.code AS warehouse_code,w.name AS warehouse_name FROM stock_movements sm JOIN inventory_lots l ON l.organization_id=sm.organization_id AND l.id=sm.lot_id JOIN materials m ON m.organization_id=l.organization_id AND m.id=l.material_id JOIN warehouses w ON w.organization_id=l.organization_id AND w.id=l.warehouse_id WHERE sm.organization_id=? ORDER BY sm.posted_at DESC LIMIT 500").bind(claims.organization_id).all();
 return json({data:result.results||[]});
}
async function listStyles(request, env, claims) {
  const result = await env.DB.prepare(
    "SELECT id, style_code, name, product_type, season, description, is_active FROM styles WHERE organization_id = ? ORDER BY style_code LIMIT 100"
  ).bind(claims.organization_id).all();
  return json({ data: result.results || [] });
}

async function createStyle(request, env, claims) {
  const body = await request.json().catch(() => null);
  const productType = typeof body?.product_type === "string" && body.product_type.trim() ? body.product_type.trim() : null;
  const season = typeof body?.season === "string" && body.season.trim() ? body.season.trim() : null;
  const description = typeof body?.description === "string" && body.description.trim() ? body.description.trim() : null;
  if (!body || !validText(body.style_code, 60) || !validText(body.name, 160) ||
      (body.product_type != null && typeof body.product_type !== "string") ||
      (body.season != null && typeof body.season !== "string") ||
      (body.description != null && typeof body.description !== "string") ||
      (productType != null && productType.length > 80) ||
      (season != null && season.length > 40) ||
      (description != null && description.length > 2000)) {
    return json({ error: "validation_failed", fields: ["style_code", "name", "product_type", "season", "description"] }, 422);
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO styles (id, organization_id, style_code, name, product_type, season, description) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, claims.organization_id, body.style_code.trim(), body.name.trim(), productType, season, description),
      env.DB.prepare(
        "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_json, request_id) VALUES (?, ?, ?, ?, 'CREATE', 'style', ?, ?, ?)"
      ).bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub,
        id, JSON.stringify({ style_code: body.style_code.trim(), name: body.name.trim() }), requestId())
    ]);
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "style_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id, style_code: body.style_code.trim(), name: body.name.trim() } }, 201);
}

async function updateStyle(request, env, claims, styleId) {
  const body = await request.json().catch(() => null);
  const productType = typeof body?.product_type === "string" && body.product_type.trim() ? body.product_type.trim() : null;
  const season = typeof body?.season === "string" && body.season.trim() ? body.season.trim() : null;
  const description = typeof body?.description === "string" && body.description.trim() ? body.description.trim() : null;
  if (!body || !validText(body.style_code, 60) || !validText(body.name, 160) ||
      (body.product_type != null && typeof body.product_type !== "string") ||
      (body.season != null && typeof body.season !== "string") ||
      (body.description != null && typeof body.description !== "string") ||
      (productType != null && productType.length > 80) || (season != null && season.length > 40) ||
      (description != null && description.length > 2000)) {
    return json({ error: "validation_failed", fields: ["style_code", "name", "product_type", "season", "description"] }, 422);
  }
  const before = await env.DB.prepare("SELECT id, style_code, name, product_type, season, description, is_active FROM styles WHERE organization_id = ? AND id = ? LIMIT 1")
    .bind(claims.organization_id, styleId).first();
  if (!before) return json({ error: "style_not_found" }, 404);
  if (before.is_active !== 1) return json({ error: "style_archived" }, 409);
  try {
    const results = await env.DB.batch([
      env.DB.prepare("UPDATE styles SET style_code = ?, name = ?, product_type = ?, season = ?, description = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND id = ? AND is_active = 1")
        .bind(body.style_code.trim(), body.name.trim(), productType, season, description, claims.organization_id, styleId),
      env.DB.prepare("INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'UPDATE', 'style', ?, ?, ?, ? WHERE changes() = 1")
        .bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub, styleId,
          JSON.stringify({ style_code: before.style_code, name: before.name, product_type: before.product_type, season: before.season, description: before.description }),
          JSON.stringify({ style_code: body.style_code.trim(), name: body.name.trim(), product_type: productType, season, description }), requestId())
    ]);
    if (results[0]?.meta?.changes !== 1) return json({ error: "style_update_conflict" }, 409);
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "style_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id: styleId, style_code: body.style_code.trim(), name: body.name.trim(), product_type: productType, season, description } });
}

async function listOrders(request, env, claims) {
  const result = await env.DB.prepare(
    "SELECT id, po_number, buyer_id, order_date, ex_factory_date, currency_code, status, notes, created_at FROM customer_orders WHERE organization_id = ? ORDER BY order_date DESC, created_at DESC LIMIT 100"
  ).bind(claims.organization_id).all();
  return json({ data: result.results || [] });
}

async function createOrder(request, env, claims) {
  const body = await request.json().catch(() => null);
  if (!body || !validText(body.po_number, 60) || !validText(body.buyer_id, 80) ||
      !isValidDate(body.order_date) ||
      (body.ex_factory_date != null && (!isValidDate(body.ex_factory_date) || body.ex_factory_date < body.order_date)) ||
      (body.currency_code != null && !/^[A-Z]{3}$/.test(body.currency_code)) ||
      (body.notes != null && (typeof body.notes !== "string" || body.notes.length > 1000)) ||
      !Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 100) {
    return json({ error: "validation_failed", fields: ["po_number", "buyer_id", "order_date", "lines"] }, 422);
  }
  const buyer = await env.DB.prepare(
    "SELECT id FROM buyers WHERE organization_id = ? AND id = ? AND is_active = 1"
  ).bind(claims.organization_id, body.buyer_id).first();
  if (!buyer) return json({ error: "buyer_not_found" }, 422);

  for (const line of body.lines) {
    if (!line || !validText(line.style_id, 80) || !validText(line.color_code, 30) ||
        !validText(line.color_name, 80) || !Number.isSafeInteger(line.quantity) || line.quantity <= 0 ||
        !Number.isSafeInteger(line.unit_price_minor ?? 0) || (line.unit_price_minor ?? 0) < 0 ||
        (line.sizes != null && (!Array.isArray(line.sizes) || line.sizes.length > 30))) {
      return json({ error: "invalid_order_line" }, 422);
    }
    const style = await env.DB.prepare(
      "SELECT id FROM styles WHERE organization_id = ? AND id = ? AND is_active = 1"
    ).bind(claims.organization_id, line.style_id).first();
    if (!style) return json({ error: "style_not_found" }, 422);
    let sizeTotal = 0;
    const sizeCodes = new Set();
    for (const size of line.sizes || []) {
      if (!validText(size.size_code, 20) || !Number.isSafeInteger(size.quantity) || size.quantity < 0) {
        return json({ error: "invalid_size_quantity" }, 422);
      }
      const sizeCode = size.size_code.trim().toUpperCase();
      if (sizeCodes.has(sizeCode)) return json({ error: "duplicate_size_code" }, 422);
      sizeCodes.add(sizeCode);
      sizeTotal += size.quantity;
    }
    if (line.sizes?.length && sizeTotal !== line.quantity) {
      return json({ error: "size_quantities_must_equal_line_quantity" }, 422);
    }
  }

  const orderId = crypto.randomUUID();
  const statements = [env.DB.prepare(
    "INSERT INTO customer_orders (id, organization_id, branch_id, buyer_id, po_number, order_date, ex_factory_date, currency_code, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(orderId, claims.organization_id, claims.branch_id || null, body.buyer_id,
    body.po_number.trim(), body.order_date, body.ex_factory_date || null,
    body.currency_code || "IDR", body.notes || null, claims.sub)];

  for (let index = 0; index < body.lines.length; index++) {
    const line = body.lines[index];
    const lineId = crypto.randomUUID();
    statements.push(env.DB.prepare(
      "INSERT INTO customer_order_lines (id, organization_id, order_id, style_id, line_number, color_code, color_name, quantity, unit_price_minor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(lineId, claims.organization_id, orderId, line.style_id, index + 1,
      line.color_code.trim(), line.color_name.trim(), line.quantity, line.unit_price_minor ?? 0));
    for (const size of line.sizes || []) {
      statements.push(env.DB.prepare(
        "INSERT INTO order_size_quantities (id, organization_id, order_line_id, size_code, quantity) VALUES (?, ?, ?, ?, ?)"
      ).bind(crypto.randomUUID(), claims.organization_id, lineId, size.size_code.trim(), size.quantity));
    }
  }
  const auditId = crypto.randomUUID();
  statements.push(env.DB.prepare(
    "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_json, request_id) VALUES (?, ?, ?, ?, 'CREATE', 'customer_order', ?, ?, ?)"
  ).bind(auditId, claims.organization_id, claims.branch_id || null, claims.sub,
    orderId, JSON.stringify({ po_number: body.po_number.trim(), line_count: body.lines.length }), requestId()));
  try {
    await env.DB.batch(statements);
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "po_number_exists" }, 409);
    throw error;
  }
  return json({ data: { id: orderId, po_number: body.po_number.trim(), status: "DRAFT" } }, 201);
}


async function updateOrder(request, env, claims, orderId) {
  const body = await request.json().catch(() => null);
  if (!body || !validText(body.po_number, 60) || !validText(body.buyer_id, 80) ||
      !isValidDate(body.order_date) ||
      (body.ex_factory_date != null && (!isValidDate(body.ex_factory_date) || body.ex_factory_date < body.order_date)) ||
      (body.currency_code != null && !/^[A-Z]{3}$/.test(body.currency_code)) ||
      (body.notes != null && (typeof body.notes !== "string" || body.notes.length > 1000)) ||
      !Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 100) {
    return json({ error: "validation_failed", fields: ["po_number", "buyer_id", "order_date", "lines"] }, 422);
  }

  const before = await env.DB.prepare(
    "SELECT id, po_number, buyer_id, order_date, ex_factory_date, currency_code, status, notes FROM customer_orders WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, orderId).first();
  if (!before) return json({ error: "order_not_found" }, 404);
  if (before.status !== "DRAFT") return json({ error: "order_not_editable", status: before.status }, 409);

  const buyer = await env.DB.prepare(
    "SELECT id FROM buyers WHERE organization_id = ? AND id = ? AND is_active = 1"
  ).bind(claims.organization_id, body.buyer_id).first();
  if (!buyer) return json({ error: "buyer_not_found" }, 422);

  for (const line of body.lines) {
    if (!line || !validText(line.style_id, 80) || !validText(line.color_code, 30) ||
        !validText(line.color_name, 80) || !Number.isSafeInteger(line.quantity) || line.quantity <= 0 ||
        !Number.isSafeInteger(line.unit_price_minor ?? 0) || (line.unit_price_minor ?? 0) < 0 ||
        (line.sizes != null && (!Array.isArray(line.sizes) || line.sizes.length > 30))) {
      return json({ error: "invalid_order_line" }, 422);
    }
    const style = await env.DB.prepare(
      "SELECT id FROM styles WHERE organization_id = ? AND id = ? AND is_active = 1"
    ).bind(claims.organization_id, line.style_id).first();
    if (!style) return json({ error: "style_not_found" }, 422);
    let sizeTotal = 0;
    const sizeCodes = new Set();
    for (const size of line.sizes || []) {
      if (!validText(size.size_code, 20) || !Number.isSafeInteger(size.quantity) || size.quantity < 0 ||
          sizeCodes.has(size.size_code.trim())) {
        return json({ error: "invalid_size_quantity" }, 422);
      }
      sizeCodes.add(size.size_code.trim());
      sizeTotal += size.quantity;
    }
    if (line.sizes?.length && sizeTotal !== line.quantity) {
      return json({ error: "size_quantities_must_equal_line_quantity" }, 422);
    }
  }

  const after = {
    po_number: body.po_number.trim(),
    buyer_id: body.buyer_id,
    order_date: body.order_date,
    ex_factory_date: body.ex_factory_date || null,
    currency_code: body.currency_code || "IDR",
    notes: body.notes?.trim() || null,
    line_count: body.lines.length
  };
  const statements = [
    env.DB.prepare(
      "UPDATE customer_orders SET buyer_id = ?, po_number = ?, order_date = ?, ex_factory_date = ?, currency_code = ?, notes = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND id = ? AND status = 'DRAFT'"
    ).bind(body.buyer_id, after.po_number, body.order_date, after.ex_factory_date,
      after.currency_code, after.notes, claims.organization_id, orderId),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'UPDATE', 'customer_order', ?, ?, ?, ? WHERE changes() = 1"
    ).bind(crypto.randomUUID(), claims.organization_id, claims.branch_id || null, claims.sub, orderId,
      JSON.stringify({ po_number: before.po_number, buyer_id: before.buyer_id, order_date: before.order_date,
        ex_factory_date: before.ex_factory_date, currency_code: before.currency_code, notes: before.notes }),
      JSON.stringify(after), requestId()),
    env.DB.prepare(
      "DELETE FROM order_size_quantities WHERE organization_id = ? AND order_line_id IN (SELECT l.id FROM customer_order_lines l JOIN customer_orders o ON o.organization_id = l.organization_id AND o.id = l.order_id WHERE l.organization_id = ? AND l.order_id = ? AND o.status = 'DRAFT')"
    ).bind(claims.organization_id, claims.organization_id, orderId),
    env.DB.prepare(
      "DELETE FROM customer_order_lines WHERE organization_id = ? AND order_id = ? AND EXISTS (SELECT 1 FROM customer_orders o WHERE o.organization_id = ? AND o.id = ? AND o.status = 'DRAFT')"
    ).bind(claims.organization_id, orderId, claims.organization_id, orderId)
  ];

  for (let index = 0; index < body.lines.length; index++) {
    const line = body.lines[index];
    const lineId = crypto.randomUUID();
    statements.push(env.DB.prepare(
      "INSERT INTO customer_order_lines (id, organization_id, order_id, style_id, line_number, color_code, color_name, quantity, unit_price_minor) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM customer_orders WHERE organization_id = ? AND id = ? AND status = 'DRAFT')"
    ).bind(lineId, claims.organization_id, orderId, line.style_id, index + 1,
      line.color_code.trim(), line.color_name.trim(), line.quantity, line.unit_price_minor ?? 0,
      claims.organization_id, orderId));
    for (const size of line.sizes || []) {
      statements.push(env.DB.prepare(
        "INSERT INTO order_size_quantities (id, organization_id, order_line_id, size_code, quantity) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM customer_order_lines WHERE organization_id = ? AND id = ?)"
      ).bind(crypto.randomUUID(), claims.organization_id, lineId, size.size_code.trim(), size.quantity,
        claims.organization_id, lineId));
    }
  }

  try {
    const results = await env.DB.batch(statements);
    if (results[0]?.meta?.changes !== 1) {
      return json({ error: "order_update_conflict" }, 409);
    }
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "po_number_exists" }, 409);
    throw error;
  }
  return json({ data: { id: orderId, ...after, status: "DRAFT" } });
}


const ORDER_TRANSITIONS = {
  DRAFT: ["SUBMITTED", "CANCELLED"],
  SUBMITTED: ["APPROVED", "CANCELLED"],
  APPROVED: ["IN_PRODUCTION", "CANCELLED"],
  IN_PRODUCTION: ["QC_HOLD", "CANCELLED"],
  QC_HOLD: ["IN_PRODUCTION"],
  PACKING: [],
  SHIPPED: [],
  CLOSED: [],
  CANCELLED: []
};

async function getOrder(request, env, claims, orderId) {
  const order = await env.DB.prepare(
    "SELECT o.id, o.po_number, o.order_date, o.ex_factory_date, o.currency_code, o.status, o.notes, o.created_at, b.id AS buyer_id, b.code AS buyer_code, b.name AS buyer_name FROM customer_orders o JOIN buyers b ON b.organization_id = o.organization_id AND b.id = o.buyer_id WHERE o.organization_id = ? AND o.id = ? LIMIT 1"
  ).bind(claims.organization_id, orderId).first();
  if (!order) return json({ error: "order_not_found" }, 404);
  const lines = await env.DB.prepare(
    "SELECT l.id, l.line_number, l.style_id, s.style_code, s.name AS style_name, l.color_code, l.color_name, l.quantity, l.unit_price_minor FROM customer_order_lines l JOIN styles s ON s.organization_id = l.organization_id AND s.id = l.style_id WHERE l.organization_id = ? AND l.order_id = ? ORDER BY l.line_number"
  ).bind(claims.organization_id, orderId).all();
  const lineRows = lines.results || [];
  for (const line of lineRows) {
    const sizes = await env.DB.prepare(
      "SELECT size_code, quantity FROM order_size_quantities WHERE organization_id = ? AND order_line_id = ? ORDER BY size_code"
    ).bind(claims.organization_id, line.id).all();
    line.sizes = sizes.results || [];
  }
  return json({ data: { ...order, lines: lineRows } });
}

async function changeOrderStatus(request, env, claims, orderId) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.status !== "string" || !Object.hasOwn(ORDER_TRANSITIONS, body.status) ||
      (body.notes != null && (typeof body.notes !== "string" || body.notes.length > 1000))) {
    return json({ error: "validation_failed" }, 422);
  }
  const current = await env.DB.prepare(
    "SELECT id, status FROM customer_orders WHERE organization_id = ? AND id = ? LIMIT 1"
  ).bind(claims.organization_id, orderId).first();
  if (!current) return json({ error: "order_not_found" }, 404);
  if (!ORDER_TRANSITIONS[current.status]?.includes(body.status)) {
    return json({ error: "invalid_status_transition", current_status: current.status, requested_status: body.status }, 409);
  }
  const auditId = crypto.randomUUID();
  const statements = [
    env.DB.prepare(
      "UPDATE customer_orders SET status = ?, notes = COALESCE(?, notes), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE organization_id = ? AND id = ? AND status = ?"
    ).bind(body.status, body.notes ?? null, claims.organization_id, orderId, current.status),
    env.DB.prepare(
      "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) SELECT ?, ?, ?, ?, 'STATUS_CHANGE', 'customer_order', ?, ?, ?, ? WHERE changes() = 1"
    ).bind(auditId, claims.organization_id, claims.branch_id || null, claims.sub, orderId,
      JSON.stringify({ status: current.status }), JSON.stringify({ status: body.status }), requestId())
  ];
  const results = await env.DB.batch(statements);
  if (results[0]?.meta?.changes !== 1) {
    return json({ error: "concurrent_status_change", current_status: current.status }, 409);
  }
  return json({ data: { id: orderId, previous_status: current.status, status: body.status } });
}

export async function handleGarmentApi(request, env) {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  if (url.pathname === "/api/v1/health" && method === "GET") {
    return json({ service: "garment-management-api", status: "ok" });
  }
  if (url.pathname === "/api/v1/auth/login" && method === "POST") return login(request, env);
  if (url.pathname === "/api/v1/auth/refresh" && method === "POST") return refresh(request, env);
  if (url.pathname === "/api/v1/auth/logout" && method === "POST") return logout(request, env);
  if (url.pathname === "/api/v1/auth/password/change" && method === "POST") return changePassword(request, env);
  const buyerUpdate = /^\/api\/v1\/garment\/buyers\/([A-Za-z0-9-]+)$/.exec(url.pathname);
  const styleUpdate = /^\/api\/v1\/garment\/styles\/([A-Za-z0-9-]+)$/.exec(url.pathname);
  const materialUpdate = /^\/api\/v1\/garment\/materials\/([A-Za-z0-9-]+)$/.exec(url.pathname);
  const materialArchive = /^\/api\/v1\/garment\/materials\/([A-Za-z0-9-]+)\/archive$/.exec(url.pathname);
  const warehouseUpdate = /^\/api\/v1\/garment\/warehouses\/([A-Za-z0-9-]+)$/.exec(url.pathname);
  const warehouseArchive = /^\/api\/v1\/garment\/warehouses\/([A-Za-z0-9-]+)\/archive$/.exec(url.pathname);
  if (materialArchive && method === "POST") { const auth=await authenticate(request,env,"garment:materials:write"); if(auth.error)return auth.error; try{return await archiveMaterial(env,auth.claims,materialArchive[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);} }
  if (warehouseArchive && method === "POST") { const auth=await authenticate(request,env,"garment:warehouses:write"); if(auth.error)return auth.error; try{return await archiveWarehouse(env,auth.claims,warehouseArchive[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);} }
  if (materialUpdate && method === "PATCH") { const auth=await authenticate(request,env,"garment:materials:write"); if(auth.error)return auth.error; try{return await saveMaterial(request,env,auth.claims,materialUpdate[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);} }
  if (warehouseUpdate && method === "PATCH") { const auth=await authenticate(request,env,"garment:warehouses:write"); if(auth.error)return auth.error; try{return await saveWarehouse(request,env,auth.claims,warehouseUpdate[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);} }
  const cartonListRoute = /^\/api\/v1\/garment\/packing\/batches\/([A-Za-z0-9-]+)\/cartons$/.exec(url.pathname);
  if(cartonListRoute&&method==="GET"){const auth=await authenticate(request,env,"garment:packing:read");if(auth.error)return auth.error;try{return await listPackingCartons(request,env,auth.claims,cartonListRoute[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  const cartonRoute = /^\/api\/v1\/garment\/packing\/batches\/([A-Za-z0-9-]+)\/cartons$/.exec(url.pathname);
  const packingStatus = /^\/api\/v1\/garment\/packing\/batches\/([A-Za-z0-9-]+)\/status$/.exec(url.pathname);
  const shipmentStatus = /^\/api\/v1\/garment\/shipments\/([A-Za-z0-9-]+)\/status$/.exec(url.pathname);
  if(cartonRoute&&method==="POST"){const auth=await authenticate(request,env,"garment:packing:write");if(auth.error)return auth.error;try{return await addPackingCarton(request,env,auth.claims,cartonRoute[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  if(packingStatus&&method==="PATCH"){const auth=await authenticate(request,env,"garment:packing:write");if(auth.error)return auth.error;try{return await packBatch(request,env,auth.claims,packingStatus[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  if(shipmentStatus&&method==="PATCH"){const auth=await authenticate(request,env,"garment:shipments:write");if(auth.error)return auth.error;try{return await changeShipmentStatus(request,env,auth.claims,shipmentStatus[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  const qcResolve = /^\/api\/v1\/garment\/qc\/inspections\/([A-Za-z0-9-]+)\/resolve$/.exec(url.pathname);
  if(qcResolve&&method==="PATCH"){const auth=await authenticate(request,env,"garment:qc:write");if(auth.error)return auth.error;try{return await resolveQcRework(request,env,auth.claims,qcResolve[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  const productionStatus = /^\/api\/v1\/garment\/production\/orders\/([A-Za-z0-9-]+)\/status$/.exec(url.pathname);
  if(productionStatus&&method==="PATCH"){const auth=await authenticate(request,env,"garment:production:write");if(auth.error)return auth.error;try{return await changeProductionStatus(request,env,auth.claims,productionStatus[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  const supplierPoStatus = /^\/api\/v1\/garment\/procurement\/purchase-orders\/([A-Za-z0-9-]+)\/status$/.exec(url.pathname);
  const bomActivate = /^\/api\/v1\/garment\/boms\/([A-Za-z0-9-]+)\/activate$/.exec(url.pathname);
  if(supplierPoStatus&&method==="PATCH"){const auth=await authenticate(request,env,"garment:procurement:write");if(auth.error)return auth.error;try{return await changeSupplierPurchaseOrderStatus(request,env,auth.claims,supplierPoStatus[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  if(bomActivate&&method==="POST"){const auth=await authenticate(request,env,"garment:bom:write");if(auth.error)return auth.error;try{return await activateStyleBom(env,auth.claims,bomActivate[1]);}catch{return json({error:"internal_error",request_id:requestId()},500);}}
  const supplierUpdate = /^\/api\/v1\/garment\/suppliers\/([A-Za-z0-9-]+)$/.exec(url.pathname);
  const supplierArchive = /^\/api\/v1\/garment\/suppliers\/([A-Za-z0-9-]+)\/archive$/.exec(url.pathname);
  if (supplierArchive && method === "POST") {
    const auth = await authenticate(request, env, "garment:suppliers:write");
    if (auth.error) return auth.error;
    try { return await archiveSupplier(env, auth.claims, supplierArchive[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  if (supplierUpdate && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:suppliers:write");
    if (auth.error) return auth.error;
    try { return await updateSupplier(request, env, auth.claims, supplierUpdate[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  if (buyerUpdate && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:buyers:write");
    if (auth.error) return auth.error;
    try { return await updateBuyer(request, env, auth.claims, buyerUpdate[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const buyerArchive = /^\/api\/v1\/garment\/buyers\/([A-Za-z0-9-]+)\/archive$/.exec(url.pathname);
  if (buyerArchive && method === "POST") {
    const auth = await authenticate(request, env, "garment:buyers:write");
    if (auth.error) return auth.error;
    try { return await archiveBuyer(env, auth.claims, buyerArchive[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const styleArchive = /^\/api\/v1\/garment\/styles\/([A-Za-z0-9-]+)\/archive$/.exec(url.pathname);
  if (styleArchive && method === "POST") {
    const auth = await authenticate(request, env, "garment:styles:write");
    if (auth.error) return auth.error;
    try { return await archiveStyle(env, auth.claims, styleArchive[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  if (styleUpdate && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:styles:write");
    if (auth.error) return auth.error;
    try { return await updateStyle(request, env, auth.claims, styleUpdate[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const orderDetail = /^\/api\/v1\/garment\/orders\/([A-Za-z0-9-]+)$/.exec(url.pathname);
  const orderStatus = /^\/api\/v1\/garment\/orders\/([A-Za-z0-9-]+)\/status$/.exec(url.pathname);
  if (orderDetail && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:orders:write");
    if (auth.error) return auth.error;
    try { return await updateOrder(request, env, auth.claims, orderDetail[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  if (orderDetail && method === "GET") {
    const auth = await authenticate(request, env, "garment:orders:read");
    if (auth.error) return auth.error;
    try { return await getOrder(request, env, auth.claims, orderDetail[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  if (orderStatus && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:orders:status");
    if (auth.error) return auth.error;
    try { return await changeOrderStatus(request, env, auth.claims, orderStatus[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  if (url.pathname === "/api/v1/garment/users" && method === "POST") {
    const auth = await authenticate(request, env, "garment:users:manage");
    if (auth.error) return auth.error;
    try { return await createOrganizationUser(request, env, auth.claims, auth.permissions); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const userPasswordResetMatch = /^\/api\/v1\/garment\/users\/([^/]+)\/password-reset$/.exec(url.pathname);
  if (userPasswordResetMatch && method === "POST") {
    const auth = await authenticate(request, env, "garment:users:manage");
    if (auth.error) return auth.error;
    try { return await resetOrganizationUserPassword(env, auth.claims, userPasswordResetMatch[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const userRolesMatch = /^\/api\/v1\/garment\/users\/([^/]+)\/roles$/.exec(url.pathname);
  if (userRolesMatch && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:users:manage");
    if (auth.error) return auth.error;
    try { return await updateOrganizationUserRoles(request, env, auth.claims, auth.permissions, userRolesMatch[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const userProfileMatch = /^\/api\/v1\/garment\/users\/([^/]+)$/.exec(url.pathname);
  if (userProfileMatch && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:users:manage");
    if (auth.error) return auth.error;
    try { return await updateOrganizationUserProfile(request, env, auth.claims, userProfileMatch[1]); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const userStatusMatch = /^\/api\/v1\/garment\/users\/([^/]+)\/status$/.exec(url.pathname);
  if (userStatusMatch && method === "PATCH") {
    const auth = await authenticate(request, env, "garment:users:manage");
    if (auth.error) return auth.error;
    try { return await updateOrganizationUserStatus(request, env, auth.claims); }
    catch { return json({ error: "internal_error", request_id: requestId() }, 500); }
  }
  const routes = {
    "/api/v1/garment/users": { GET: ["garment:users:manage", listOrganizationUsers] },
    "/api/v1/garment/roles": { GET: ["garment:users:manage", listOrganizationRoles] },
    "/api/v1/garment/buyers": { GET: ["garment:buyers:read", listBuyers], POST: ["garment:buyers:write", createBuyer] },
    "/api/v1/garment/materials": { GET: ["garment:materials:read", listMaterials], POST: ["garment:materials:write", saveMaterial] },
    "/api/v1/garment/warehouses": { GET: ["garment:warehouses:read", listWarehouses], POST: ["garment:warehouses:write", saveWarehouse] },
    "/api/v1/garment/suppliers": { GET: ["garment:suppliers:read", listSuppliers], POST: ["garment:suppliers:write", createSupplier] },
    "/api/v1/garment/styles": { GET: ["garment:styles:read", listStyles], POST: ["garment:styles:write", createStyle] },
    "/api/v1/garment/orders": { GET: ["garment:orders:read", listOrders], POST: ["garment:orders:write", createOrder] },
    "/api/v1/garment/procurement/purchase-orders": { GET: ["garment:procurement:read", listSupplierPurchaseOrders], POST: ["garment:procurement:write", createSupplierPurchaseOrder] },
    "/api/v1/garment/boms": { GET: ["garment:bom:read", listStyleBoms], POST: ["garment:bom:write", createStyleBom] },
    "/api/v1/garment/production/orders": { GET: ["garment:production:read", listProductionOrders], POST: ["garment:production:write", createProductionOrder] },
    "/api/v1/garment/packing/batches": { GET: ["garment:packing:read", listPackingBatches], POST: ["garment:packing:write", createPackingBatch] },
    "/api/v1/garment/shipments": { GET: ["garment:shipments:read", listShipments], POST: ["garment:shipments:write", createShipment] },
    "/api/v1/garment/qc/inspections": { GET: ["garment:qc:read", listQcInspections], POST: ["garment:qc:write", createQcInspection] },
    "/api/v1/garment/inventory/finished-goods": { GET: ["garment:inventory:read", finishedGoodsBalances] },
    "/api/v1/garment/inventory/movements": { GET: ["garment:inventory:read", listInventoryMovements] },
    "/api/v1/garment/inventory/balances": { GET: ["garment:inventory:read", inventoryBalances] },
    "/api/v1/garment/inventory/receipts": { POST: ["garment:inventory:write", receiveInventory] },
    "/api/v1/garment/inventory/issues": { POST: ["garment:inventory:write", issueInventory] }
  };
  const route = routes[url.pathname]?.[method];
  if (!route) return json({ error: "not_found" }, 404);
  const auth = await authenticate(request, env, route[0]);
  if (auth.error) return auth.error;
  try {
    return await route[1](request, env, auth.claims);
  } catch (error) {
    return json({ error: "internal_error", request_id: requestId() }, 500);
  }
}
