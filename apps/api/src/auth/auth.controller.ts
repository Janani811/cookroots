import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import {
  AUTH_COOKIE_MAX_AGE_MS,
  AUTH_COOKIE_NAME,
  extractToken,
  isMobileClient,
} from './auth.constants';
import {
  ForgotPasswordDto,
  LoginDto,
  RequestCodeDto,
  ResetPasswordDto,
  SignupDto,
  UpdateProfileDto,
  UserIdParamDto,
  VerifyCodeDto,
  VerifyEmailDto,
} from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  private setAuthCookie(res: Response, token: string): void {
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: this.config.get<string>('NODE_ENV') === 'production',
      sameSite: 'lax',
      domain: this.config.get<string>('COOKIE_DOMAIN'),
      maxAge: AUTH_COOKIE_MAX_AGE_MS,
      path: '/',
    });
  }

  /**
   * Hands a new session to the client: mobile gets the token in the body (for
   * its Bearer header), the web app gets only the httpOnly cookie.
   */
  private issueSession<T extends { token: string }>(
    req: Request,
    res: Response,
    result: T,
  ) {
    if (isMobileClient(req)) return result;
    const { token, ...withoutToken } = result;
    this.setAuthCookie(res, token);
    return withoutToken;
  }

  @Post('signup')
  async signup(
    @Body() dto: SignupDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.issueSession(req, res, await this.authService.signup(dto));
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.issueSession(req, res, await this.authService.login(dto));
  }

  /** Passwordless sign-in / sign-up, step 1: email a 6-digit code. */
  @Post('code/request')
  requestCode(@Body() dto: RequestCodeDto) {
    return this.authService.requestLoginCode(dto);
  }

  /** Step 2: exchange the code for a session (creates the account on sign-up). */
  @Post('code/verify')
  async verifyCode(
    @Body() dto: VerifyCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.issueSession(
      req,
      res,
      await this.authService.verifyLoginCode(dto),
    );
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    // End this device's session server-side, so the token stops working even
    // if a copy of it still exists somewhere (cookie or mobile Bearer token).
    const token = extractToken(req);
    if (token) await this.authService.revokeToken(token);

    res.clearCookie(AUTH_COOKIE_NAME, {
      path: '/',
      domain: this.config.get<string>('COOKIE_DOMAIN'),
    });
    return { message: 'Logged out' };
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.password);
  }

  /** Public: the link in the email may be opened on a logged-out device. */
  @Post('verify-email')
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.token);
  }

  @Post('resend-verification')
  @UseGuards(JwtAuthGuard)
  resendVerification(@CurrentUser() userId: string) {
    return this.authService.resendVerification(userId);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() userId: string) {
    return this.authService.getProfile(userId);
  }

  // Public profile route — no guard, so it must never return `email`.
  // (It used to call the same getProfile() as /auth/me, which does include
  // email — that leaked any user's email to anyone who knew their id.)
  @Get('users/:userId')
  getPublicProfile(@Param() params: UserIdParamDto) {
    return this.authService.getPublicProfile(params.userId);
  }

  @Patch('users/:userId')
  @UseGuards(JwtAuthGuard)
  updateProfile(
    @Param() params: UserIdParamDto,
    @Body() dto: UpdateProfileDto,
    @CurrentUser() userId: string,
  ) {
    if (userId !== params.userId) {
      throw new ForbiddenException("Cannot update another user's profile");
    }
    return this.authService.updateProfile(params.userId, dto);
  }

  @Post('users/:userId/upgrade-creator')
  @UseGuards(JwtAuthGuard)
  upgradeToCreator(
    @Param() params: UserIdParamDto,
    @CurrentUser() userId: string,
  ) {
    if (userId !== params.userId) {
      throw new ForbiddenException("Cannot upgrade another user's role");
    }
    return this.authService.upgradeToCreator(params.userId);
  }
}
