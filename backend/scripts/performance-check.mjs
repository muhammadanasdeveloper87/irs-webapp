import { performance } from 'node:perf_hooks';

const apiBase = (process.env.IRS_PERF_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
const username = process.env.IRS_PERF_USERNAME;
const password = process.env.IRS_PERF_PASSWORD;
const requestedIterations = Number(process.env.IRS_PERF_ITERATIONS || 5);
const iterations = Number.isInteger(requestedIterations) && requestedIterations >= 3
  ? Math.min(15, requestedIterations)
  : 5;

if (!username || !password) {
  console.error('Set IRS_PERF_USERNAME and IRS_PERF_PASSWORD before running this benchmark.');
  process.exit(1);
}

function percentile(values, fraction) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1))];
}

async function timedRequest(path, cookie) {
  const started = performance.now();
  const response = await fetch(`${apiBase}${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
    signal: AbortSignal.timeout(30_000),
  });
  const body = await response.text();
  const durationMs = performance.now() - started;
  return { status: response.status, durationMs, bodyBytes: Buffer.byteLength(body) };
}

async function main() {
  console.log(`IRS API performance check · ${apiBase}`);
  console.log(`Iterations per endpoint: ${iterations} (one warm-up is discarded)`);

  const login = await fetch(`${apiBase}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!login.ok) {
    console.error(`Login failed (${login.status}). Check the test account and API URL.`);
    process.exit(1);
  }

  const setCookies = typeof login.headers.getSetCookie === 'function'
    ? login.headers.getSetCookie()
    : [login.headers.get('set-cookie') || ''];
  const accessCookie = setCookies
    .map((value) => value.split(';', 1)[0])
    .find((value) => value.startsWith('irs_access='));
  if (!accessCookie) {
    console.error('Login succeeded but the irs_access cookie was not returned.');
    process.exit(1);
  }

  const endpoints = [
    { label: 'DB readiness', path: '/health/ready', public: true },
    { label: 'Auth /me', path: '/auth/me' },
    { label: 'Dashboard summary', path: '/dashboard/summary' },
    { label: 'Jobs list (25)', path: '/jobs?page=1&limit=25' },
    { label: 'Clients list (25)', path: '/clients?status=active&page=1&limit=25' },
    { label: 'Buildings list (25)', path: '/buildings?status=active&page=1&limit=25' },
    { label: 'Team list', path: '/team?status=active' },
    { label: 'Notifications', path: '/notifications?limit=10' },
  ];

  for (const endpoint of endpoints) {
    const cookie = endpoint.public ? '' : accessCookie;
    try {
      await timedRequest(endpoint.path, cookie); // warm-up
      const samples = [];
      let status = 0;
      let bodyBytes = 0;
      for (let i = 0; i < iterations; i += 1) {
        const result = await timedRequest(endpoint.path, cookie);
        samples.push(result.durationMs);
        status = result.status;
        bodyBytes = result.bodyBytes;
      }
      const p50 = percentile(samples, 0.50);
      const p95 = percentile(samples, 0.95);
      const max = Math.max(...samples);
      const marker = status >= 200 && status < 300 ? (p95 > 1000 ? 'SLOW' : 'OK') : 'HTTP ERROR';
      console.log(`${marker.padEnd(10)} ${endpoint.label.padEnd(22)} status=${status} p50=${p50.toFixed(0)}ms p95=${p95.toFixed(0)}ms max=${max.toFixed(0)}ms bytes=${bodyBytes}`);
    } catch (error) {
      console.log(`FAILED     ${endpoint.label.padEnd(22)} ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log('\nSlow HTTP requests and Prisma queries are also logged by the backend when they cross their configured thresholds.');
  console.log('Use a non-production test account. Credentials are not printed or written to disk.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
