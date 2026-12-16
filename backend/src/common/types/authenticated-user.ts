import { Role } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  username: string;
  name: string;
  role: Role;
  clientId: string | null;
  sessionId: string;
}
