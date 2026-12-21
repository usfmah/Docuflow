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
