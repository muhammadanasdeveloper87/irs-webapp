import {
  Body,
  Inject,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AccessTokenGuard } from '../common/guards/access-token.guard';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { ACCESS_COOKIE, ACCESS_TOKEN_TTL_SECONDS, REFRESH_COOKIE } from './auth.constants';
import { appendAuthCookies, clearAuthCookies, readCookie } from './cookie.util';
import { AuthService } from './auth.service';
import { LoginRateLimitGuard } from './login-rate-limit.guard';

@ApiTags('Authentication & Sessions')
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  private metadata(request: any) {
    return {
      ipAddress: request.ip || request.socket?.remoteAddress,
      userAgent: request.headers?.['user-agent'],
    };
  }

  private isMobile(clientHeader?: string): boolean {
    return clientHeader?.toLowerCase() === 'mobile';
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(LoginRateLimitGuard)
  @ApiOperation({ summary: 'Sign in and create a refresh-token session' })
  async login(
    @Body() body: { username?: unknown; password?: unknown },
    @Req() request: any,
    @Res({ passthrough: true }) response: any,
    @Headers('x-irs-client') clientHeader?: string,
  ) {
    const result = await this.authService.login(body?.username, body?.password, this.metadata(request));
    if (this.isMobile(clientHeader)) {
      return {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        tokenType: 'Bearer',
        expiresIn: result.expiresIn,
        refreshExpiresAt: result.refreshExpiresAt,
      };
    }
    appendAuthCookies(response, result.accessToken, result.refreshToken, ACCESS_TOKEN_TTL_SECONDS);
    return { user: result.user, expiresIn: result.expiresIn };
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate the refresh token and issue a new access token' })
  async refresh(
    @Body() body: { refreshToken?: unknown },
    @Req() request: any,
    @Res({ passthrough: true }) response: any,
    @Headers('x-irs-client') clientHeader?: string,
  ) {
    const suppliedToken = body?.refreshToken || readCookie(request, REFRESH_COOKIE);
    const result = await this.authService.refresh(suppliedToken, this.metadata(request));
    if (this.isMobile(clientHeader)) {
      return {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        tokenType: 'Bearer',
        expiresIn: result.expiresIn,
        refreshExpiresAt: result.refreshExpiresAt,
      };
    }
    appendAuthCookies(response, result.accessToken, result.refreshToken, ACCESS_TOKEN_TTL_SECONDS);
    return { user: result.user, expiresIn: result.expiresIn };
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke the current refresh-token session' })
  async logout(
    @Body() body: { refreshToken?: unknown },
    @Req() request: any,
    @Res({ passthrough: true }) response: any,
  ) {
    const refreshToken = body?.refreshToken || readCookie(request, REFRESH_COOKIE);
    const authorization = request.headers?.authorization;
    const bearer = typeof authorization === 'string' && authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : undefined;
    const accessToken = bearer || readCookie(request, ACCESS_COOKIE);

    // Prefer the refresh token. If a browser did not send the refresh cookie
    // (for example due to a host/path mismatch), revoke via the still-valid
    // access token's session id as a fallback.
    let sessionId: string | undefined;
    if (accessToken) {
      try {
        const currentUser = await this.authService.authenticateAccessToken(accessToken);
        sessionId = currentUser.sessionId;
      } catch {
        // An expired access token is expected sometimes; refresh token remains
        // the primary logout credential in that case.
      }
    }

    try {
      return await this.authService.logout({ refreshToken, sessionId });
    } finally {
      clearAuthCookies(response);
    }
  }

  @Post('logout-all')
  @HttpCode(200)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke all active sessions for the signed-in user' })
  logoutAll(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.logoutAll(user.id);
  }

  @Get('me')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return the signed-in user profile' })
  me(@CurrentUser() user: AuthenticatedUser) {
    return {
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        clientId: user.clientId,
      },
    };
  }

  @Get('sessions')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List active sessions for the signed-in user' })
  async sessions(@CurrentUser() user: AuthenticatedUser) {
    return { sessions: await this.authService.listSessions(user.id, user.sessionId) };
  }

  @Delete('sessions/:sessionId')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke one of the signed-in user sessions' })
  revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId') sessionId: string,
  ) {
    return this.authService.revokeSession(user.id, sessionId);
  }
}
