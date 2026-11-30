import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("Garment browser E2E: administrator login, module navigation, buyer creation and logout", { timeout: 90000 }, async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "garment-browser-e2e-"));
  const port = await freePort();
  const base = "http://127.0.0.1:" + port;
  const password = "BrowserE2E-Admin-2026!";
  const child = spawn(process.execPath, ["--experimental-sqlite", "apps/garment-management/src/local-server.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", AUTH_SECRET: "browser-e2e-secret-" + "x".repeat(40), GARMENT_DATA_DIR: dataDir },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let logs = "";
  child.stdout.on("data", chunk => { logs += chunk.toString(); });
  child.stderr.on("data", chunk => { logs += chunk.toString(); });
  let browser;
  try {
    const bootstrap = spawnSync(process.execPath, [
      "--experimental-sqlite", "apps/garment-management/scripts/bootstrap-garment-admin.mjs",
      "E2EORG", "Browser E2E Organization", "e2e-admin@example.test", "Browser E2E Admin"
    ], {
      cwd: process.cwd(), input: password + "\n", encoding: "utf8",
      env: { ...process.env, GARMENT_DATA_DIR: dataDir }, timeout: 20000
    });
    assert.equal(bootstrap.status, 0, "admin bootstrap failed: " + bootstrap.stderr);

    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error("local server exited: " + logs);
      try {
        const response = await fetch(base + "/api/v1/health");
        if (response.ok) { ready = true; break; }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(ready, true, "local server did not become ready: " + logs);

    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    await page.goto(base + "/garment/", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Masuk ke Garment" }).waitFor();
    await page.locator("#email").fill("e2e-admin@example.test");
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await page.getByRole("heading", { name: "Dashboard Garment" }).waitFor();
    await page.getByText("Browser E2E Admin", { exact: false }).waitFor();

    for (const [label, heading] of [
      ["Buyer", "Data Buyer"],
      ["Style", "Data Style"],
      ["Supplier", "Data Supplier"],
      ["Material", "Master Material"],
      ["Gudang", "Gudang"],
      ["Persediaan", "Persediaan Material"],
      ["Mutasi Stok", "Mutasi Stok"],
      ["Barang Jadi", "Stok Barang Jadi"],
      ["Produksi", "Produksi"],
      ["QC", "Quality Control"],
      ["Packing", "Packing"],
      ["Shipment", "Shipment"],
      ["Pembelian", "Pembelian Bahan Baku"],
      ["BOM", "Bill of Materials"],
      ["Pengguna", "Pengguna"],
      ["Peran", "Peran & Hak Akses"]
    ]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("heading", { name: heading, exact: true }).waitFor();
      await page.locator("#dataError").waitFor({ state: "hidden" });
    }

    await page.getByRole("button", { name: "Buyer", exact: true }).click();
    await page.getByRole("button", { name: "Tambah data", exact: true }).click();
    await page.locator("#field_code").fill("BUY-E2E-001");
    await page.locator("#field_name").fill("Browser E2E Buyer");
    await page.locator("#field_email").fill("buyer-e2e@example.test");
    await page.locator("#field_phone").fill("081234567890");
    await page.locator("#saveButton").click();
    await page.getByRole("cell", { name: "BUY-E2E-001", exact: true }).waitFor();
    await page.getByRole("cell", { name: "Browser E2E Buyer", exact: true }).waitFor();

    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await page.getByRole("heading", { name: "Masuk ke Garment" }).waitFor();
    assert.deepEqual(pageErrors, [], "browser raised uncaught JavaScript errors");

    const anonymousResponse = await page.request.get(base + "/api/v1/garment/buyers");
    assert.equal(anonymousResponse.status(), 401, "logout must leave protected API inaccessible without a token");
  } finally {
    if (browser) await browser.close();
    child.kill("SIGTERM");
    if (child.exitCode === null) await new Promise(resolve => child.once("exit", resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});
