const COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

export function readCookie(request: any, name: string): string | undefined {
  const cookieHeader = request?.headers?.cookie;
  if (typeof cookieHeader !== 'string') return undefined;
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    if (key !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function cookieBase(name: string, value: string, secure: boolean, path: string): string {
  const sameSite = secure ? 'None' : 'Lax';
  return `${name}=${encodeURIComponent(value)}; Path=${path}; HttpOnly; SameSite=${sameSite}${secure ? '; Secure' : ''}`;
}

export function appendAuthCookies(response: any, accessToken: string, refreshToken: string, accessTtl: number): void {
  const secure = process.env.NODE_ENV === 'production';
  const cookies = [
    `${cookieBase('irs_access', accessToken, secure, '/api/v1')}; Max-Age=${accessTtl}`,
    `${cookieBase('irs_refresh', refreshToken, secure, '/api/v1/auth')}; Max-Age=${COOKIE_MAX_AGE}`,
  ];
  response.append('Set-Cookie', cookies);
}

export function clearAuthCookies(response: any): void {
  const secure = process.env.NODE_ENV === 'production';
  const cookies = [
    `${cookieBase('irs_access', '', secure, '/api/v1')}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    `${cookieBase('irs_refresh', '', secure, '/api/v1/auth')}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
  ];
  response.append('Set-Cookie', cookies);
}
