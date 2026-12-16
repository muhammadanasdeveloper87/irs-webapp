import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';

interface WindowState {
  count: number;
  resetAt: number;
}

/**
 * Small single-instance development guard. For multi-instance production,
 * replace this in-memory store with a Redis-backed limiter.
 */
@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  private readonly windows = new Map<string, WindowState>();
  private readonly maxRequests = 10;
  private readonly windowMs = 15 * 60 * 1000;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      ip?: string;
      socket?: { remoteAddress?: string };
    }>();
    const ip = request.ip || request.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    if (this.windows.size > 5000) {
      for (const [key, value] of this.windows) {
        if (value.resetAt <= now) this.windows.delete(key);
      }
    }
    const state = this.windows.get(ip);
    if (!state || state.resetAt <= now) {
      this.windows.set(ip, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    state.count += 1;
    if (state.count > this.maxRequests) {
      throw new HttpException(
        'Too many login attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}
