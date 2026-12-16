import type { AppRole } from '@/services/auth.service';

export type UserRole = AppRole;

export interface AuthUser {
  id?: string;
  username: string;
  name: string;
  role: UserRole;
  clientId?: string | null;
}

// Only non-sensitive profile metadata is stored in sessionStorage.
// Access and refresh tokens remain HttpOnly cookies.
export const AUTH_SESSION_KEY = 'IRS_SESSION';
export const AUTH_LOGOUT_MARKER = 'IRS_LOGOUT_IN_PROGRESS';

export function isExplicitLogoutPending(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(AUTH_LOGOUT_MARKER) === '1';
  } catch {
    return false;
  }
}

export function parseSessionUser(session: string | null): AuthUser | null {
  if (!session) return null;
  try {
    const parsed: unknown = JSON.parse(session);
    if (!parsed || typeof parsed !== 'object' || !('user' in parsed)) return null;
    const user = (parsed as { user?: unknown }).user;
    if (!user || typeof user !== 'object') return null;
    const candidate = user as Record<string, unknown>;
    const validRoles: UserRole[] = ['Admin', 'Manager', 'Worker', 'client', 'custodian'];
    if (
      typeof candidate.username !== 'string' ||
      typeof candidate.name !== 'string' ||
      typeof candidate.role !== 'string' ||
      !validRoles.includes(candidate.role as UserRole)
    ) return null;
    return {
      id: typeof candidate.id === 'string' ? candidate.id : undefined,
      username: candidate.username,
      name: candidate.name,
      role: candidate.role as UserRole,
      clientId: typeof candidate.clientId === 'string' ? candidate.clientId : null,
    };
  } catch {
    return null;
  }
}

export function getRoleHomePath(role: UserRole): string {
  if (role === 'Admin') return '/dashboard';
  if (role === 'client') return '/client/clients';
  if (role === 'custodian') return '/custodian/report-leak';
  return '/login?teamAppRequired=1';
}
