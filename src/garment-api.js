const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

function base64UrlToBytes(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function verifyAccessToken(token, secret) {
  if (!secret || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedPayload, signature] = parts;
  let header;
  let claims;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(encodedHeader)));
    claims = JSON.parse(new TextDecoder().decode(base64UrlToBytes(encodedPayload)));
  } catch {
    return null;
  }
  if (header.alg !== "HS256" || header.typ !== "JWT") return null;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "HMAC", key, base64UrlToBytes(signature), new TextEncoder().encode(encodedHeader + "." + encodedPayload)
  );
  const now = Math.floor(Date.now() / 1000);
  if (!valid || !claims || typeof claims.sub !== "string" ||
      typeof claims.organization_id !== "string" || !claims.organization_id ||
      !Number.isFinite(claims.exp) || claims.exp <= now ||
      (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now))) return null;
  return claims;
}

async function authenticate(request, env, permission) {
  const header = request.headers.get("authorization") || "";
  const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(header);
  const claims = match && await verifyAccessToken(match[1], env.AUTH_SECRET);
  if (!claims) return { error: json({ error: "unauthorized" }, 401) };
  const permissions = Array.isArray(claims.permissions) ? claims.permissions : [];
  if (!permissions.includes(permission)) return { error: json({ error: "forbidden" }, 403) };
  if (!env.DB) return { error: json({ error: "database_unavailable" }, 503) };
  return { claims };
}

function validText(value, max = 160) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

function requestId() {
  return crypto.randomUUID();
}

async function listBuyers(request, env, claims) {
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 50), 1), 100);
  const result = await env.DB.prepare(
    "SELECT id, code, name, email, phone, is_active, created_at FROM buyers WHERE organization_id = ? ORDER BY name LIMIT ?"
  ).bind(claims.organization_id, limit).all();
  return json({ data: result.results || [] });
}

async function createBuyer(request, env, claims) {
  const body = await request.json().catch(() => null);
  if (!body || !validText(body.code, 40) || !validText(body.name, 160) ||
      (body.email != null && !validText(body.email, 254)) ||
      (body.phone != null && !validText(body.phone, 40))) {
    return json({ error: "validation_failed", fields: ["code", "name", "email", "phone"] }, 422);
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.prepare(
      "INSERT INTO buyers (id, organization_id, code, name, email, phone) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, claims.organization_id, body.code.trim(), body.name.trim(),
      body.email?.trim() || null, body.phone?.trim() || null).run();
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "buyer_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id, code: body.code.trim(), name: body.name.trim() } }, 201);
}

async function listStyles(request, env, claims) {
  const result = await env.DB.prepare(
    "SELECT id, style_code, name, product_type, season, description FROM styles WHERE organization_id = ? ORDER BY style_code LIMIT 100"
  ).bind(claims.organization_id).all();
  return json({ data: result.results || [] });
}

async function createStyle(request, env, claims) {
  const body = await request.json().catch(() => null);
  if (!body || !validText(body.style_code, 60) || !validText(body.name, 160)) {
    return json({ error: "validation_failed", fields: ["style_code", "name"] }, 422);
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.prepare(
      "INSERT INTO styles (id, organization_id, style_code, name, product_type, season, description) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, claims.organization_id, body.style_code.trim(), body.name.trim(),
      body.product_type || null, body.season || null, body.description || null).run();
  } catch (error) {
    if (String(error).includes("UNIQUE")) return json({ error: "style_code_exists" }, 409);
    throw error;
  }
  return json({ data: { id, style_code: body.style_code.trim(), name: body.name.trim() } }, 201);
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
      !/^\\d{4}-\\d{2}-\\d{2}$/.test(body.order_date || "") ||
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
      "SELECT id FROM styles WHERE organization_id = ? AND id = ?"
    ).bind(claims.organization_id, line.style_id).first();
    if (!style) return json({ error: "style_not_found" }, 422);
    for (const size of line.sizes || []) {
      if (!validText(size.size_code, 20) || !Number.isSafeInteger(size.quantity) || size.quantity < 0) {
        return json({ error: "invalid_size_quantity" }, 422);
      }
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

export async function handleGarmentApi(request, env) {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  if (url.pathname === "/api/v1/health" && method === "GET") {
    return json({ service: "garment-management-api", status: "ok" });
  }
  const routes = {
    "/api/v1/garment/buyers": { GET: ["garment:buyers:read", listBuyers], POST: ["garment:buyers:write", createBuyer] },
    "/api/v1/garment/styles": { GET: ["garment:styles:read", listStyles], POST: ["garment:styles:write", createStyle] },
    "/api/v1/garment/orders": { GET: ["garment:orders:read", listOrders], POST: ["garment:orders:write", createOrder] }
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
