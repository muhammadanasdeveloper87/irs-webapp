export type UserRole = "Admin" | "client" | "custodian";

export interface AuthUser {
  username: string;
  name: string;
  role: UserRole;
}

export const AUTH_SESSION_KEY = "IRS_SESSION";

export function parseSessionUser(session: string | null): AuthUser | null {
  if (!session) return null;

  try {
    const parsed: unknown = JSON.parse(session);
    if (!parsed || typeof parsed !== "object" || !("user" in parsed)) return null;

    const user = parsed.user;
    if (!user || typeof user !== "object") return null;

    const { username, name, role } = user as Record<string, unknown>;
    if (
      typeof username !== "string" ||
      typeof name !== "string" ||
      (role !== "Admin" && role !== "client" && role !== "custodian")
    ) {
      return null;
    }

    return { username, name, role };
  } catch {
    return null;
  }
}

export function getRoleHomePath(role: UserRole): string {
  if (role === "Admin") return "/dashboard";
  if (role === "client") return "/client/clients";
  return "/custodian/history";
}
