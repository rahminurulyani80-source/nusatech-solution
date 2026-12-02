import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { handleGarmentApi } from "../../src/garment-api.js";

globalThis.crypto ??= webcrypto;

const secret = "test-only-secret-with-sufficient-entropy";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

async function token(claims = {}) {
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({
    sub: "user-1",
    organization_id: "org-1",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 300,
    ...claims
  });
  const data = header + "." + payload;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))).toString("base64url");
  return data + "." + signature;
}

async function testPasswordHash(password) {
  const salt = new Uint8Array(16).fill(7);
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, 256
  ));
  return "pbkdf2-sha256$310000$" + Buffer.from(salt).toString("base64url") + "$" + Buffer.from(bits).toString("base64url");
}

function mockDb({ rows = [], batchChanges = 1, permissions = ["garment:buyers:read", "garment:buyers:write", "garment:orders:write", "garment:orders:status", "garment:styles:write", "garment:suppliers:read", "garment:suppliers:write", "garment:materials:read", "garment:materials:write", "garment:warehouses:read", "garment:warehouses:write", "garment:inventory:read", "garment:inventory:write", "garment:production:read", "garment:production:write", "garment:qc:read", "garment:qc:write", "garment:packing:read", "garment:packing:write", "garment:shipments:read", "garment:shipments:write", "garment:procurement:read", "garment:procurement:write", "garment:bom:read", "garment:bom:write"], firstRows = {} } = {}) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values, operation: "prepared" });
          return {
            sql,
            values,
            async all() {
              calls.push({ sql, values, operation: "all" });
              if (sql.includes("SELECT DISTINCT rp.permission_code") && !sql.includes("FROM role_permissions")) return { results: permissions.map(permission_code => ({ permission_code })) };
              if (sql.includes("SELECT permission_code FROM role_permissions")) return { results: firstRows.rolePermissions || [] };
              if (sql.includes("SELECT id FROM roles WHERE organization_id = ? AND id IN")) return { results: firstRows.roleRows || [] };
              if (sql.includes("SELECT DISTINCT rp.permission_code FROM role_permissions")) return { results: firstRows.requestedPermissions || [] };
              if (sql.includes("SELECT role_id FROM user_roles WHERE organization_id = ? AND user_id = ? ORDER BY role_id")) return { results: firstRows.currentRoles || [] };
              if (sql.includes("FROM users u LEFT JOIN user_roles")) return { results: firstRows.users || [] };
              if (sql.includes("FROM roles r LEFT JOIN user_roles")) return { results: firstRows.roles || [] };
              if (sql.includes("SELECT id, code, name, email, phone")) return { results: rows };
              if (sql.includes("SELECT l.id,COALESCE(SUM(m.quantity_delta),0) AS available")) return { results: firstRows.finishedLots || [] };
              return { results: [] };
            },
            async first() {
              calls.push({ sql, values, operation: "first" });
              if (sql.includes("SELECT u.id, u.email, u.full_name, u.is_active, EXISTS")) return firstRows.targetUser || null;
              if (sql.includes("SELECT id, email, full_name, branch_id FROM users")) return firstRows.profileUser || null;
              if (sql.includes("SELECT id, email, full_name, is_active FROM users WHERE organization_id")) return firstRows.roleTarget || null;
              if (sql.includes("SELECT EXISTS (SELECT 1 FROM user_roles ur JOIN role_permissions rp")) return firstRows.currentAdmin || { can_manage_users: 0 };
              if (sql.includes("SELECT id FROM users WHERE organization_id = ? AND email = ? AND id <> ?")) return firstRows.duplicateProfileEmail || null;
              if (sql.includes("SELECT COUNT(DISTINCT u.id) AS total")) return firstRows.activeAdmins || { total: 2 };
              if (sql.includes("SELECT id FROM roles WHERE organization_id")) return firstRows.userRole || null;
              if (sql.includes("SELECT id FROM users WHERE organization_id = ? AND email = ?")) return firstRows.duplicateUser || null;
              if (sql.includes("SELECT id FROM branches WHERE organization_id")) return firstRows.branch || null;
              if (sql.includes("SELECT id, code, name, email, phone, is_active FROM buyers")) return firstRows.buyer || null;
              if (sql.includes("SELECT id, code, name, is_active FROM buyers")) return firstRows.archiveBuyer || null;
              if (sql.includes("SELECT id, code, name, email, phone, is_active FROM suppliers")) return firstRows.supplier || null;
              if (sql.includes("SELECT id FROM warehouses")) return firstRows.warehouse || null;
              if (sql.includes("SELECT id FROM suppliers WHERE organization_id")) return firstRows.activeSupplier || null;
              if (sql.includes("SELECT l.id,l.material_id,l.ordered_quantity")) return firstRows.purchaseLine || null;
              if (sql.includes("SELECT id FROM styles WHERE organization_id")) return firstRows.activeStyle ?? { id: "style-1" };
              if (sql.includes("SELECT id FROM style_boms WHERE organization_id")) return firstRows.activeBom || null;
              if (sql.includes("SELECT id,style_id,status FROM style_boms")) return firstRows.bom || null;
              if (sql.includes("SELECT COUNT(*) AS total FROM style_bom_materials")) return firstRows.bomLines || { total: 1 };
              if (sql.includes("SELECT id FROM materials")) return firstRows.material || null;
              if (sql.includes("SELECT id,material_id FROM inventory_lots")) return firstRows.lot || null;
              if (sql.includes("SELECT l.id,l.order_id,l.style_id,l.quantity,o.status")) return firstRows.productionLine || null;
              if (sql.includes("SELECT COALESCE(SUM(CASE WHEN status='COMPLETED' THEN produced_quantity ELSE planned_quantity END)")) return firstRows.productionReserved || { total: 0 };
              if (sql.includes("SELECT p.id,p.job_number,p.status,p.planned_quantity,p.produced_quantity,p.order_line_id,p.customer_order_id,p.output_warehouse_id,l.style_id")) return firstRows.productionStatus || null;
              if (sql.includes("SELECT id,customer_order_id,status,produced_quantity FROM production_orders")) return firstRows.productionJob || null;
              if (sql.includes("SELECT id,status,bom_id,planned_quantity FROM production_orders")) return firstRows.productionJob || null;
              if (sql.includes("SELECT id,production_order_id,inspection_number,inspected_quantity,accepted_quantity,rejected_quantity,result FROM qc_inspections")) return firstRows.qcInspection || null;
              if (sql.includes("SELECT customer_order_id FROM production_orders")) return firstRows.productionOrderCustomer || null;
              if (sql.includes("SELECT COALESCE(SUM(quantity),0) AS ordered FROM customer_order_lines")) return firstRows.orderTotals || { ordered: 100 };
              if (sql.includes("SELECT COALESCE(SUM(q.accepted_quantity),0) AS accepted FROM production_orders")) return firstRows.passedTotals || { accepted: 100 };
              if (sql.includes("SELECT quantity_per_unit,wastage_percent FROM style_bom_materials")) return firstRows.bomLine || null;
              if (sql.includes("SELECT COALESCE(SUM(-sm.quantity_delta)")) return firstRows.materialIssued || { quantity: 0 };
              if (sql.includes("SELECT COALESCE(SUM(inspected_quantity)")) return firstRows.qcTotals || { inspected: 0 };
              if (sql.includes("SELECT id,status FROM customer_orders")) return firstRows.customerOrder || null;
              if (sql.includes("SELECT status FROM customer_orders")) return firstRows.orderStatusForShipment || null;
              if (sql.includes("SELECT status FROM packing_batches")) return firstRows.packingStatus || null;
              if (sql.includes("SELECT COALESCE(SUM(l.quantity)")) return firstRows.orderPackingTotals || { ordered_quantity: 100, qc_accepted: 100 };
              if (sql.includes("SELECT id,customer_order_id,status FROM packing_batches")) return firstRows.packingBatch || null;
              if (sql.includes("SELECT id,customer_order_id,packing_batch_id,shipment_number,status FROM shipments")) return firstRows.shipment || null;
              if (sql.includes("SELECT id,quantity FROM customer_order_lines")) return firstRows.packingLine || null;
              if (sql.includes("SELECT COALESCE(SUM(q.accepted_quantity)")) return firstRows.qcAccepted || { quantity: 100 };
              if (sql.includes("SELECT COALESCE(SUM(i.quantity)")) return firstRows.packed || { quantity: 0 };
              if (sql.includes("SELECT id, code, name, is_active FROM suppliers")) return firstRows.archiveSupplier || null;
              if (sql.includes("SELECT id, style_code, name, is_active FROM styles")) return firstRows.archiveStyle || null;
              if (sql.includes("SELECT id, style_code, name, product_type, season, description, is_active FROM styles")) return firstRows.style || null;
              if (sql.includes("SELECT id, status FROM customer_orders")) return firstRows.orderStatus || null;
              if (sql.includes("SELECT id, po_number, buyer_id, order_date, ex_factory_date, currency_code, status, notes FROM customer_orders")) return firstRows.orderEdit || null;
              if (sql.includes("SELECT id FROM buyers WHERE organization_id = ? AND id = ? AND is_active = 1")) return firstRows.activeBuyer ?? { id: "buyer-1" };
              if (sql.includes("SELECT id FROM styles WHERE organization_id = ? AND id = ?")) return firstRows.activeStyle ?? { id: "style-1" };
              if (sql.includes("SELECT o.id, o.po_number")) return firstRows.orderDetail || null;
              if (sql.includes("FROM users u JOIN organizations")) return {
                id: "user-1", organization_id: "org-1", branch_id: null,
                email: "admin@example.test", full_name: "Test Admin", password_hash: firstRows.authUser?.password_hash || "test-hash",
                password_change_required: firstRows.authUser?.password_change_required || 0,
                is_active: 1, organization_active: 1, locked_until: null,
                ...firstRows.authUser
              };
              return null;
            },
            async run() { calls.push({ sql, values, operation: "run" }); return { success: true, meta: { changes: 1 } }; }
          };
        }
      };
    },
    async batch(statements) {
      calls.push({ operation: "batch", count: statements.length, statements: statements.map(statement => ({ sql: statement.sql, values: statement.values })) });
      return statements.map((statement, index) => ({ success: true, meta: { changes: index === 0 ? batchChanges : 1 } }));
    }
  };
}
function request(path, { method = "GET", body, accessToken } = {}) {
  const headers = new Headers();
  if (accessToken) headers.set("authorization", "Bearer " + accessToken);
  if (body !== undefined) headers.set("content-type", "application/json");
  return new Request("https://example.test" + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body)
  });
}

test("health endpoint is public and reports API status", async () => {
  const response = await handleGarmentApi(request("/api/v1/health"), {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "ok");
});

test("forced password change verifies the temporary password, rotates sessions, and clears the requirement", async () => {
  const db = mockDb({ firstRows: {
    authUser: {
      password_hash: await testPasswordHash("Temporary-Password-2026!"),
      password_change_required: 1
    }
  } });
  const response = await handleGarmentApi(request("/api/v1/auth/password/change", {
    method: "POST", accessToken: await token(),
    body: { current_password: "Temporary-Password-2026!", new_password: "New-Strong-Password-2026!" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.ok(payload.access_token);
  assert.equal(payload.user.password_change_required, false);
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.count, 3);
  assert.match(batch.statements[0].sql, /password_change_required = 0/);
  assert.match(batch.statements[1].sql, /UPDATE auth_sessions SET revoked_at/);
  assert.match(batch.statements[2].sql, /USER_PASSWORD_CHANGED/);
});

test("access tokens from before a password reset are rejected by token version", async () => {
  const db = mockDb({ permissions: ["garment:buyers:read"], firstRows: {
    authUser: { auth_token_version: 2, password_change_required: 0 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/buyers", {
    accessToken: await token({ ver: 1 })
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, "unauthorized");
});

test("users with a required password change cannot access business APIs", async () => {
  const db = mockDb({ permissions: ["garment:buyers:read"], firstRows: {
    authUser: { password_change_required: 1 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/buyers", {
    accessToken: await token()
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "password_change_required");
});

test("protected endpoint rejects missing token", async () => {
  const response = await handleGarmentApi(request("/api/v1/garment/buyers"), { AUTH_SECRET: secret, DB: mockDb() });
  assert.equal(response.status, 401);
});

test("protected endpoint rejects a token without required permission", async () => {
  const accessToken = await token({ permissions: [] });
  const response = await handleGarmentApi(request("/api/v1/garment/buyers", { accessToken }), { AUTH_SECRET: secret, DB: mockDb({ permissions: [] }) });
  assert.equal(response.status, 403);
});

test("buyer listing always scopes the query to the authenticated tenant", async () => {
  const db = mockDb({ rows: [{ id: "buyer-1", name: "Buyer A" }] });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers", { accessToken }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const buyerQuery = db.calls.find(call => call.sql?.includes("SELECT id, code, name, email, phone"));
  assert.ok(buyerQuery, "buyer listing query was not executed");
  assert.match(buyerQuery.sql, /WHERE organization_id = \?/);
  assert.equal(buyerQuery.values[0], "org-1");
});

test("buyer creation validates input and persists tenant identity", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers", {
    method: "POST", accessToken, body: { code: "BUY-01", name: "Buyer One" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 201);
  const insert = db.calls.find(call => call.sql?.includes("INSERT INTO buyers"));
  assert.equal(insert.values[1], "org-1");
  assert.equal(insert.values[2], "BUY-01");
  assert.ok(db.calls.some(call => call.operation === "batch"), "buyer and audit record must commit in one batch");
});

test("buyer creation rejects malformed payloads without writing", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers", {
    method: "POST", accessToken, body: { code: "", name: "" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 422);
  assert.equal(db.calls.filter(call => call.operation === "run").length, 0);
});

test("unknown API route returns 404", async () => {
  const response = await handleGarmentApi(request("/api/v1/not-a-route"), {});
  assert.equal(response.status, 404);
});

test("login routes to authentication handler and rejects invalid credentials", async () => {
  const db = mockDb();
  const response = await handleGarmentApi(request("/api/v1/auth/login", {
    method: "POST", body: { email: "nobody@example.test", password: "not-the-password" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 401);
});

test("order creation rejects impossible calendar dates before database writes", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders", {
    method: "POST", accessToken,
    body: { po_number: "PO-INVALID", buyer_id: "buyer-1", order_date: "2026-02-31",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 10 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 422);
  assert.equal(db.calls.filter(call => call.operation === "run" || call.operation === "batch").length, 0);
});

test("style creation persists master data and audit event atomically", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles", {
    method: "POST", accessToken, body: { style_code: "ST-100", name: "Basic Tee", product_type: "T-Shirt" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 201);
  assert.ok(db.calls.some(call => call.sql?.includes("INSERT INTO styles")));
  assert.ok(db.calls.some(call => call.sql?.includes("'CREATE', 'style'")));
  assert.ok(db.calls.some(call => call.operation === "batch"));
});


test("draft order update replaces validated lines and sizes with tenant-scoped atomic audit", async () => {
  const db = mockDb({ firstRows: {
    orderEdit: { id: "order-1", po_number: "PO-OLD", buyer_id: "buyer-1", order_date: "2026-11-01",
      ex_factory_date: null, currency_code: "IDR", status: "DRAFT", notes: null }
  }});
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-NEW", buyer_id: "buyer-1", order_date: "2026-11-02",
      ex_factory_date: "2026-12-01", currency_code: "USD", notes: "Updated",
      lines: [{ style_id: "style-1", color_code: "NVY", color_name: "Navy", quantity: 12,
        unit_price_minor: 1250, sizes: [{ size_code: "M", quantity: 5 }, { size_code: "L", quantity: 7 }] }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.po_number, "PO-NEW");
  assert.equal(body.data.status, "DRAFT");
  const update = db.calls.find(call => call.sql?.startsWith("UPDATE customer_orders SET buyer_id"));
  assert.equal(update.values[6], "org-1");
  assert.equal(update.values[7], "order-1");
  assert.ok(db.calls.some(call => call.sql?.includes("'UPDATE', 'customer_order'") && call.sql.includes("before_json")));
  assert.ok(db.calls.some(call => call.sql?.includes("DELETE FROM order_size_quantities")));
  assert.ok(db.calls.some(call => call.sql?.includes("INSERT INTO order_size_quantities")));
  assert.ok(db.calls.some(call => call.operation === "batch"));
});

test("order update rejects records outside the authenticated tenant", async () => {
  const db = mockDb({ firstRows: { orderEdit: null } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/foreign-order", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-X", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 1 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 404);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("order update is locked after draft status", async () => {
  const db = mockDb({ firstRows: { orderEdit: { id: "order-1", status: "SUBMITTED" } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-X", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 1 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("order update rejects inconsistent size totals before any database write", async () => {
  const db = mockDb({ firstRows: { orderEdit: { id: "order-1", status: "DRAFT" } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-X", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 10,
        sizes: [{ size_code: "M", quantity: 3 }, { size_code: "L", quantity: 4 }] }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 422);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("order update requires garment:orders:write permission", async () => {
  const db = mockDb({ permissions: ["garment:orders:read"], firstRows: {
    orderEdit: { id: "order-1", status: "DRAFT" }
  }});
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-X", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 1 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal(db.calls.some(call => call.sql?.includes("SELECT id, po_number, buyer_id")), false);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("order status transition updates order and writes audit in one batch", async () => {
  const db = mockDb({ firstRows: { orderStatus: { id: "order-1", status: "DRAFT" } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1/status", {
    method: "PATCH", accessToken, body: { status: "SUBMITTED", notes: "Ready for review" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.previous_status, "DRAFT");
  assert.equal(body.data.status, "SUBMITTED");
  assert.ok(db.calls.some(call => call.sql?.includes("UPDATE customer_orders SET status")));
  assert.ok(db.calls.some(call => call.sql?.includes("WHERE changes() = 1")));
  assert.ok(db.calls.some(call => call.operation === "batch"));
});

test("order status transition rejects illegal state changes", async () => {
  const db = mockDb({ firstRows: { orderStatus: { id: "order-1", status: "DRAFT" } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1/status", {
    method: "PATCH", accessToken, body: { status: "SHIPPED" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("optional blank buyer contact fields normalize to null", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers", {
    method: "POST", accessToken, body: { code: "BUY-02", name: "Buyer Two", email: "", phone: "   " }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 201);
  const insert = db.calls.find(call => call.sql?.includes("INSERT INTO buyers"));
  assert.equal(insert.values[4], null);
  assert.equal(insert.values[5], null);
});

test("optional blank style fields normalize to null", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles", {
    method: "POST", accessToken, body: { style_code: "ST-101", name: "Basic Polo", product_type: "", season: "", description: "" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 201);
  const insert = db.calls.find(call => call.sql?.includes("INSERT INTO styles"));
  assert.equal(insert.values[4], null);
  assert.equal(insert.values[5], null);
  assert.equal(insert.values[6], null);
});


test("buyer update is tenant-scoped and writes before/after audit atomically", async () => {
  const db = mockDb({ firstRows: { buyer: { id: "buyer-1", code: "B-OLD", name: "Old Buyer", email: null, phone: null, is_active: 1 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers/buyer-1", {
    method: "PATCH", accessToken, body: { code: "B-NEW", name: "New Buyer", email: "buyer@example.test", phone: "" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const update = db.calls.find(call => call.sql?.startsWith("UPDATE buyers SET"));
  assert.equal(update.values[4], "org-1");
  assert.equal(update.values[5], "buyer-1");
  assert.ok(db.calls.some(call => call.sql?.includes("'UPDATE', 'buyer'") && call.sql.includes("before_json")));
  assert.ok(db.calls.some(call => call.operation === "batch"));
});

test("buyer update returns not found for a record outside the authenticated tenant", async () => {
  const db = mockDb({ firstRows: { buyer: null } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers/foreign-buyer", {
    method: "PATCH", accessToken, body: { code: "B-X", name: "Foreign" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 404);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("style update writes validated fields and before/after audit atomically", async () => {
  const db = mockDb({ firstRows: { style: { id: "style-1", style_code: "S-OLD", name: "Old", product_type: null, season: null, description: null, is_active: 1 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles/style-1", {
    method: "PATCH", accessToken, body: { style_code: "S-NEW", name: "New Style", product_type: "Shirt", season: "2027", description: "" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const update = db.calls.find(call => call.sql?.startsWith("UPDATE styles SET"));
  assert.equal(update.values[5], "org-1");
  assert.equal(update.values[6], "style-1");
  assert.ok(db.calls.some(call => call.sql?.includes("'UPDATE', 'style'") && call.sql.includes("before_json")));
  assert.ok(db.calls.some(call => call.operation === "batch"));
});

test("style update rejects invalid payload without writing", async () => {
  const db = mockDb({ firstRows: { style: { id: "style-1", style_code: "S-OLD", name: "Old", is_active: 1 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles/style-1", {
    method: "PATCH", accessToken, body: { style_code: "", name: "New Style" }
  }), { AUTH_SECRET: secret, DB: mockDb({ firstRows: { style: { id: "style-1" } } }) });
  assert.equal(response.status, 422);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});


test("order status route requires its dedicated permission", async () => {
  const db = mockDb({
    permissions: ["garment:orders:read", "garment:orders:write"],
    firstRows: { orderStatus: { id: "order-1", status: "DRAFT" } }
  });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1/status", {
    method: "PATCH", accessToken, body: { status: "SUBMITTED" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal(db.calls.some(call => call.sql?.includes("SELECT id, status FROM customer_orders")), false);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("draft order update replaces header, lines, sizes, and audit in one tenant-scoped batch", async () => {
  const db = mockDb({ firstRows: { orderEdit: {
    id: "order-1", status: "DRAFT", buyer_id: "buyer-1", po_number: "PO-OLD",
    order_date: "2026-11-01", ex_factory_date: null, currency_code: "IDR", notes: null
  } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-NEW", buyer_id: "buyer-1", order_date: "2026-11-02",
      ex_factory_date: "2026-12-01", currency_code: "USD", notes: "Revised",
      lines: [{ style_id: "style-1", color_code: "NVY", color_name: "Navy", quantity: 5,
        unit_price_minor: 1250, sizes: [{ size_code: "M", quantity: 3 }, { size_code: "L", quantity: 2 }] }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.data.po_number, "PO-NEW");
  assert.equal(result.data.line_count, 1);
  const batch = db.calls.find(call => call.operation === "batch");
  assert.ok(batch, "order replacement must use a single atomic D1 batch");
  assert.ok(batch.statements.some(statement => statement.sql.startsWith("UPDATE customer_orders SET buyer_id")));
  assert.ok(batch.statements.some(statement => statement.sql.startsWith("DELETE FROM customer_order_lines")));
  assert.equal(batch.statements.filter(statement => statement.sql.startsWith("INSERT INTO customer_order_lines")).length, 1);
  assert.equal(batch.statements.filter(statement => statement.sql.startsWith("INSERT INTO order_size_quantities")).length, 2);
  assert.ok(batch.statements.some(statement => statement.sql.includes("'UPDATE', 'customer_order'") && statement.sql.includes("before_json")));
  assert.equal(batch.statements[0].values[6], "org-1");
});

test("draft order update rejects mismatched size totals before any write", async () => {
  const db = mockDb({ firstRows: { orderEdit: {
    id: "order-1", status: "DRAFT", buyer_id: "buyer-1", po_number: "PO-OLD",
    order_date: "2026-11-01", ex_factory_date: null, currency_code: "IDR", notes: null
  } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-NEW", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "NVY", color_name: "Navy", quantity: 5,
        sizes: [{ size_code: "M", quantity: 4 }] }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 422);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("draft order update returns not found for an order outside the authenticated tenant", async () => {
  const db = mockDb({ firstRows: { orderEdit: null } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/foreign-order", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-X", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 1 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 404);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("draft order update rejects orders that have left DRAFT", async () => {
  const db = mockDb({ firstRows: { orderEdit: {
    id: "order-1", status: "SUBMITTED", buyer_id: "buyer-1", po_number: "PO-OLD",
    order_date: "2026-11-01", ex_factory_date: null, currency_code: "IDR", notes: null
  } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-NEW", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 1 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("draft order update requires order-write permission before reading order data", async () => {
  const db = mockDb({ permissions: ["garment:orders:read"], firstRows: { orderEdit: {
    id: "order-1", status: "DRAFT", buyer_id: "buyer-1", po_number: "PO-OLD",
    order_date: "2026-11-01"
  } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-NEW", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "BLK", color_name: "Black", quantity: 1 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal(db.calls.some(call => call.sql?.includes("SELECT id, status, buyer_id, po_number")), false);
});

test("draft order update rejects duplicate size codes after trimming before any write", async () => {
  const db = mockDb({ firstRows: { orderEdit: {
    id: "order-1", status: "DRAFT", buyer_id: "buyer-1", po_number: "PO-OLD",
    order_date: "2026-11-01", ex_factory_date: null, currency_code: "IDR", notes: null
  } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-NEW", buyer_id: "buyer-1", order_date: "2026-11-02",
      lines: [{ style_id: "style-1", color_code: "NVY", color_name: "Navy", quantity: 5,
        sizes: [{ size_code: "M", quantity: 2 }, { size_code: " M ", quantity: 3 }] }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 422);
  assert.equal((await response.json()).error, "invalid_size_quantity");
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("draft order update rejects an ex-factory date before the order date without database access", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/orders/order-1", {
    method: "PATCH", accessToken,
    body: { po_number: "PO-NEW", buyer_id: "buyer-1", order_date: "2026-11-10",
      ex_factory_date: "2026-11-09",
      lines: [{ style_id: "style-1", color_code: "NVY", color_name: "Navy", quantity: 1 }] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 422);
  assert.equal((await response.json()).error, "validation_failed");
  assert.equal(db.calls.some(call => call.sql?.includes("customer_orders")), false);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("buyer archive is tenant-scoped and records an audit event atomically", async () => {
  const db = mockDb({ firstRows: { archiveBuyer: { id: "buyer-1", code: "B-01", name: "Buyer One", is_active: 1 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers/buyer-1/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { id: "buyer-1", is_active: 0 });
  const batch = db.calls.find(call => call.operation === "batch");
  assert.ok(batch);
  assert.ok(batch.statements[0].sql.includes("WHERE organization_id = ? AND id = ? AND is_active = 1"));
  assert.equal(batch.statements[0].values[0], "org-1");
  assert.equal(batch.statements[0].values[1], "buyer-1");
  assert.ok(batch.statements[1].sql.includes("'ARCHIVE', 'buyer'"));
});

test("buyer archive returns not found outside the authenticated tenant", async () => {
  const db = mockDb({ firstRows: { archiveBuyer: null } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers/foreign-buyer/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 404);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("buyer archive rejects already archived buyers without another write", async () => {
  const db = mockDb({ firstRows: { archiveBuyer: { id: "buyer-1", code: "B-01", name: "Buyer One", is_active: 0 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers/buyer-1/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("buyer archive requires buyer-write permission before reading buyer data", async () => {
  const db = mockDb({ permissions: ["garment:buyers:read"], firstRows: {
    archiveBuyer: { id: "buyer-1", code: "B-01", name: "Buyer One", is_active: 1 }
  } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/buyers/buyer-1/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal(db.calls.some(call => call.sql?.includes("SELECT id, code, name, is_active FROM buyers")), false);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("style archive is tenant-scoped and records an audit event atomically", async () => {
  const db = mockDb({ firstRows: { archiveStyle: { id: "style-1", style_code: "ST-01", name: "Style One", is_active: 1 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles/style-1/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { id: "style-1", is_active: 0 });
  const batch = db.calls.find(call => call.operation === "batch");
  assert.ok(batch);
  assert.ok(batch.statements[0].sql.includes("WHERE organization_id = ? AND id = ? AND is_active = 1"));
  assert.equal(batch.statements[0].values[0], "org-1");
  assert.equal(batch.statements[0].values[1], "style-1");
  assert.ok(batch.statements[1].sql.includes("'ARCHIVE', 'style'"));
});

test("style archive returns not found outside the authenticated tenant", async () => {
  const db = mockDb({ firstRows: { archiveStyle: null } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles/foreign-style/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 404);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("style archive rejects already archived styles without another write", async () => {
  const db = mockDb({ firstRows: { archiveStyle: { id: "style-1", style_code: "ST-01", name: "Style One", is_active: 0 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles/style-1/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("style archive requires style-write permission before reading style data", async () => {
  const db = mockDb({ permissions: ["garment:styles:read"], firstRows: {
    archiveStyle: { id: "style-1", style_code: "ST-01", name: "Style One", is_active: 1 }
  } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/styles/style-1/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal(db.calls.some(call => call.sql?.includes("SELECT id, style_code, name, is_active FROM styles")), false);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("supplier creation stores tenant data and audit event in one batch", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/suppliers", {
    method: "POST", accessToken,
    body: { code: "SUP-01", name: "Fabric Partner", email: "sales@supplier.test", phone: "+621234" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 201);
  const insert = db.calls.find(call => call.sql?.includes("INSERT INTO suppliers"));
  assert.equal(insert.values[1], "org-1");
  assert.equal(insert.values[2], "SUP-01");
  assert.ok(db.calls.some(call => call.sql?.includes("'CREATE', 'supplier'")));
  assert.ok(db.calls.some(call => call.operation === "batch"));
});

test("supplier update is tenant-scoped and audited", async () => {
  const db = mockDb({ firstRows: { supplier: { id: "supplier-1", code: "SUP-OLD", name: "Old", email: null, phone: null, is_active: 1 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/suppliers/supplier-1", {
    method: "PATCH", accessToken, body: { code: "SUP-NEW", name: "New Supplier" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const update = db.calls.find(call => call.sql?.startsWith("UPDATE suppliers SET"));
  assert.equal(update.values[4], "org-1");
  assert.equal(update.values[5], "supplier-1");
  assert.ok(db.calls.some(call => call.sql?.includes("'UPDATE', 'supplier'") && call.sql.includes("before_json")));
});

test("supplier archive preserves the record and audits the soft archive", async () => {
  const db = mockDb({ firstRows: { archiveSupplier: { id: "supplier-1", code: "SUP-01", name: "Fabric Partner", is_active: 1 } } });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/suppliers/supplier-1/archive", {
    method: "POST", accessToken
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { id: "supplier-1", is_active: 0 });
  const batch = db.calls.find(call => call.operation === "batch");
  assert.ok(batch.statements[0].sql.includes("WHERE organization_id = ? AND id = ? AND is_active = 1"));
  assert.ok(batch.statements[1].sql.includes("'ARCHIVE', 'supplier'"));
});

test("supplier write endpoints enforce permission before reading records", async () => {
  const db = mockDb({ permissions: ["garment:suppliers:read"] });
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/suppliers/supplier-1", {
    method: "PATCH", accessToken, body: { code: "SUP-02", name: "No Access" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal(db.calls.some(call => call.sql?.includes("FROM suppliers WHERE organization_id")), false);
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("supplier listing always scopes data to the authenticated tenant", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/suppliers", { accessToken }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const query = db.calls.find(call => call.sql?.includes("FROM suppliers WHERE organization_id"));
  assert.ok(query);
  assert.equal(query.values[0], "org-1");
});
test("material creation validates master fields and audits tenant-scoped insert", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/materials", {
    method: "POST", accessToken, body: { code: "FAB-01", name: "Cotton", category: "Fabric", unit_code: "MTR" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 201);
  const insert = db.calls.find(call => call.sql?.includes("INSERT INTO materials"));
  assert.equal(insert.values[1], "org-1");
  assert.equal(insert.values[2], "FAB-01");
  assert.ok(db.calls.some(call => call.sql?.includes("'CREATE','material'")));
});
test("warehouse creation rejects a branch outside the authenticated organization", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/warehouses", {
    method: "POST", accessToken, body: { code: "WH-01", name: "Main Warehouse", branch_id: "foreign-branch" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 404);
  assert.equal(db.calls.some(call => call.sql?.includes("INSERT INTO warehouses")), false);
});
test("warehouse listing scopes results to the authenticated organization", async () => {
  const db = mockDb();
  const accessToken = await token();
  const response = await handleGarmentApi(request("/api/v1/garment/warehouses", { accessToken }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const query = db.calls.find(call => call.sql?.includes("FROM warehouses WHERE organization_id"));
  assert.ok(query);
  assert.equal(query.values[0], "org-1");
});
test("inventory receipt writes lot, positive stock movement, and audit atomically", async () => {
  const db=mockDb({firstRows:{warehouse:{id:"wh-1"},material:{id:"mat-1"}}});
  const accessToken=await token();
  const response=await handleGarmentApi(request("/api/v1/garment/inventory/receipts",{
    method:"POST",accessToken,body:{warehouse_id:"wh-1",material_id:"mat-1",lot_number:"LOT-1",received_at:"2026-11-30",quantity:100,idempotency_key:"receipt-1"}
  }),{AUTH_SECRET:secret,DB:db});
  assert.equal(response.status,201);
  const batch=db.calls.find(call=>call.operation==="batch");
  assert.equal(batch.statements.length,3);
  assert.ok(batch.statements[1].sql.includes("'RECEIPT'"));
  assert.equal(batch.statements[1].values[3],100);
  assert.ok(batch.statements[2].sql.includes("'RECEIPT','inventory_lot'"));
});
test("inventory issue cannot exceed stock and uses a conditional ledger insert", async () => {
  const db=mockDb({firstRows:{lot:{id:"lot-1"},productionJob:{id:"job-1",status:"IN_PROGRESS"}},batchChanges:0});
  const accessToken=await token();
  const response=await handleGarmentApi(request("/api/v1/garment/inventory/issues",{
    method:"POST",accessToken,body:{lot_id:"lot-1",quantity:12,idempotency_key:"issue-1",reference_type:"PRODUCTION",reference_id:"job-1"}
  }),{AUTH_SECRET:secret,DB:db});
  assert.equal(response.status,409);
  const batch=db.calls.find(call=>call.operation==="batch");
  assert.ok(batch.statements[0].sql.includes("SUM(quantity_delta)"));
  assert.ok(batch.statements[0].sql.includes(">= ?"));
});
test("production job creation reserves no more than the approved order line quantity", async () => {
 const db=mockDb({firstRows:{productionLine:{id:"line-1",order_id:"order-1",style_id:"style-1",quantity:120,status:"APPROVED"},activeBom:{id:"bom-1"},warehouse:{id:"wh-1"},productionReserved:{total:20}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/production/orders",{method:"POST",accessToken,body:{order_line_id:"line-1",job_number:"JOB-001",output_warehouse_id:"wh-1",planned_quantity:100,planned_start_date:"2026-12-01",planned_end_date:"2026-12-15"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,201);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements[0].sql.includes("INSERT INTO production_orders"));
 assert.equal(batch.statements[0].values[4],"line-1");
});
test("production job rejects planned quantity beyond remaining order quantity", async () => {
 const db=mockDb({firstRows:{productionLine:{id:"line-1",order_id:"order-1",quantity:120,status:"APPROVED"},productionReserved:{total:30}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/production/orders",{method:"POST",accessToken,body:{order_line_id:"line-1",job_number:"JOB-002",output_warehouse_id:"wh-1",planned_quantity:100,planned_start_date:"2026-12-01",planned_end_date:"2026-12-15"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,409);
 assert.equal(db.calls.some(call=>call.operation==="batch"),false);
});
test("QC inspection must reconcile accepted and rejected quantities against completed production", async () => {
 const db=mockDb({firstRows:{productionJob:{id:"job-1",customer_order_id:"order-1",status:"COMPLETED",produced_quantity:80},qcTotals:{inspected:20}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/qc/inspections",{method:"POST",accessToken,body:{production_order_id:"job-1",inspection_number:"QC-001",inspected_quantity:60,accepted_quantity:58,rejected_quantity:2,result:"HOLD"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,201);
 assert.ok(db.calls.some(call=>call.sql?.includes("UPDATE customer_orders SET status='QC_HOLD'")));
 const insert=db.calls.find(call=>call.sql?.includes("INSERT INTO qc_inspections"));
 assert.equal(insert.values[4],60);
 assert.equal(insert.values[5]+insert.values[6],60);
});
test("packing batch is blocked until QC accepted quantity covers the full order", async () => {
 const db=mockDb({firstRows:{customerOrder:{id:"order-1",status:"IN_PRODUCTION"},orderPackingTotals:{ordered_quantity:100,qc_accepted:80}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/packing/batches",{method:"POST",accessToken,body:{customer_order_id:"order-1",batch_number:"PK-001"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,409);
 assert.equal(db.calls.some(call=>call.sql?.includes("INSERT INTO packing_batches")),false);
});
test("shipment creation requires a fully packed batch", async () => {
 const db=mockDb({firstRows:{packingBatch:{id:"batch-1",customer_order_id:"order-1",status:"OPEN"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/shipments",{method:"POST",accessToken,body:{packing_batch_id:"batch-1",shipment_number:"SHP-001"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,409);
 assert.equal(db.calls.some(call=>call.sql?.includes("INSERT INTO shipments")),false);
});
test("carton creation cannot exceed QC-accepted quantity for an order line", async () => {
 const db=mockDb({firstRows:{packingBatch:{id:"batch-1",customer_order_id:"order-1",status:"OPEN"},packingLine:{id:"line-1",quantity:100},qcAccepted:{quantity:50},packed:{quantity:0}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/packing/batches/batch-1/cartons",{method:"POST",accessToken,body:{carton_number:"CTN-01",items:[{order_line_id:"line-1",quantity:60}]}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,409);
 assert.equal(db.calls.some(call=>call.sql?.includes("INSERT INTO packing_cartons")),false);
});
test("shipment dispatch requires carrier and tracking number and writes audit immediately after status", async () => {
 const db=mockDb({firstRows:{shipment:{id:"ship-1",customer_order_id:"order-1",packing_batch_id:"batch-1",shipment_number:"SHP-1",status:"READY"},orderStatusForShipment:{status:"PACKING"},packingStatus:{status:"PACKED"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/shipments/ship-1/status",{method:"PATCH",accessToken,body:{status:"SHIPPED",carrier:"Carrier",tracking_number:"TRACK-1"}}),{AUTH_SECRET:secret,DB:db});
 const responseBody=await response.json();
 assert.equal(response.status,200,JSON.stringify(responseBody));
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements[1].sql.includes("INSERT INTO audit_logs"));
 assert.ok(batch.statements[1].sql.includes("'STATUS_CHANGE','shipment'"));
});
test("supplier purchase order requires active supplier, warehouse, and materials", async () => {
 const db=mockDb({firstRows:{activeSupplier:{id:"supplier-1"},warehouse:{id:"wh-1"},material:{id:"mat-1"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/procurement/purchase-orders",{method:"POST",accessToken,body:{po_number:"SUP-PO-001",supplier_id:"supplier-1",warehouse_id:"wh-1",order_date:"2026-12-01",expected_date:"2026-12-10",lines:[{material_id:"mat-1",ordered_quantity:500,unit_cost_minor:1200}]}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,201);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements.some(statement=>statement.sql.includes("INSERT INTO supplier_purchase_order_lines")));
 assert.ok(batch.statements.some(statement=>statement.sql.includes("'CREATE','supplier_purchase_order'")));
});
test("style BOM requires active style and material component rows", async () => {
 const db=mockDb({firstRows:{activeStyle:{id:"style-1"},material:{id:"mat-1"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/boms",{method:"POST",accessToken,body:{style_id:"style-1",version:"V1",effective_from:"2026-12-01",lines:[{material_id:"mat-1",quantity_per_unit:1.25,wastage_percent:5}]}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,201);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements.some(statement=>statement.sql.includes("INSERT INTO style_bom_materials")));
});
test("inventory receipt linked to supplier PO updates received quantity", async () => {
 const db=mockDb({firstRows:{warehouse:{id:"wh-1"},material:{id:"mat-1"},activeSupplier:{id:"sup-1"},purchaseLine:{id:"pol-1",material_id:"mat-1",ordered_quantity:100,received_quantity:20,supplier_id:"sup-1",warehouse_id:"wh-1",status:"APPROVED"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/inventory/receipts",{method:"POST",accessToken,body:{warehouse_id:"wh-1",material_id:"mat-1",supplier_id:"sup-1",purchase_order_line_id:"pol-1",lot_number:"LOT-PO-1",received_at:"2026-12-01",quantity:30,idempotency_key:"receipt-po-1"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,201);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements.some(statement=>statement.sql.includes("UPDATE supplier_purchase_order_lines SET received_quantity")));
});
test("inventory receipt cannot exceed supplier PO ordered quantity", async () => {
 const db=mockDb({firstRows:{warehouse:{id:"wh-1"},material:{id:"mat-1"},activeSupplier:{id:"sup-1"},purchaseLine:{id:"pol-1",material_id:"mat-1",ordered_quantity:100,received_quantity:90,supplier_id:"sup-1",warehouse_id:"wh-1",status:"APPROVED"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/inventory/receipts",{method:"POST",accessToken,body:{warehouse_id:"wh-1",material_id:"mat-1",supplier_id:"sup-1",purchase_order_line_id:"pol-1",lot_number:"LOT-PO-2",received_at:"2026-12-01",quantity:30,idempotency_key:"receipt-po-2"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,409);
 assert.equal(db.calls.some(call=>call.operation==="batch"),false);
});
test("production material issue cannot exceed the active BOM allowance", async () => {
 const db=mockDb({firstRows:{lot:{id:"lot-1",material_id:"mat-1"},productionJob:{id:"job-1",status:"IN_PROGRESS",bom_id:"bom-1",planned_quantity:100},bomLine:{quantity_per_unit:1,wastage_percent:5},materialIssued:{quantity:90}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/inventory/issues",{method:"POST",accessToken,body:{lot_id:"lot-1",quantity:20,idempotency_key:"issue-bom-1",reference_type:"PRODUCTION",reference_id:"job-1"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,409);
 assert.equal(db.calls.some(call=>call.operation==="batch"),false);
});
test("production planning is blocked when the style has no active BOM", async () => {
 const db=mockDb({firstRows:{productionLine:{id:"line-1",order_id:"order-1",style_id:"style-1",quantity:100,status:"APPROVED"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/production/orders",{method:"POST",accessToken,body:{order_line_id:"line-1",job_number:"JOB-NOBOM",output_warehouse_id:"wh-1",planned_quantity:50,planned_start_date:"2026-12-01",planned_end_date:"2026-12-15"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,409);
 assert.equal(db.calls.some(call=>call.operation==="batch"),false);
});
test("BOM activation retires previous active versions and audits the new version", async () => {
 const db=mockDb({firstRows:{bom:{id:"bom-2",style_id:"style-1",status:"DRAFT"},bomLines:{total:2}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/boms/bom-2/activate",{method:"POST",accessToken}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,200);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements[0].sql.includes("status='OBSOLETE'"));
 assert.ok(batch.statements[1].sql.includes("status='ACTIVE'"));
 assert.ok(batch.statements[2].sql.includes("'STATUS_CHANGE','style_bom'"));
});
test("customer order rejects duplicate size codes after trimming before any write", async () => {
 const db=mockDb();
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/orders",{method:"POST",accessToken,body:{po_number:"PO-SIZE-DUP",buyer_id:"buyer-1",order_date:"2026-12-01",lines:[{style_id:"style-1",color_code:"BLK",color_name:"Black",quantity:20,sizes:[{size_code:"M",quantity:10},{size_code:" m ",quantity:10}]}]}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,422);
 assert.equal(db.calls.some(call=>call.operation==="batch"),false);
});
test("inventory movement history is tenant-scoped", async () => {
 const db=mockDb();
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/inventory/movements",{accessToken}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,200);
 const query=db.calls.find(call=>call.sql?.includes("FROM stock_movements sm JOIN inventory_lots"));
 assert.ok(query);
 assert.equal(query.values[0],"org-1");
});
test("QC HOLD inspection can be resolved to PASS after audited rework", async () => {
 const db=mockDb({firstRows:{qcInspection:{id:"qc-1",production_order_id:"job-1",inspection_number:"QC-1",inspected_quantity:20,accepted_quantity:18,rejected_quantity:2,result:"HOLD"},productionOrderCustomer:{customer_order_id:"order-1"},orderTotals:{ordered:100},passedTotals:{accepted:100}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/qc/inspections/qc-1/resolve",{method:"PATCH",accessToken,body:{result:"PASS"}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,200);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements[0].sql.includes("accepted_quantity=inspected_quantity"));
 assert.ok(batch.statements[1].sql.includes("'REWORK_PASS','qc_inspection'"));
 assert.ok(db.calls.some(call=>call.sql?.includes("UPDATE customer_orders SET status='IN_PRODUCTION'")));
});
test("production completion posts finished goods receipt to its output warehouse", async () => {
 const db=mockDb({firstRows:{productionStatus:{id:"job-1",job_number:"JOB-1",status:"IN_PROGRESS",planned_quantity:100,produced_quantity:0,order_line_id:"line-1",customer_order_id:"order-1",output_warehouse_id:"wh-1",style_id:"style-1"}}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/production/orders/job-1/status",{method:"PATCH",accessToken,body:{status:"COMPLETED",produced_quantity:90}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,200);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements.some(statement=>statement.sql.includes("INSERT INTO finished_goods_lots")));
 assert.ok(batch.statements.some(statement=>statement.sql.includes("'PRODUCTION_RECEIPT'")));
});
test("packing carton consumes QC-released finished goods lots", async () => {
 const db=mockDb({firstRows:{packingBatch:{id:"batch-1",customer_order_id:"order-1",status:"OPEN"},packingLine:{id:"line-1",quantity:100},qcAccepted:{quantity:100},packed:{quantity:0},finishedLots:[{id:"fg-lot-1",available:100}]}});
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/packing/batches/batch-1/cartons",{method:"POST",accessToken,body:{carton_number:"CTN-1",items:[{order_line_id:"line-1",quantity:50}]}}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,201);
 const batch=db.calls.find(call=>call.operation==="batch");
 assert.ok(batch.statements.some(statement=>statement.sql.includes("'PACKING_ISSUE'")));
});
test("finished goods balance query is tenant-scoped", async () => {
 const db=mockDb();
 const accessToken=await token();
 const response=await handleGarmentApi(request("/api/v1/garment/inventory/finished-goods",{accessToken}),{AUTH_SECRET:secret,DB:db});
 assert.equal(response.status,200);
 const query=db.calls.find(call=>call.sql?.includes("FROM finished_goods_lots l JOIN styles"));
 assert.ok(query);
 assert.equal(query.values[0],"org-1");
});

test("organization user administration list is permission-gated and tenant-scoped", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    users: [{ id: "user-1", email: "admin@example.test", full_name: "Org Admin", is_active: 1, role_codes: "ORG_ADMIN", role_names: "Organization Administrator" }]
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users", { accessToken: await token() }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data[0].email, "admin@example.test");
  const query = db.calls.find(call => call.operation === "all" && call.sql.includes("FROM users u LEFT JOIN user_roles"));
  assert.deepEqual(query.values, ["org-1", 100]);
  assert.match(query.sql, /WHERE u\.organization_id = \?/);
});

test("organization role administration list returns permission catalog only for current tenant", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    roles: [{ id: "role-1", code: "ORG_ADMIN", name: "Organization Administrator", is_system: 1, user_count: 1, permission_codes: "garment:users:manage" }]
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/roles", { accessToken: await token() }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data[0].code, "ORG_ADMIN");
  const query = db.calls.find(call => call.operation === "all" && call.sql.includes("FROM roles r LEFT JOIN user_roles"));
  assert.deepEqual(query.values, ["org-1"]);
  assert.match(query.sql, /WHERE r\.organization_id = \?/);
});

test("user and role administration endpoints deny users without manage permission", async () => {
  for (const path of ["/api/v1/garment/users", "/api/v1/garment/roles"]) {
    const response = await handleGarmentApi(request(path, { accessToken: await token() }), {
      AUTH_SECRET: secret, DB: mockDb({ permissions: ["garment:buyers:read"] })
    });
    assert.equal(response.status, 403, path + " must require garment:users:manage");
  }
});

test("organization user provisioning hashes passwords, assigns tenant role, and audits creation", async () => {
  const db = mockDb({
    permissions: ["garment:users:manage", "garment:buyers:read"],
    firstRows: { userRole: { id: "role-operator" }, rolePermissions: [{ permission_code: "garment:buyers:read" }] }
  });
  const response = await handleGarmentApi(request("/api/v1/garment/users", {
    method: "POST", accessToken: await token(),
    body: { email: "operator@example.test", full_name: "Operator Garment", password: "Strong-Password-2026", role_id: "role-operator" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 201);
  const payload = await response.json();
  assert.equal(payload.data.email, "operator@example.test");
  assert.equal(payload.data.is_active, true);
  assert.equal(JSON.stringify(payload).includes("Strong-Password-2026"), false);
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.count, 3);
  assert.ok(batch.statements[0].sql.includes("INSERT INTO users"));
  assert.ok(batch.statements[0].values[5].startsWith("pbkdf2-sha256$310000$"));
  assert.ok(batch.statements[1].sql.includes("INSERT INTO user_roles"));
  assert.ok(batch.statements[2].sql.includes("USER_CREATED"));
});

test("organization user provisioning rejects role privilege escalation", async () => {
  const db = mockDb({
    permissions: ["garment:users:manage", "garment:buyers:read"],
    firstRows: { userRole: { id: "role-admin" }, rolePermissions: [{ permission_code: "garment:users:manage" }, { permission_code: "garment:buyers:write" }] }
  });
  const response = await handleGarmentApi(request("/api/v1/garment/users", {
    method: "POST", accessToken: await token(),
    body: { email: "admin2@example.test", full_name: "Second Admin", password: "Strong-Password-2026", role_id: "role-admin" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "role_assignment_forbidden");
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("organization admin password reset returns one-time temporary password and revokes sessions", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    roleTarget: { id: "user-2", email: "operator@example.test", full_name: "Operator", is_active: 1 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2/password-reset", {
    method: "POST", accessToken: await token()
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.data.id, "user-2");
  assert.equal(payload.data.must_change_password, true);
  assert.match(payload.data.temporary_password, /^[a-f0-9]{48}$/);
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.count, 3);
  assert.match(batch.statements[0].sql, /password_change_required = 1/);
  assert.match(batch.statements[0].sql, /auth_token_version = auth_token_version \+ 1/);
  assert.match(batch.statements[1].sql, /UPDATE auth_sessions SET revoked_at/);
  assert.match(batch.statements[2].sql, /USER_PASSWORD_RESET/);
  assert.equal(batch.statements[2].values[5].includes(payload.data.temporary_password), false);
});

test("organization user roles can be replaced only by permissions the actor already holds", async () => {
  const db = mockDb({ permissions: ["garment:users:manage", "garment:buyers:read"], firstRows: {
    roleTarget: { id: "user-2", email: "operator@example.test", full_name: "Operator", is_active: 1 },
    roleRows: [{ id: "role-buyer" }],
    requestedPermissions: [{ permission_code: "garment:buyers:read" }],
    currentRoles: [{ role_id: "role-old" }],
    currentAdmin: { can_manage_users: 0 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2/roles", {
    method: "PATCH", accessToken: await token(), body: { role_ids: ["role-buyer"] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { id: "user-2", role_ids: ["role-buyer"] });
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.count, 3);
  assert.match(batch.statements[0].sql, /COUNT\(DISTINCT u\.id\)/);
  assert.match(batch.statements[1].sql, /WHERE changes\(\) > 0/);
  assert.match(batch.statements[2].sql, /USER_ROLES_UPDATED/);
});

test("organization user role update refuses to remove the final active administrator", async () => {
  const db = mockDb({ permissions: ["garment:users:manage", "garment:buyers:read"], firstRows: {
    roleTarget: { id: "user-2", email: "admin@example.test", full_name: "Admin", is_active: 1 },
    roleRows: [{ id: "role-operator" }],
    requestedPermissions: [{ permission_code: "garment:buyers:read" }],
    currentRoles: [{ role_id: "role-admin" }],
    currentAdmin: { can_manage_users: 1 },
    activeAdmins: { total: 1 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2/roles", {
    method: "PATCH", accessToken: await token(), body: { role_ids: ["role-operator"] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, "last_active_administrator");
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("organization user role assignment rejects privilege escalation", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    roleTarget: { id: "user-2", email: "operator@example.test", full_name: "Operator", is_active: 1 },
    roleRows: [{ id: "role-admin" }],
    requestedPermissions: [{ permission_code: "garment:buyers:read" }, { permission_code: "garment:users:manage" }]
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2/roles", {
    method: "PATCH", accessToken: await token(), body: { role_ids: ["role-admin"] }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "role_assignment_forbidden");
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("organization user profile update validates tenant branch and records before/after audit", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    profileUser: { id: "user-2", email: "old@example.test", full_name: "Old Name", branch_id: null },
    branch: { id: "branch-1" }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2", {
    method: "PATCH", accessToken: await token(),
    body: { email: "NEW@example.test", full_name: "New Name", branch_id: "branch-1" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, {
    id: "user-2", email: "new@example.test", full_name: "New Name", branch_id: "branch-1"
  });
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.count, 2);
  assert.match(batch.statements[0].sql, /WHERE organization_id = \? AND id = \?/);
  assert.match(batch.statements[1].sql, /USER_PROFILE_UPDATED/);
  assert.match(batch.statements[1].sql, /changes\(\) = 1/);
  assert.deepEqual(batch.statements[0].values.slice(0, 5), ["new@example.test", "New Name", "branch-1", "org-1", "user-2"]);
});

test("organization user profile update preserves existing branch when branch_id is omitted", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    profileUser: { id: "user-2", email: "old@example.test", full_name: "Old Name", branch_id: "branch-1" },
    branch: { id: "branch-1" }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2", {
    method: "PATCH", accessToken: await token(),
    body: { email: "new@example.test", full_name: "New Name" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.statements[0].values[2], "branch-1");
});

test("organization user profile update rejects duplicate email without writing", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    profileUser: { id: "user-2", email: "old@example.test", full_name: "Old Name", branch_id: null },
    duplicateProfileEmail: { id: "user-3" }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2", {
    method: "PATCH", accessToken: await token(),
    body: { email: "taken@example.test", full_name: "New Name" }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, "email_already_exists");
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("organization user can be deactivated with tenant-scoped audit trail", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    targetUser: { id: "user-2", email: "operator@example.test", full_name: "Operator", is_active: 1, can_manage_users: 0 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2/status", {
    method: "PATCH", accessToken: await token(), body: { is_active: false }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.is_active, false);
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.count, 2);
  assert.match(batch.statements[0].sql, /UPDATE users SET is_active/);
  assert.equal(batch.statements[1].values[4], "USER_DEACTIVATED");
  assert.match(batch.statements[1].sql, /changes\(\) > 0/);
});

test("organization user administration prevents disabling the last active administrator", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    targetUser: { id: "user-2", email: "admin2@example.test", full_name: "Admin Two", is_active: 1, can_manage_users: 1 },
    activeAdmins: { total: 1 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2/status", {
    method: "PATCH", accessToken: await token(), body: { is_active: false }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, "last_active_administrator");
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("organization user administration prevents disabling the current administrator", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    targetUser: { id: "user-1", email: "admin@example.test", full_name: "Admin", is_active: 1, can_manage_users: 1 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-1/status", {
    method: "PATCH", accessToken: await token(), body: { is_active: false }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, "cannot_disable_self");
  assert.equal(db.calls.some(call => call.operation === "batch"), false);
});

test("organization can deactivate a non-admin while retaining its only active administrator", async () => {
  const db = mockDb({ permissions: ["garment:users:manage"], firstRows: {
    targetUser: { id: "user-2", email: "operator@example.test", full_name: "Operator", is_active: 1, can_manage_users: 0 },
    activeAdmins: { total: 1 }
  } });
  const response = await handleGarmentApi(request("/api/v1/garment/users/user-2/status", {
    method: "PATCH", accessToken: await token(), body: { is_active: false }
  }), { AUTH_SECRET: secret, DB: db });
  assert.equal(response.status, 200);
  const batch = db.calls.find(call => call.operation === "batch");
  assert.equal(batch.statements[0].values[6], 0, "non-admin target must not require a second active administrator");
});
