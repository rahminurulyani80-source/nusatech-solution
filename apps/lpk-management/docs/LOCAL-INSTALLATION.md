# LPK Management — local installation

## Requirements
- Node.js 22.13 or later.
- Local disk directory with restricted permissions.
- No cloud database or external runtime.

## Install and initialize
From the repository root:
```sh
node --version
npm run start:lpk
```
The first start creates `var/lpk/lpk.sqlite`, applies the SQL schema and listens on `127.0.0.1:8789`. Check `http://127.0.0.1:8789/api/health`, then stop the server with Ctrl+C.

## Create first administrator
Run in a private terminal:
```sh
export LPK_ADMIN_EMAIL="admin@example.test"
export LPK_ADMIN_NAME="Administrator LPK"
read -s -p "Password (minimum 14 characters): " LPK_ADMIN_PASSWORD
export LPK_ADMIN_PASSWORD
npm run bootstrap:lpk-admin
unset LPK_ADMIN_PASSWORD
```
The bootstrap creates a `super_admin` account. It refuses missing credentials or passwords shorter than 14 characters.

## Run
```sh
npm run start:lpk
```
Open `http://127.0.0.1:8789/`. Create training programs, participants and their login accounts, cohorts, instructor accounts and training sessions. Admins can create MCQ exams, add questions, publish them, and participants can sign in to take published exams. Attendance is linked to training sessions; instructor access is scoped to assigned sessions. Certificates can be issued after marking a participant completed and publicly verified by certificate number.

## Backup and restore
**Stop the LPK server before backup or restore.** Keep backups outside Git and restrict filesystem access.
```sh
npm run backup:lpk-db
npm run backup:lpk-db -- /secure/backups/lpk.sqlite
npm run restore:lpk-db -- /secure/backups/lpk.sqlite
```
Backup creates a consistent SQLite snapshot (including committed WAL data), verifies integrity and foreign keys, and atomically publishes the completed file. A per-destination lock prevents concurrent writers; an existing backup is never overwritten. If a backup process is interrupted, it may leave a `.lock` file. Before removing a stale lock, verify that no backup process is still running and that the matching `.tmp-*` staging file is not in use. Restore verifies SQLite integrity and foreign-key integrity before replacing the database. If a database exists, a pre-restore safety copy is retained beside it.

## Security boundary
- Keep listener bound to loopback. Do not expose port 8789 directly to the internet.
- Use synthetic test data only until full acceptance.
- Use institution-controlled HTTPS reverse proxy/VPN/firewall only after separate security review.
- Store `var/lpk` and backups encrypted/access-controlled.
- Current app is a development MVP, not production-ready; see [requirements](REQUIREMENTS.md) for outstanding gates.


### Private evidence and institution assets
The SQLite backup above does not contain uploaded private files. Back up those separately as part of the same maintenance window:

```sh
npm run backup:lpk-private-files
# or choose a destination directory
npm run backup:lpk-private-files -- /secure/backups/lpk/private-files-2026-12-07
npm run restore:lpk-private-files -- /secure/backups/lpk/private-files-2026-12-07
```

The private-files backup includes `private-assets` (institution logo/signature assets) and `private-documents` (admission documents and practical evidence), with a SHA-256 manifest. Backup rejects symlinked or non-directory source roots, checks copied entries for symbolic links and unsupported filesystem types, and refuses an output destination that overlaps either private source directory. Restore validates every listed file's path, regular-file type, size and SHA-256 before changing live directories; it rejects symbolic links, duplicate/unsafe manifest paths and unsafe live directory roots, and keeps a local safety copy. Stop the application before backup or restore, protect both database and private-file backups as sensitive data, and keep the database and corresponding private-file backup from the same maintenance window together. Restore the database and private files as a coordinated recovery operation; the two commands are separate and are not a single atomic transaction.

Private-file restore checks the entire archived directory tree against the manifest before changing live files. It rejects extra or missing files, symbolic links, unsupported filesystem entries, unsafe paths, duplicate entries, and size/hash mismatches. Only the verified tree is copied into staging. The current live private directories are also checked recursively before a safety copy is made. Backup archives contain both private root directories even when one source directory is absent, so the restore layout remains consistent. The database and private files are still restored as separate operations; stop the application and use backups from the same maintenance window.
