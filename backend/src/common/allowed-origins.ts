// FRONTEND_ORIGINS is shared by HTTP CORS and Socket.IO. A trailing slash in the
// env value (https://app.vercel.app/) must not block every browser.
const clean = (value: string): string => value.trim().replace(/\/+$/, '');

export function getAllowedOrigins(): string[] {
  return (process.env.FRONTEND_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map(clean)
    .filter(Boolean);
}

export function isAllowedOrigin(origin: string | undefined): boolean {
  return !origin || getAllowedOrigins().includes(clean(origin));
}
