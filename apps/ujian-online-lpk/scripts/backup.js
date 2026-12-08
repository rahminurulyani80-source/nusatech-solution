require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const source = path.resolve(process.cwd(), process.env.DATABASE_FILE || './data/ujian-lpk.sqlite');
if (!fs.existsSync(source)) {
  console.error('Database belum ada:', source);
  process.exit(1);
}
const targetDir = path.resolve('./backups');
fs.mkdirSync(targetDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = path.join(targetDir, `ujian-lpk-${stamp}.sqlite`);
const db = new Database(source, { readonly: true, fileMustExist: true });
db.backup(target).then(() => {
  db.close();
  console.log('Backup berhasil:', target);
}).catch(error => {
  db.close();
  console.error('Backup gagal:', error.message);
  process.exit(1);
});
