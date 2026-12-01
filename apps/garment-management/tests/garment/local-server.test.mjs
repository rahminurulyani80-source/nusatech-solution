import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.listen(0, "127.0.0.1", resolve).once("error", reject));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("local server refuses to start without a sufficiently long AUTH_SECRET", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "garment-no-secret-"));
  try {
    const result = spawnSync(process.execPath, ["--experimental-sqlite", "apps/garment-management/src/local-server.js"], {
      cwd: process.cwd(),
      encoding: "utf8",
      timeout: 10000,
      env: { ...process.env, AUTH_SECRET: "", GARMENT_DATA_DIR: dataDir }
    });
    assert.equal(result.status, 1, "server must fail closed when AUTH_SECRET is missing");
    assert.match(result.stderr, /AUTH_SECRET must be set to at least 32 random characters/);
    await assert.rejects(access(join(dataDir, "garment.sqlite")), {
      code: "ENOENT"
    }, "database must not be initialized without a valid authentication secret");
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("self-hosted SQLite server completes authenticated procurement-to-shipment workflow", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "garment-local-"));
  const port = await freePort();
  const secret = "local-test-secret-" + "x".repeat(40);
  const child = spawn(process.execPath, ["--experimental-sqlite", "apps/garment-management/src/local-server.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", AUTH_SECRET: secret, GARMENT_DATA_DIR: dataDir },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let logs = "";
  child.stdout.on("data", chunk => { logs += chunk.toString(); });
  child.stderr.on("data", chunk => { logs += chunk.toString(); });
  const base = "http://127.0.0.1:" + port;
  try {
    let health;
    for (let attempt = 0; attempt < 80; attempt++) {
      if (child.exitCode !== null) throw new Error("Local server exited early: " + logs);
      try {
        health = await fetch(base + "/api/v1/health");
        if (health.ok) break;
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(health?.ok, "local health endpoint did not become ready: " + logs);
    assert.deepEqual(await health.json(), { service: "garment-management-api", status: "ok" });

    const page = await fetch(base + "/garment/");
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Garment Management/);

    // Protected business endpoints must reject anonymous and malformed bearer requests.
    const anonymousBuyers = await fetch(base + "/api/v1/garment/buyers");
    assert.equal(anonymousBuyers.status, 401, "anonymous request must not read organization data");
    const anonymousBody = await anonymousBuyers.json();
    assert.ok(anonymousBody.error, "anonymous rejection should return a structured error");

    const malformedBearer = await fetch(base + "/api/v1/garment/buyers", {
      headers: { authorization: "Bearer not-a-valid-token" }
    });
    assert.equal(malformedBearer.status, 401, "malformed bearer token must not read organization data");

    const db = new DatabaseSync(join(dataDir, "garment.sqlite"));
    const tables = db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n;
    assert.ok(Number(tables) >= 33, "migrations did not create the expected schema");
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM permissions").get().n, 29);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM _garment_local_migrations").get().n, 9);
    assert.ok(db.prepare("PRAGMA table_info(users)").all().some(column => column.name === "password_change_required"), "forced password change column was not migrated");
    assert.ok(db.prepare("PRAGMA table_info(users)").all().some(column => column.name === "auth_token_version"), "access token version column was not migrated");
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
    db.close();

    const bootstrap = spawnSync(process.execPath, [
      "--experimental-sqlite", "apps/garment-management/scripts/bootstrap-garment-admin.mjs",
      "TESTORG", "Test Organization", "admin@example.test", "Test Administrator"
    ], {
      cwd: process.cwd(),
      input: "CorrectHorseBatteryStaple2026!\n",
      encoding: "utf8",
      env: { ...process.env, GARMENT_DATA_DIR: dataDir }
    });
    assert.equal(bootstrap.status, 0, "administrator bootstrap failed: " + bootstrap.stderr);
    assert.match(bootstrap.stdout, /Administrator created successfully/);

    const rejectedLogin = await fetch(base + "/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@example.test", password: "definitely-wrong-password" })
    });
    assert.equal(rejectedLogin.status, 401, "incorrect administrator password must be rejected");
    assert.equal((await rejectedLogin.json()).error, "invalid_credentials");

    const login = await fetch(base + "/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@example.test", password: "CorrectHorseBatteryStaple2026!" })
    });
    const loginBody = await login.json();
    assert.equal(login.status, 200, "administrator login failed: " + JSON.stringify(loginBody));
    const tokens = loginBody;
    assert.ok(tokens.access_token, "login did not issue an access token");

    const createBuyer = await fetch(base + "/api/v1/garment/buyers", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + tokens.access_token },
      body: JSON.stringify({ code: "BUY-001", name: "Test Buyer", email: "buyer@example.test", phone: "08123456789" })
    });
    const buyerBody = await createBuyer.json();
    assert.equal(createBuyer.status, 201, "authenticated buyer creation failed: " + JSON.stringify(buyerBody));
    const buyer = buyerBody;
    assert.equal(buyer.data.code, "BUY-001");

    const buyerList = await fetch(base + "/api/v1/garment/buyers", {
      headers: { authorization: "Bearer " + tokens.access_token }
    });
    assert.equal(buyerList.status, 200);
    assert.equal((await buyerList.json()).data.length, 1);

    const api = async (path, method = "GET", body = undefined) => {
      const response = await fetch(base + path, {
        method,
        headers: {
          authorization: "Bearer " + tokens.access_token,
          ...(body === undefined ? {} : { "content-type": "application/json" })
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      const payload = await response.json();
      assert.ok(response.ok, method + " " + path + " failed (" + response.status + "): " + JSON.stringify(payload));
      return payload.data ?? payload;
    };

    // Exercise role creation fixtures, user provisioning, real SQL role reassignment, and least privilege on SQLite.
    const roleDb = new DatabaseSync(join(dataDir, "garment.sqlite"));
    const adminRecord = roleDb.prepare("SELECT id, organization_id FROM users WHERE email = ?").get("admin@example.test");
    assert.ok(adminRecord?.id, "bootstrapped administrator was not persisted");
    const limitedRoleId = "role-merchandiser-local";
    roleDb.prepare("INSERT INTO roles (id, organization_id, code, name, is_system) VALUES (?, ?, ?, ?, 0)")
      .run(limitedRoleId, adminRecord.organization_id, "MERCHANDISER", "Merchandiser");
    roleDb.prepare("INSERT INTO role_permissions (organization_id, role_id, permission_code) VALUES (?, ?, ?)")
      .run(adminRecord.organization_id, limitedRoleId, "garment:buyers:read");
    roleDb.close();

    const merchandiser = await api("/api/v1/garment/users", "POST", {
      email: "merchandiser@example.test", full_name: "Test Merchandiser",
      password: "Merchandiser-Local-2026!", role_id: limitedRoleId
    });
    assert.ok(merchandiser.id, "organization user provisioning did not return a user ID");
    const roleAssignment = await api("/api/v1/garment/users/" + merchandiser.id + "/roles", "PATCH", {
      role_ids: [limitedRoleId]
    });
    assert.deepEqual(roleAssignment.role_ids, [limitedRoleId], "role assignment did not persist the selected role");

    const organizationUsers = await api("/api/v1/garment/users");
    const listedMerchandiser = organizationUsers.find(user => user.id === merchandiser.id);
    assert.equal(listedMerchandiser?.role_codes, "MERCHANDISER", "user list did not reflect the assigned role");

    const limitedLogin = await fetch(base + "/api/v1/auth/login", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "merchandiser@example.test", password: "Merchandiser-Local-2026!" })
    });
    const limitedTokens = await limitedLogin.json();
    assert.equal(limitedLogin.status, 200, "least-privilege user login failed: " + JSON.stringify(limitedTokens));
    const allowedBuyerRead = await fetch(base + "/api/v1/garment/buyers", {
      headers: { authorization: "Bearer " + limitedTokens.access_token }
    });
    assert.equal(allowedBuyerRead.status, 200, "assigned buyer-read permission should allow buyer listing");
    const deniedOrderRead = await fetch(base + "/api/v1/garment/orders", {
      headers: { authorization: "Bearer " + limitedTokens.access_token }
    });
    assert.equal(deniedOrderRead.status, 403, "buyer-only user must not read customer orders");
    const deniedBuyerWrite = await fetch(base + "/api/v1/garment/buyers", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + limitedTokens.access_token },
      body: JSON.stringify({ code: "BUY-FORBIDDEN", name: "Forbidden Buyer" })
    });
    assert.equal(deniedBuyerWrite.status, 403, "buyer-only user must not create buyers");

    const demoteLastAdmin = await fetch(base + "/api/v1/garment/users/" + adminRecord.id + "/roles", {
      method: "PATCH",
      headers: { "content-type": "application/json", authorization: "Bearer " + tokens.access_token },
      body: JSON.stringify({ role_ids: [limitedRoleId] })
    });
    assert.equal(demoteLastAdmin.status, 409, "the only active administrator must not lose user-management permission");
    assert.equal((await demoteLastAdmin.json()).error, "last_active_administrator");

    const roleAuditDb = new DatabaseSync(join(dataDir, "garment.sqlite"));
    assert.equal(Number(roleAuditDb.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'USER_CREATED' AND entity_id = ?").get(merchandiser.id).n), 1);
    assert.equal(Number(roleAuditDb.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'USER_ROLES_UPDATED' AND entity_id = ?").get(merchandiser.id).n), 1);
    roleAuditDb.close();

    const style = await api("/api/v1/garment/styles", "POST", {
      style_code: "ST-LOCAL-01", name: "Local Test Tee", product_type: "T-Shirt"
    });
    const supplier = await api("/api/v1/garment/suppliers", "POST", {
      code: "SUP-LOCAL-01", name: "Local Fabric Supplier"
    });
    const material = await api("/api/v1/garment/materials", "POST", {
      code: "FAB-LOCAL-01", name: "Cotton Fabric", category: "FABRIC", unit_code: "MTR"
    });
    const warehouse = await api("/api/v1/garment/warehouses", "POST", {
      code: "WH-LOCAL-01", name: "Main Local Warehouse"
    });

    const supplierPo = await api("/api/v1/garment/procurement/purchase-orders", "POST", {
      po_number: "SUP-PO-LOCAL-01", supplier_id: supplier.id, warehouse_id: warehouse.id,
      order_date: "2026-11-30", expected_date: "2026-12-05",
      lines: [{ material_id: material.id, ordered_quantity: 100, unit_cost_minor: 1200 }]
    });
    const liveDb = new DatabaseSync(join(dataDir, "garment.sqlite"));
    const supplierLine = liveDb.prepare("SELECT id FROM supplier_purchase_order_lines WHERE purchase_order_id = ?").get(supplierPo.id);
    assert.ok(supplierLine?.id, "supplier PO line was not persisted");
    await api("/api/v1/garment/procurement/purchase-orders/" + supplierPo.id + "/status", "PATCH", { status: "APPROVED" });

    const receipt = await api("/api/v1/garment/inventory/receipts", "POST", {
      warehouse_id: warehouse.id, material_id: material.id, supplier_id: supplier.id,
      purchase_order_line_id: supplierLine.id, lot_number: "LOT-LOCAL-01",
      received_at: "2026-11-30", quantity: 100, idempotency_key: "receipt-local-01"
    });

    const bom = await api("/api/v1/garment/boms", "POST", {
      style_id: style.id, version: "V1", effective_from: "2026-11-30",
      lines: [{ material_id: material.id, quantity_per_unit: 1, wastage_percent: 5 }]
    });
    await api("/api/v1/garment/boms/" + bom.id + "/activate", "POST");

    const order = await api("/api/v1/garment/orders", "POST", {
      po_number: "BUYER-PO-LOCAL-01", buyer_id: buyer.data.id, order_date: "2026-11-30",
      lines: [{
        style_id: style.id, color_code: "BLK", color_name: "Black", quantity: 10,
        unit_price_minor: 25000,
        sizes: [{ size_code: "S", quantity: 5 }, { size_code: "M", quantity: 5 }]
      }]
    });
    await api("/api/v1/garment/orders/" + order.id + "/status", "PATCH", { status: "SUBMITTED" });
    await api("/api/v1/garment/orders/" + order.id + "/status", "PATCH", { status: "APPROVED" });
    const orderLine = liveDb.prepare("SELECT id FROM customer_order_lines WHERE order_id = ?").get(order.id);
    assert.ok(orderLine?.id, "customer order line was not persisted");

    const production = await api("/api/v1/garment/production/orders", "POST", {
      order_line_id: orderLine.id, job_number: "JOB-LOCAL-01",
      output_warehouse_id: warehouse.id, planned_quantity: 10,
      planned_start_date: "2026-11-30", planned_end_date: "2026-12-05"
    });
    await api("/api/v1/garment/production/orders/" + production.id + "/status", "PATCH", { status: "IN_PROGRESS" });
    await api("/api/v1/garment/inventory/issues", "POST", {
      lot_id: receipt.lot_id, quantity: 10, idempotency_key: "issue-local-01",
      reference_type: "PRODUCTION", reference_id: production.id
    });
    const completion = await api("/api/v1/garment/production/orders/" + production.id + "/status", "PATCH", {
      status: "COMPLETED", produced_quantity: 10
    });
    const qc = await api("/api/v1/garment/qc/inspections", "POST", {
      production_order_id: production.id, inspection_number: "QC-LOCAL-01",
      inspected_quantity: 10, accepted_quantity: 10, rejected_quantity: 0, result: "PASS"
    });
    const packing = await api("/api/v1/garment/packing/batches", "POST", {
      customer_order_id: order.id, batch_number: "PACK-LOCAL-01"
    });
    await api("/api/v1/garment/packing/batches/" + packing.id + "/cartons", "POST", {
      carton_number: "CTN-LOCAL-01", gross_weight_grams: 12000, net_weight_grams: 11000,
      items: [{ order_line_id: orderLine.id, quantity: 10 }]
    });
    await api("/api/v1/garment/packing/batches/" + packing.id + "/status", "PATCH");
    const shipment = await api("/api/v1/garment/shipments", "POST", {
      packing_batch_id: packing.id, shipment_number: "SHP-LOCAL-01"
    });
    await api("/api/v1/garment/shipments/" + shipment.id + "/status", "PATCH", {
      status: "SHIPPED", carrier: "Local Carrier", tracking_number: "TRACK-LOCAL-01"
    });
    await api("/api/v1/garment/shipments/" + shipment.id + "/status", "PATCH", { status: "DELIVERED" });

    assert.equal(liveDb.prepare("SELECT status FROM customer_orders WHERE id = ?").get(order.id).status, "CLOSED");
    assert.equal(liveDb.prepare("SELECT status FROM shipments WHERE id = ?").get(shipment.id).status, "DELIVERED");
    assert.equal(Number(liveDb.prepare("SELECT SUM(quantity_delta) AS qty FROM stock_movements WHERE lot_id = ?").get(receipt.lot_id).qty), 90);
    assert.equal(Number(liveDb.prepare("SELECT SUM(quantity_delta) AS qty FROM finished_goods_movements WHERE lot_id = ?").get(completion.finished_goods_lot_id).qty), 0);
    assert.ok(Number(liveDb.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE organization_id = (SELECT organization_id FROM users WHERE id = (SELECT created_by FROM customer_orders WHERE id = ?))").get(order.id).n) >= 15);
    liveDb.close();

    const backupDir = join(dataDir, "backup-output");
    const backupResult = spawnSync(process.execPath, ["--experimental-sqlite", "apps/garment-management/scripts/backup-garment-db.mjs", backupDir], {
      cwd: process.cwd(), encoding: "utf8", env: { ...process.env, GARMENT_DATA_DIR: dataDir }
    });
    assert.equal(backupResult.status, 0, "database backup failed: " + backupResult.stderr);
    const backupPath = backupResult.stdout.trim().replace(/^Backup verified: /, "");
    assert.ok(backupPath.endsWith(".sqlite"), "backup utility did not return a SQLite snapshot");

    const restoreDir = join(dataDir, "restore-output");
    const restoreResult = spawnSync(process.execPath, ["--experimental-sqlite", "apps/garment-management/scripts/restore-garment-db.mjs", backupPath, restoreDir], {
      cwd: process.cwd(), encoding: "utf8", env: { ...process.env, GARMENT_DATA_DIR: dataDir }
    });
    assert.equal(restoreResult.status, 0, "database restore failed: " + restoreResult.stderr);
    const restoredDb = new DatabaseSync(join(restoreDir, "garment.sqlite"));
    assert.equal(restoredDb.prepare("SELECT status FROM customer_orders WHERE po_number='BUYER-PO-LOCAL-01'").get().status, "CLOSED");
    assert.equal(restoredDb.prepare("SELECT status FROM shipments WHERE shipment_number='SHP-LOCAL-01'").get().status, "DELIVERED");
    assert.deepEqual(restoredDb.prepare("PRAGMA foreign_key_check").all(), []);
    restoredDb.close();
  } finally {
    child.kill("SIGTERM");
    await new Promise(resolve => child.once("exit", resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});
