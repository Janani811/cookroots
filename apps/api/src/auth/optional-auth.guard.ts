import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthService } from './auth.service';
import { extractToken, type AuthenticatedRequest } from './auth.constants';

@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(request);

    if (token) {
      try {
        request.userId = this.authService.verifyToken(token);
      } catch {
        // Ignore invalid optional auth
      }
    }

    return true;
  }
}
