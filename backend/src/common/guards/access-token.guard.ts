import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../../auth/auth.service';
import { ACCESS_COOKIE } from '../../auth/auth.constants';
import { readCookie } from '../../auth/cookie.util';

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authorization = request.headers?.authorization;
    const bearer = typeof authorization === 'string' && authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : undefined;
    const token = bearer || readCookie(request, ACCESS_COOKIE);
    if (!token) {
      throw new UnauthorizedException('Authentication is required.');
    }
    request.user = await this.authService.authenticateAccessToken(token);
    return true;
  }
}
