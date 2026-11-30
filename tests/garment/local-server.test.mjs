import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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
  } finally {
    child.kill("SIGTERM");
    await new Promise(resolve => child.once("exit", resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});
