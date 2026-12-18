# CPSPA Connect

CPSPA Connect is organized into three top-level areas: `frontend/` contains the React client, `backend/server/` contains the Express API organized into MVC folders, `backend/database/` contains PostgreSQL initialization and migrations, and `docker/` contains the Compose configuration.

## Run locally

Requirements: Node.js 20+ and Docker Desktop.

To start the full system, run `docker compose up -d` from the project root. The root `compose.yaml` includes the service definition in `docker/docker-compose.yml`. The frontend is available at http://localhost:5173, the API at http://localhost:4000, and PostgreSQL at localhost:5434. Stop the services with `docker compose down`. Compose applies database migrations before starting the API.

Copy `.env.example` to `.env` and configure SMTP before using student email verification or faculty account invitations. For Gmail SMTP, use an App Password. Each professor connects their Google Calendar from the faculty workspace before the system can create one-hour Google Meet events on that professor’s calendar. Create a Google OAuth web client and allow `http://localhost:4000/api/google/callback` as an authorized redirect URI. Set `GOOGLE_TOKEN_ENCRYPTION_KEY` to a private random value of at least 32 characters; refresh tokens are encrypted in PostgreSQL. Without these credentials, the app runs but email delivery and Meet creation return a setup error.

The development workflow below runs the API and frontend locally while keeping PostgreSQL in Docker:

1. Install dependencies with `npm install` and `npm install --prefix backend`.
2. Start PostgreSQL with `docker compose up -d db`. It listens on port 5434 and keeps its data in the `cpspa_postgres_data` volume.
3. Apply database migrations with `npm run db:migrate`.
4. Create the initial superadmin account with `npm run seed:local`.
5. Start the Express API in one terminal with `npm run dev:server`.
6. Start React in another terminal with `npm run dev`, then open the URL Vite prints (usually http://localhost:5173).

The API is available at http://localhost:4000. Check its database connection at `/api/health`. The React dev server proxies `/api` requests to the API.

## Accounts

Students register with a unique student ID, email, year, section, and password, then verify their email before signing in. Faculty cannot self-register. A superadmin signs in through Faculty access and creates each professor account by entering their email address. The system emails a generated temporary password; the professor must replace it on first sign in. Passwords are hashed before storage, role checks protect account creation, and signed 12-hour tokens restore local sessions.

The local seed command creates this development account:

| Account | Email | Password |
| --- | --- | --- |
| Superadmin | `superadmin@cpspa.local` | `CPSPAAdmin!2026` |

To create three local faculty accounts after migrations, run `npm run seed:faculty` from `backend/` (or `docker compose exec backend node server/scripts/seedFaculty.js` with Docker):

| Faculty | Email | Password |
| --- | --- | --- |
| Alicia Santos | `alicia.santos@cpspa.local` | `Faculty!2026A` |
| Benjamin Reyes | `benjamin.reyes@cpspa.local` | `Faculty!2026B` |
| Camille Mendoza | `camille.mendoza@cpspa.local` | `Faculty!2026C` |

For local development, database defaults are defined in `docker/docker-compose.yml`. Set `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `JWT_SECRET`, and the email/Google settings from `.env.example` in the root `.env` file to override them. Never use the local defaults for a deployed system.

Student registration creates an unverified account and sends a 24-hour verification link. Faculty accounts are provisioned by a superadmin; the temporary password is emailed and must be changed on first sign in. Appointments are stored in PostgreSQL and each request is manually reviewed. Faculty can confirm, reject, or reschedule. Document submission requests can move through waiting for the student, in progress, awaiting documents, and ready for pickup. Messages and read state are persisted in PostgreSQL and refreshed while a conversation is open.

Use `npm run seed:local` and `npm run seed:faculty` after migrations for local development. In Docker, run the matching scripts with `docker compose exec backend node server/scripts/<script>.js` after the first startup. Do not deploy using the local seed credentials.

Create a production frontend build with `npm run build`.
