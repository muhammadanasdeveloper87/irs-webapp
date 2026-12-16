# IRS NestJS backend

The backend is a separate NestJS API used by the existing Next.js web app and the future Team mobile app.

## Requirements

- Node.js 22+
- Supabase PostgreSQL

## Setup

```bash
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev
npm run db:seed-admin
npm run dev
```

Set the Supabase URLs, `JWT_ACCESS_SECRET`, frontend origins, and bootstrap admin values in `.env` before running. Never commit `.env`.

- API prefix: `/api/v1`
- Health: `GET http://localhost:4000/api/v1/health`
- Swagger: `http://localhost:4000/docs`
- Authentication/session API: see [AUTHENTICATION.md](./AUTHENTICATION.md)

`db:seed-admin` creates the first Admin from environment variables. It does not create demo accounts or store plaintext passwords.

## Important

The in-memory login rate limiter is suitable only for initial single-instance development. Replace it with a Redis-backed shared limiter before multi-instance production deployment. Configure HTTPS, trusted CORS origins, and cookie/CSRF settings for the actual deployment domains.
