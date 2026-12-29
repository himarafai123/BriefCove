# Deployment and integrations

Local development needs only Node 24 and npm. Follow the root README first. The production entry point serves both the compiled React assets and the Express API on one origin. Deploy them together. A static host alone can serve only the optional sandbox.

## PostgreSQL

Use a dedicated database for BriefCove. PostgreSQL 17 is the integration test target. Use a database-specific role that owns the application tables and does not have cluster administration privileges. Migrations enable row-level security without public policies. A connection that does not own those tables will need a separately reviewed privilege design.

For local configuration copy `.env.example` to `.env` and uncomment the settings you need. In a deployment, inject values with your platform's secret manager. Do not commit a populated environment file.

| Variable                   | Use                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `APP_ORIGIN`               | Exact public origin, including scheme and any non-default port, with no trailing slash. Production requires HTTPS.                               |
| `PORT`                     | Internal HTTP port. Set 5173 unless your host supplies a different port.                                                                         |
| `BIND_HOST`                | Defaults to loopback. Containers use `0.0.0.0` inside their network.                                                                             |
| `DATABASE_URL`             | PostgreSQL runtime connection. A remote production URL must include `sslmode=verify-full`. Supply a trusted CA as required by the database host. |
| `DIRECT_URL`               | Optional direct migration URL for Prisma CLI when runtime connections use a pooler. Use verified TLS for remote migrations too.                  |
| `SMTP_URL`                 | SMTP over TLS, for example `smtps://USER:URL_ENCODED_PASSWORD@HOST:465`. Encode credentials and omit query parameters.                           |
| `MAIL_FROM`                | Verified sender email, without a display name.                                                                                                   |
| `SUPABASE_URL`             | Optional Supabase project HTTPS origin.                                                                                                          |
| `SUPABASE_PUBLISHABLE_KEY` | Optional publishable client key for Google sign-in. Never use a secret or service-role key.                                                      |
| `TRUST_LOOPBACK_PROXY`     | Set to `true` only for a trusted loopback reverse proxy that overwrites forwarding headers.                                                      |

To move from PGlite to a PostgreSQL server, apply the schema to a separate empty database. Switching connection settings does not migrate existing local records.

```sh
npm ci
npm run db:deploy
npm run build
npm start
```

Use a release job with the build dependencies installed for migrations. Back up existing production data and review SQL changes before deploying. The runtime image does not include the Prisma CLI.

## SMTP and Google

Production startup requires the mail settings. Development activates confirmation and recovery when both mail settings are present. To verify the setup, use a controlled test mailbox to create an account, receive a confirmation code, reset the password and confirm that the old session is invalid. Confirmation codes are valid for 15 minutes. Administrators distribute invitation URLs separately.

Google is optional. Configure the Google provider in a Supabase Auth project, register the provider callback it supplies in Google Cloud and add the exact app origin with a trailing slash to the project's allowed redirects. Set both Supabase variables, then restart the app. A first Google sign-in creates a new administrator workspace in USD. Use email and password to accept a studio invitation. The application does not automatically associate a Google identity with an existing local account. Protect the provider configuration and restrict allowed redirects.

Google sign-in and PostgreSQL hosting are independent. Supabase can host the PostgreSQL database, but no Supabase account is needed for local development. Review images are stored in the database.

## Container

The Dockerfile uses a build stage and a non-root runtime. Set production variables in a protected file outside this repository. Use a PostgreSQL hostname reachable from the container. Loopback inside the container refers to the container itself.

```sh
docker build -t briefcove:local .
docker run --rm --env-file /secure/path/briefcove.env -p 127.0.0.1:5173:5173 briefcove:local
```

Run a TLS reverse proxy in front of the app. Preserve the public Host header, including non-default ports. Forward the WebSocket upgrade on `/socket.io/`. Use an edge rate limit, enforce request size limits and ensure the proxy does not cache `/api` responses. Validate the configured client IP chain before exposing the service. Never enable unconditional trust of proxy headers.

## Release checks

1. Run `npm run verify`, `npm run test:e2e` and `npm audit`. Review dependency and license changes.
2. Apply migrations in staging. Confirm that table ownership and row-level security prevent access through anonymous provider APIs.
3. Create a workspace and test the invited client in a separate browser. Check change requests, image access, password reset, sign-out, revocation and the browser print dialog.
4. Confirm correct HTTPS cookies, origin enforcement, inactive-session expiry and WebSocket refresh through the actual proxy.
5. Configure monitoring, recovery and backups. Test restoring a backup before accepting customer data. Perform an independent security review.

The repository includes a GitHub Actions quality workflow. It builds and tests the application and checks the Docker build. It has no deployment credentials and does not deploy to a live environment.
