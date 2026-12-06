# Deployment Build Steps

1. From the project root, run `cd client && npm run build`.
2. Confirm `client/build/` exists and contains `index.html` and static files.
3. Start the server with `npm run dev` or `npm start` in `server/`. It will also
   serve the React app on the same port (5000 by default).

Alternatively, run `npm run build:client` in `server/` to install the client
dependencies and build the frontend.

Frontend serving activates when `client/build/index.html` exists at server
startup, regardless of `NODE_ENV`. Without a build, the server remains API-only.
Build before starting the server, or restart it after creating the build.
Rebuild after frontend edits to update the deployed pages.

Separate local development still uses `npm start` in `client/` and
`npm run dev` in `server/`; the React development server keeps its own hot reload.
The client uses `/api` by default. Leave `REACT_APP_API_URL` unset for a
same-origin deployment unless a different API address is intentional.

## Private staging rehearsal

After building the client, run `node scripts/rehearseStaging.js` from
`server/`. It uses local MySQL credentials with permission to create and
drop a new database. The script creates a temporary synthetic database,
starts the production build on `127.0.0.1:5011`, checks front-end and API
routing, and runs the E2E smoke test. It then stops its server and removes
the temporary database. It does not use the configured application database.

For hosted staging, provision a separate empty database and restrict access
to your team at the hosting layer before exposing any endpoint. Do not
import local data, use the schema's demo credentials, or use a public staging
URL without an access gate. Configure a fresh JWT secret, unique staff
credentials, and verified database TLS before opening access. A passing local
rehearsal does not verify those hosting settings.

## Northflank + Aiven private staging

1. In Aiven, create an empty database named `dt_staging` and a dedicated
   staging database user. Give that user access only to the staging
   database. Download the project CA certificate. Do not import a dump.
2. In Northflank, build the root `Dockerfile` from the staging Git branch.
   Set port `5000` to **Private** HTTP under Networking; do not add a
   public port or domain. Confirm this after port detection.
3. Set the runtime variables `DB_HOST`, `DB_PORT`, `DB_NAME=dt_staging`,
   `DB_USER`, `DB_PASSWORD`, `DB_SSL_REQUIRED=true`, and a fresh
   `JWT_SECRET`. Mount the Aiven CA as a secret file and set
   `DB_SSL_CA_FILE` to its full path. Keep the certificate, passwords, and
   JWT signing secret out of source control and build arguments.
4. Before opening access, run a **single** one-off job from the staged
   image with command `node scripts/bootstrapStaging.js`. Give that job
   the database settings from step 3 plus `BOOTSTRAP_ADMIN_EMAIL` and a
   unique `BOOTSTRAP_ADMIN_PASSWORD` of at least 16 characters. Only the
   job needs those two bootstrap secrets. Remove them after it succeeds.
   The job refuses non-empty databases; if a partial setup fails, review
   the database rather than retrying blindly.
5. Forward the private port to localhost using Northflank's forwarding
   feature. Sign in as the new super admin, create separate test admin
   and staff users, and add only synthetic students and bookings. Check
   registration, booking, queue transitions, and client route refreshes
   through the forwarded port. This is private staging, not approval to
   launch with real student records.
