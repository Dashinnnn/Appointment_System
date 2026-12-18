# Deploy CPSPA Connect with Render and Neon

This repository is configured for a Render Node API, a Render static frontend, and a Neon PostgreSQL database. Do not commit production secrets.

## 1. Push the project to GitHub

Commit and push the project branch, including `render.yaml`, to a GitHub repository connected to Render. Keep `.env` untracked.

## 2. Create the Neon database

Create a Neon project and database. Copy its pooled connection string (usually labelled Pooled connection) and keep it private. It should be a PostgreSQL URL and include `sslmode=require`; Neon provides this in its connection details. Do not add SQL tables manually: Render runs the checked-in migrations before starting the API.

## 3. Create the Render services

In Render, choose **New > Blueprint**, connect the GitHub repository, and deploy the Blueprint from `render.yaml`. It creates `cpspa-connect-api` and `cpspa-connect-web`. For the API Blueprint prompts, set:

- `DATABASE_URL`: Neon pooled connection string.
- `APP_URL`: frontend URL after Render creates it, such as `https://cpspa-connect-web.onrender.com` (no trailing slash).
- `CORS_ORIGINS`: the same frontend URL (no trailing slash). Multiple origins can be comma-separated.
- `GOOGLE_REDIRECT_URI`: `https://cpspa-connect-api.onrender.com/api/google/callback`, replacing the hostname with the actual API URL.

Render generates `JWT_SECRET` and `GOOGLE_TOKEN_ENCRYPTION_KEY`. Keep those values private. `GOOGLE_TOKEN_ENCRYPTION_KEY` must remain stable after users connect calendars; changing it makes stored tokens unreadable.

For the static site, set `VITE_API_URL` to the API origin, such as `https://cpspa-connect-api.onrender.com` (no `/api` suffix and no trailing slash). If the initial Blueprint prompts before service URLs exist, use the temporary Render URLs shown in each service, then update all three URL values above and redeploy both services.

## 4. Check the deployment

Open `https://<api-host>/api/health`. A working deployment responds with `{"status":"ok","database":"connected"}`. Then open the frontend URL, register a test student, and confirm that sign-in and authenticated API requests work. The first API deploy applies migrations through Render's pre-deploy command.

## 5. Optional integrations

Without SMTP settings, email verification, password reset, and faculty invitations cannot deliver email. Add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM` to the API service using your email provider's credentials.

Google Calendar/Meet needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the API. In the Google OAuth client, add the API callback URL from `GOOGLE_REDIRECT_URI` as an authorized redirect URI. Add the frontend URL as an authorized JavaScript origin if the OAuth configuration requires it.

## Notes

- Do not run the local seed scripts against production. Create a production administrator through a deliberate, secure process; the local seed credentials are for development only.
- Render free web services may sleep when idle, so the first request can take a while. Choose service plans appropriate for the system's availability needs.
- Keep the Neon connection string and all Render secret values out of Git and chat.
