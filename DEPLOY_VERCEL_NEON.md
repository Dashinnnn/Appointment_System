# Deploy CPSPA Connect on Vercel with Neon

The root Vercel project serves the Vite frontend and routes `/api/*` requests to the Express function in `api/index.js`. Add production environment variables in Vercel before deploying. The first deployment should happen only after the Neon migration step below.

## 1. Import the GitHub repository

In Vercel, choose **Add New > Project**, import `Dashinnnn/Appointment_System`, and keep the project root at `.` (repository root). Vercel reads `vercel.json` for the frontend build output and API routing. Use the default build command from that file (`npm run build`).

## 2. Add environment variables

Add these under the Vercel project's **Settings > Environment Variables** for Production (and Preview too if you want preview deployments connected to a separate test database):

- `DATABASE_URL`: pooled connection string from the separate `cpspa-connect` Neon project. Keep the Neon connection string private.
- `JWT_SECRET`: a long random value.
- `APP_URL`: the production Vercel origin, for example `https://your-project.vercel.app` (no trailing slash). Update it if you later attach a custom domain.
- `GOOGLE_TOKEN_ENCRYPTION_KEY`: a random value of at least 32 characters. Keep it stable after faculty connect calendars.
- `GOOGLE_REDIRECT_URI`: `https://your-project.vercel.app/api/google/callback`.
- Optional email settings: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM`.
- Optional calendar settings: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALENDAR_ID` (usually `primary`).

Do not set `VITE_API_URL`: frontend and API share the same Vercel origin. Do not add secrets with the `VITE_` prefix because Vite exposes those values to browser code.

## 3. Deploy and apply migrations once

Deploy the project. Then from the repository root on your computer, set `DATABASE_URL` in the current terminal to the Neon pooled connection string and run `npm run db:migrate`. This command is safe to rerun; it tracks applied migrations in `schema_migrations`. Avoid committing the connection string to `.env` or source control.

On PowerShell, use `$env:DATABASE_URL = 'paste-your-private-Neon-URL-here'` for the current terminal, run the migration command, then clear it with `$env:DATABASE_URL = $null`.

## 4. Verify

Open `https://your-project.vercel.app/api/health`. It should return `{"status":"ok","database":"connected"}`. Then open the site and confirm registration and sign-in work. Configure SMTP before relying on email verification, password reset, or faculty invitations.

## Google OAuth callback

If using Google Calendar, set the Google OAuth client's authorized redirect URI to the exact `GOOGLE_REDIRECT_URI`, and add the production site origin where requested. After changing Vercel environment variables, redeploy for the new values to take effect.

## Vercel runtime note

Vercel runs the Express API as a serverless function. The app's in-process appointment-expiry interval is not a reliable scheduled job in this runtime; appointment expiry should be invoked from a Vercel Cron or another scheduler before relying on automatic expiry in production. Interactive API routes and Neon queries run through the Express function.
