import {
  Inject,
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import { User } from '@prisma/client';
import { PrismaService } from '../prisma.service';

import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_DAYS,
} from './auth.constants';

import {
  createRefreshToken,
  hashRefreshToken,
  signAccessToken,
  socketTicketKey,
  verifyAccessToken,
  verifyPassword,
} from './auth.crypto';

import { AuthenticatedUser } from '../common/types/authenticated-user';

const GENERIC_LOGIN_ERROR = 'Invalid username or password.';

const SAFE_USER_SELECT = {
  id: true,
  username: true,
  name: true,
  role: true,
  clientId: true,
  disabledAt: true,
} as const;

type SafeUser = Pick<
  User,
  'id' | 'username' | 'name' | 'role' | 'clientId' | 'disabledAt'
>;

@Injectable()
export class AuthService {
  private readonly accessSecret: string;

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {
    this.accessSecret = process.env.JWT_ACCESS_SECRET || '';

    if (this.accessSecret.length < 32) {
      throw new Error(
        'JWT_ACCESS_SECRET must be configured with at least 32 characters.',
      );
    }
  }

  private toPublicUser(user: SafeUser) {
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      clientId: user.clientId,
    };
  }

  private createAccessToken(
    user: SafeUser,
    sessionId: string,
  ): string {
    return signAccessToken(
      {
        sub: user.id,
        sid: sessionId,
        role: user.role,
        clientId: user.clientId,
      },
      this.accessSecret,
      ACCESS_TOKEN_TTL_SECONDS,
    );
  }

  // LOGIN
  async login(
    usernameInput: unknown,
    passwordInput: unknown,
    metadata: {
      ipAddress?: string;
      userAgent?: string;
    },
  ) {
    if (
      typeof usernameInput !== 'string' ||
      typeof passwordInput !== 'string'
    ) {
      throw new BadRequestException(
        'Username and password are required.',
      );
    }

    const username = usernameInput.trim();
    const password = passwordInput;

    if (
      !username ||
      username.length > 120 ||
      !password ||
      password.length > 256
    ) {
      throw new BadRequestException(
        'Enter a valid username and password.',
      );
    }

    const user = await this.prisma.user.findFirst({
      where: {
        username: {
          equals: username,
          mode: 'insensitive',
        },
      },
      select: {
        ...SAFE_USER_SELECT,
        passwordHash: true,
      },
    });

    if (
      !user ||
      user.disabledAt ||
      !(await verifyPassword(password, user.passwordHash))
    ) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const refreshToken = createRefreshToken();

    const refreshTokenHash = hashRefreshToken(refreshToken);

    const expiresAt = new Date(
      Date.now() +
        REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt,
        ipAddress: metadata.ipAddress?.slice(0, 100),
        userAgent: metadata.userAgent?.slice(0, 500),
        lastUsedAt: new Date(),
      },
    });

    const safeUser = this.toPublicUser(user);

    return {
      user: safeUser,
      accessToken: this.createAccessToken(user, session.id),
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshExpiresAt: expiresAt.toISOString(),
    };
  }

  // SHORT-LIVED SOCKET TICKET
  // Lets the browser open Socket.IO directly against the API host, where the
  // auth cookie (set through the frontend's HTTPS rewrite) is not sent.
  createSocketTicket(user: AuthenticatedUser): string {
    return signAccessToken(
      { sub: user.id, sid: user.sessionId, role: user.role, clientId: user.clientId },
      socketTicketKey(this.accessSecret),
      60,
    );
  }

  authenticateSocketTicket(ticket: string): Promise<AuthenticatedUser> {
    return this.authenticateToken(ticket, socketTicketKey(this.accessSecret));
  }

  // ACCESS TOKEN VALIDATION
  authenticateAccessToken(token: string): Promise<AuthenticatedUser> {
    return this.authenticateToken(token, this.accessSecret);
  }

  private async authenticateToken(
    token: string,
    secret: string,
  ): Promise<AuthenticatedUser> {
    const payload = verifyAccessToken(token, secret);

    if (!payload) {
      throw new UnauthorizedException(
        'Your session is invalid or has expired.',
      );
    }

    const session = await this.prisma.session.findUnique({
      where: {
        id: payload.sid,
      },
      include: {
        user: {
          select: SAFE_USER_SELECT,
        },
      },
    });

    const now = new Date();

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      session.user.disabledAt ||
      session.user.id !== payload.sub ||
      session.user.role !== payload.role ||
      session.user.clientId !== payload.clientId
    ) {
      throw new UnauthorizedException(
        'Your session is no longer active. Please sign in again.',
      );
    }

    return {
      id: session.user.id,
      username: session.user.username,
      name: session.user.name,
      role: session.user.role,
      clientId: session.user.clientId,
      sessionId: session.id,
    };
  }

  // REFRESH TOKEN ROTATION
  async refresh(
    refreshToken: unknown,
    metadata: {
      ipAddress?: string;
      userAgent?: string;
    },
  ) {
    if (
      typeof refreshToken !== 'string' ||
      refreshToken.length < 32 ||
      refreshToken.length > 256
    ) {
      throw new UnauthorizedException(
        'Refresh token is missing or invalid.',
      );
    }

    const oldHash = hashRefreshToken(refreshToken);

    const session = await this.prisma.session.findUnique({
      where: {
        tokenHash: oldHash,
      },
      include: {
        user: {
          select: SAFE_USER_SELECT,
        },
      },
    });

    const now = new Date();

    if (!session) {
      const reusedSession =
        await this.prisma.session.findFirst({
          where: {
            previousTokenHash: oldHash,
            revokedAt: null,
          },
        });

      if (reusedSession) {
        await this.prisma.session.update({
          where: {
            id: reusedSession.id,
          },
          data: {
            revokedAt: now,
          },
        });
      }

      throw new UnauthorizedException(
        'Your session has expired. Please sign in again.',
      );
    }

    if (
      session.revokedAt ||
      session.expiresAt <= now ||
      session.user.disabledAt
    ) {
      throw new UnauthorizedException(
        'Your session has expired. Please sign in again.',
      );
    }

    const nextRefreshToken = createRefreshToken();
    const nextHash = hashRefreshToken(nextRefreshToken);

    const nextExpiry = new Date(
      Date.now() +
        REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    const rotated = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        tokenHash: oldHash,
        revokedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      data: {
        previousTokenHash: oldHash,
        tokenHash: nextHash,
        expiresAt: nextExpiry,
        lastUsedAt: now,
        ipAddress:
          metadata.ipAddress?.slice(0, 100) ??
          session.ipAddress,
        userAgent:
          metadata.userAgent?.slice(0, 500) ??
          session.userAgent,
      },
    });

    if (rotated.count !== 1) {
      await this.prisma.session.updateMany({
        where: {
          id: session.id,
          previousTokenHash: oldHash,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      throw new UnauthorizedException(
        'Refresh token has already been used. Please sign in again.',
      );
    }

    return {
      user: this.toPublicUser(session.user),
      accessToken: this.createAccessToken(
        session.user,
        session.id,
      ),
      refreshToken: nextRefreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshExpiresAt: nextExpiry.toISOString(),
    };
  }

  // LOGOUT CURRENT SESSION
  async logout(options: {
    refreshToken?: unknown;
    sessionId?: string;
  }) {
    const now = new Date();

    if (options.sessionId) {
      await this.prisma.session.updateMany({
        where: {
          id: options.sessionId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      return {
        success: true,
      };
    }

    if (
      typeof options.refreshToken === 'string' &&
      options.refreshToken.length >= 32
    ) {
      await this.prisma.session.updateMany({
        where: {
          tokenHash: hashRefreshToken(
            options.refreshToken,
          ),
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
    }

    return {
      success: true,
    };
  }

  // LOGOUT ALL SESSIONS
  async logoutAll(userId: string) {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      success: true,
      revokedSessions: result.count,
    };
  }

  // LIST ACTIVE SESSIONS
  async listSessions(
    userId: string,
    currentSessionId: string,
  ) {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  // REVOKE SPECIFIC SESSION
  async revokeSession(
    userId: string,
    sessionId: string,
  ) {
    const result = await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (!result.count) {
      throw new ForbiddenException(
        'Session not found or already revoked.',
      );
    }

    return {
      success: true,
    };
  }
}