import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './auth.constants';

/**
 * Blocks posting content (recipes, comments, tried-it photos, uploads) until
 * the user has verified their email. Use after JwtAuthGuard:
 * `@UseGuards(JwtAuthGuard, VerifiedEmailGuard)`.
 *
 * The 403 body carries `code: "EMAIL_NOT_VERIFIED"` so clients can show a
 * "verify your email" prompt instead of a generic error.
 */
@Injectable()
export class VerifiedEmailGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { userId, emailVerified } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    // JwtAuthGuard normally already looked this up; only query if it didn't.
    const verified =
      emailVerified ??
      (!!userId && (await this.authService.isEmailVerified(userId)));
    if (userId && verified) return true;
    throw new ForbiddenException({
      statusCode: 403,
      code: 'EMAIL_NOT_VERIFIED',
      message:
        'Please verify your email address first — check your inbox for the link.',
    });
  }
}
