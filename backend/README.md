# IRS backend foundation

Initial NestJS scaffold, separate from the existing Next.js frontend.

Use Node.js 22 or later. Run `npm install`, `npm run build`, then `npm start` from this directory. Health: `GET /api/v1/health` on port 4000. Development Swagger: `/docs`.

This is an untested initial scaffold, not production-ready. Database schema, authentication, role enforcement, tenant isolation, tests, dependency lockfile and deployment remain pending. Do not connect real client data yet.
