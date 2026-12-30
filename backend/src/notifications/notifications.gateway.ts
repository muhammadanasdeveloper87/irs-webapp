import { Inject, Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ACCESS_COOKIE, ACCESS_TOKEN_TTL_SECONDS } from '../auth/auth.constants';
import { readCookie } from '../auth/cookie.util';
import { AuthService } from '../auth/auth.service';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { isAllowedOrigin } from '../common/allowed-origins';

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
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  private server!: Server;

  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      // Preferred: a ticket (works when the socket goes straight to the API host).
      // Fallback: the HttpOnly cookie (same-origin / local development).
      const ticket: unknown = client.handshake.auth?.ticket;
      let user: AuthenticatedUser;
      if (typeof ticket === 'string' && ticket) {
        user = await this.auth.authenticateSocketTicket(ticket);
      } else {
        const token = readCookie({ headers: { cookie: client.handshake.headers.cookie } }, ACCESS_COOKIE);
        if (!token) throw new Error('No socket ticket or access cookie.');
        user = await this.auth.authenticateAccessToken(token);
      }
      client.data.user = user;
      await client.join(`user:${user.id}`);

      // Make the browser re-authenticate periodically, so that revoked sessions
      // and disabled accounts stop receiving events.
      client.data.authExpiryTimer = setTimeout(() => client.disconnect(true), ACCESS_TOKEN_TTL_SECONDS * 1000);
      client.data.authExpiryTimer.unref?.();
    } catch (error) {
      this.logger.warn(`Socket rejected: ${error instanceof Error ? error.message : String(error)}`);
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
