import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthService } from './auth.service';
import { extractToken, type AuthenticatedRequest } from './auth.constants';

@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(request);

    if (token) {
      try {
        request.userId = await this.authService.verifyToken(token);
      } catch {
        // Invalid or revoked token on a public route: treat as logged out.
      }
    }

    return true;
  }
}
