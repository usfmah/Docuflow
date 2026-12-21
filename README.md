# DocuFlow lab

Node 24, npm, Git and Bash. Run npm ci then npm test (includes build), npm start. Use PORT=3300 npm start if 3000 is occupied. Only use synthetic data on loopback. Run commands from this directory. ESM imports name the emitted .js file. Vitest exercises compiled Nest decorators through Supertest.

Before tests and startup use an isolated Docker Compose v2 project with free loopback ports. Never use production for these tests. From a fresh clone after npm ci run

    docker compose up -d --wait
    source local.sh
    node migrate.mjs
    npm test
    npm start

Source local.sh in each new terminal. Stop with docker compose down. Data persists. Use a new Compose project per checkpoint, e.g. export COMPOSE_PROJECT_NAME=flow04 before startup. Apply migrations forward only.

After build and migration, create a new user with a unique login and a 15–256 character password. Substitute reader for writer to grant read access only.

    read -rs INITIAL_PASSWORD
    INITIAL_PASSWORD="$INITIAL_PASSWORD" node invite.mjs alex acme writer
    unset INITIAL_PASSWORD

POST JSON containing login and password to /sessions. Send Authorization: Bearer TOKEN for /api/v1/workspaces/acme/documents. DELETE /sessions revokes the token.

npm test initializes the local Moto bucket. PUT JSON with a text field to /api/v1/workspaces/acme/documents/ID/content. GET the sibling download endpoint for a 60 second bearer URL. Moto is disposable and does not enforce production IAM. Reset the disposable database together with object storage if replacing the emulator.

GET /api/v1/workspaces/acme/search?q=lantern or /counts. A bearer-authenticated GET of documents/ID/events streams one status snapshot per second for up to a minute. Reconnect for long jobs. For one trusted destination set HOOK_WORKSPACE, HOOK_URL (HTTPS), HOOK_SECRET (at least 32 random characters). Receiver verifies hex HMAC-SHA256 of raw body in X-Signature and deduplicates by event id. Unsent deliveries with five attempts need operator review. Configure no real hooks in tests.

See openapi.json for request shapes. The CI workflow publishes a Docker archive for a controlled release. Outside local Compose supply DATABASE_URL, AWS_REGION, BUCKET and a restricted AWS role, optionally S3_ENDPOINT and REDIS_URL. Migrate separately with node migrate.mjs before startup. Only expose the private HTTP listener through a TLS proxy. Provision a private bucket independently. Protect /health/ready from public access.

Limits include single destination, process-wide login shedding, stale summaries, no OCR, no lifecycle collection for unreferenced objects and no automatic data retention policy. Treat this as a teaching service. Before accepting sensitive data establish tenant quotas, object deletion and backup retention, audit logging, secret rotation, external rate limits and independent review.
