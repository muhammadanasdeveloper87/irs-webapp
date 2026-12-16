# IRS Authentication and Session API

## Roles

The API currently recognises `ADMIN`, `MANAGER`, `WORKER`, `CLIENT`, and `CUSTODIAN`.
Manager and Worker logins are supported for the future Team mobile app. The current Next.js web UI routes Admin, Client, and Custodian users to their existing web portals.

## Environment

Copy `.env.example` to `.env` in the `backend` directory and set:

- `DATABASE_URL`: Supabase transaction-pooler URL for application queries.
- `DIRECT_URL`: Supabase session/direct URL for Prisma migrations.
- `JWT_ACCESS_SECRET`: a random secret of at least 32 characters.
- `FRONTEND_ORIGINS`: comma-separated trusted web origins.
- `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_ADMIN_NAME`: used only by the one-time admin seed command.

Never commit `.env` or publish connection strings, passwords, or token secrets.

## Bootstrap first administrator

From `backend/`:

```bash
npm run db:seed-admin
```

Set the bootstrap variables in `.env` first. The seed creates or finds the administrator by username; it never prints the password. It does not create demo users or hard-coded credentials.

## Endpoints

All routes use `/api/v1`.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/auth/login` | Verify username/password and create a session |
| POST | `/auth/refresh` | Rotate the refresh token and issue a new access token |
| POST | `/auth/logout` | Revoke the current refresh-token session |
| POST | `/auth/logout-all` | Revoke all sessions for the current user |
| GET | `/auth/me` | Return the authenticated user |
| GET | `/auth/sessions` | List active sessions for the authenticated user |
| DELETE | `/auth/sessions/:sessionId` | Revoke one of the current user's sessions |
| GET | `/health` | API health check |

Browser clients receive HttpOnly, SameSite=Lax cookies (`irs_access` and `irs_refresh`). Tokens are not placed in localStorage or sessionStorage. Native clients send `X-IRS-Client: mobile`; login/refresh then return Bearer access and refresh tokens in the response body. Mobile clients must keep refresh tokens in platform secure storage and send access tokens in the Authorization header.

## Security notes

- Passwords are stored using Node.js scrypt with a unique random salt.
- Refresh tokens are random, stored only as SHA-256 hashes, and rotated on refresh.
- Access tokens expire after 15 minutes; refresh sessions expire after 30 days of inactivity/renewal.
- Session revocation is checked on each authenticated request.
- Login is rate-limited in process memory. Replace the in-memory limiter with a shared Redis store before running multiple API instances.
- CORS must list exact trusted frontend origins. Do not use wildcard origins with credentialed cookies.
- Use HTTPS in production. Review cookie SameSite/domain settings and CSRF protections when choosing separate frontend/API domains.
- Public user registration is intentionally not provided. User provisioning belongs to a later Admin user-management API.
- The current Prisma tables have RLS enabled and direct Supabase `anon`/`authenticated` table grants revoked. NestJS connects server-side using its database credentials. Never put Supabase service-role or database credentials in frontend code.

## Local development

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run db:seed-admin
npm run dev
```

Swagger is available at `/docs`. Health check: `GET /api/v1/health`.
