# Backend performance check

The API now logs individual Prisma queries taking longer than `SLOW_QUERY_LOG_MS` (default 500 ms) and HTTP requests taking longer than `SLOW_HTTP_LOG_MS` (default 750 ms). Query parameters are deliberately not logged because they may contain personal or credential data.

A lightweight readiness route reports database round-trip latency at `GET /api/v1/health/ready`.

## Run a local endpoint benchmark (PowerShell)

From the `backend` folder, use a non-production Admin test account:

```powershell
$env:IRS_PERF_USERNAME = "your-admin-username"
$env:IRS_PERF_PASSWORD = "your-test-password"
$env:IRS_PERF_ITERATIONS = "5"
npm run perf:check
```

Optional API override:

```powershell
$env:IRS_PERF_API_URL = "http://localhost:4000/api/v1"
```

The script creates a normal login session, warms each endpoint once, then reports p50, p95 and max response times for readiness, auth, jobs, buildings, team and notifications. It does not modify clients, buildings, jobs or other business records.

## Interpretation

- High `/health/ready` latency points to database connectivity, network distance, or database load.
- Fast readiness but slow `/jobs` means inspect `[IRS slow DB query]` and `[IRS slow API]` entries for the Jobs endpoints.
- Slow `/auth/me` suggests session lookup latency.
- Slow `/buildings` may indicate large linked datasets; the list endpoint now returns only the first building image and reduced roof-section fields.
- The Jobs list now avoids loading full diary, note, photo and attachment history for every row; detail endpoints continue to load full history.

Run the check against the same local `.env`, database and AWS configuration as the application. Do not paste credentials into tickets or chat.
