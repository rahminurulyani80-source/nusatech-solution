import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, readFile, rm } from "node:fs/promises";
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

test("self-hosted SQLite server migrates schema and serves authenticated API shell", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "garment-local-"));
  const port = await freePort();
  const secret = "local-test-secret-" + "x".repeat(40);
  const child = spawn(process.execPath, ["--experimental-sqlite", "src/local-server.js"], {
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

    const db = new DatabaseSync(join(dataDir, "garment.sqlite"));
    const tables = db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n;
    assert.ok(Number(tables) >= 33, "migrations did not create the expected schema");
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM permissions").get().n, 29);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM _garment_local_migrations").get().n, 7);
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
    db.close();

    const bootstrap = spawnSync(process.execPath, [
      "--experimental-sqlite", "scripts/bootstrap-garment-admin.mjs",
      "TESTORG", "Test Organization", "admin@example.test", "Test Administrator"
    ], {
      cwd: process.cwd(),
      input: "CorrectHorseBatteryStaple2026!\n",
      encoding: "utf8",
      env: { ...process.env, GARMENT_DATA_DIR: dataDir }
    });
    assert.equal(bootstrap.status, 0, "administrator bootstrap failed: " + bootstrap.stderr);
    assert.match(bootstrap.stdout, /Administrator created successfully/);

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
  } finally {
    child.kill("SIGTERM");
    await new Promise(resolve => child.once("exit", resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});
