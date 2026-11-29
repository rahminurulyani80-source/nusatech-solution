import { webcrypto } from "node:crypto";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";

const rl = createInterface({ input: stdin, output: stdout });
try {
  const password = await rl.question("Password administrator (minimal 12 karakter): ");
  if (password.length < 12 || password.length > 256) throw new Error("Password harus 12–256 karakter.");
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const material = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = new Uint8Array(await webcrypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, 256
  ));
  const encode = (bytes) => Buffer.from(bytes).toString("base64url");
  stdout.write("\nPassword hash (simpan secara rahasia, jangan commit):\n");
  stdout.write("pbkdf2-sha256$310000$" + encode(salt) + "$" + encode(derived) + "\n");
} finally {
  rl.close();
}
