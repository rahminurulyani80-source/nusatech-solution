# Production deployment requirements

The website is not online yet because a GitHub repository is source-code storage, not a web host. A live deployment requires an authorized hosting target and deployment configuration.

## Required access
1. Hosting provider and account access, or a deployment token with least-privilege permissions.
2. Domain name and DNS management access if a custom domain is required.
3. MySQL host, database name, database username, and password created in the hosting control panel.
4. Confirmation that the hosting plan supports the selected PHP version and required extensions.

## Safe deployment sequence
1. Create a separate production database and restricted database user.
2. Import `database/schema.sql` into that new database.
3. Configure environment variables in the hosting control panel; do not upload real secrets to GitHub.
4. Deploy the application files to the configured document root.
5. Configure HTTPS, permissions, backups, and error logging.
6. Run smoke tests for homepage, inquiry form, database connectivity, and mobile layout.

## Important
- No database server has been provisioned by this repository commit.
- The SQL file defines the initial tables; it does not create a remote database.
- No hosting credentials or DNS changes have been made.
- Do not reuse credentials from another application without explicit confirmation that this is the intended hosting/database.
