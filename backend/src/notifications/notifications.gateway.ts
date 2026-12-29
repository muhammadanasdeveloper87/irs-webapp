import { Inject } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ACCESS_COOKIE } from '../auth/auth.constants';
import { readCookie } from '../auth/cookie.util';
import { AuthService } from '../auth/auth.service';
import { AuthenticatedUser } from '../common/types/authenticated-user';

function isAllowedOrigin(origin: string | undefined): boolean {
  const allowedOrigins = (process.env.FRONTEND_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return !origin || allowedOrigins.includes(origin);
}

// The access cookie is scoped to /api/v1. Keeping the Socket.IO transport under
// that path lets the browser send the existing HttpOnly cookie without exposing
// the JWT to JavaScript or localStorage.
@WebSocketGateway({
  namespace: '/notifications',
  path: '/api/v1/socket.io',
  cors: {
    origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
      const allowed = isAllowedOrigin(origin);
      callback(allowed ? null : new Error('Origin is not allowed by IRS API CORS policy.'), allowed);
    },
    credentials: true,
  },
  allowRequest: (request, callback) => {
    const allowed = isAllowedOrigin(request.headers.origin);
    callback(allowed ? null : 'Origin is not allowed by IRS API CORS policy.', allowed);
  },
  transports: ['websocket', 'polling'],
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = readCookie({ headers: { cookie: client.handshake.headers.cookie } }, ACCESS_COOKIE);
      if (!token) throw new Error('Missing access cookie.');
      const user: AuthenticatedUser = await this.auth.authenticateAccessToken(token);
      client.data.user = user;
      await client.join(`user:${user.id}`);

      // The access cookie is short-lived. Disconnect at its signed JWT expiry;
      // the browser will refresh via /auth/me before reconnecting.
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as { exp?: number };
      const expiresAt = typeof payload.exp === 'number' ? payload.exp * 1000 : Date.now();
      client.data.authExpiryTimer = setTimeout(() => client.disconnect(true), Math.max(1, expiresAt - Date.now()));
      client.data.authExpiryTimer.unref?.();
    } catch {
      // Do not disclose whether a user, token or session exists.
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const timer = client.data.authExpiryTimer as NodeJS.Timeout | undefined;
    if (timer) clearTimeout(timer);
    // Socket.IO automatically removes the socket from its joined user room.
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit(event, payload);
  }
}
