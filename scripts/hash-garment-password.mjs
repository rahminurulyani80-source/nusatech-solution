import { webcrypto } from "node:crypto";
import { stdin, stdout } from "node:process";

const chunks = [];
for await (const chunk of stdin) chunks.push(chunk);
const password = Buffer.concat(chunks).toString("utf8").replace(/[\\r\\n]+$/, "");
if (password.length < 12 || password.length > 256) {
  stdout.write("Password harus 12–256 karakter. Tidak ada hash yang dibuat.\\n");
  process.exitCode = 1;
} else {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const material = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = new Uint8Array(await webcrypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, 256
  ));
  const encode = (bytes) => Buffer.from(bytes).toString("base64url");
  stdout.write("pbkdf2-sha256$310000$" + encode(salt) + "$" + encode(derived) + "\\n");
}
