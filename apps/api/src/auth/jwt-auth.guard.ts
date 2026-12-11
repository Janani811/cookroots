import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { extractToken, type AuthenticatedRequest } from './auth.constants';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Missing authentication credentials');
    }

    try {
      // Also checks the session hasn't been logged out / revoked.
      const session = await this.authService.verifySession(token);
      request.userId = session.userId;
      request.emailVerified = session.emailVerified;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
