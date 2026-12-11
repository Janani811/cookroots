import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  and,
  emailVerificationTokens,
  eq,
  loginCodes,
  passwordResetTokens,
  sessions,
  users,
} from '@repo/db';
import { gt, isNull, lt, sql } from 'drizzle-orm';
import * as bcrypt from 'bcryptjs';
import { randomBytes, createHash, randomUUID } from 'crypto';
import { DATABASE } from '../db/database.constants';
import { EmailService } from '../email/email.service';
import {
  LOGIN_CODE_MAX_ATTEMPTS,
  LOGIN_CODE_RESEND_MS,
  LOGIN_CODE_TTL_MS,
  generateLoginCode,
  hashLoginCode,
  loginCodeMatches,
  normalizeEmail,
} from './login-code';
import type { Database } from '@repo/db';
import type {
  LoginDto,
  RequestCodeDto,
  SignupDto,
  UpdateProfileDto,
  VerifyCodeDto,
} from './dto/auth.dto';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/** `true` once the user has clicked their verification link. */
const emailVerifiedField = sql<boolean>`(${users.emailVerifiedAt} is not null)`;

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  async signup(dto: SignupDto) {
    const existing = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, dto.email))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const [user] = await this.db
      .insert(users)
      .values({
        name: dto.name,
        email: dto.email,
        passwordHash,
        profileImage: dto.profileImage ?? null,
        role: 'creator',
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        profileImage: users.profileImage,
        bio: users.bio,
        dietaryPreferences: users.dietaryPreferences,
        location: users.location,
        website: users.website,
        instagram: users.instagram,
        role: users.role,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        emailVerified: emailVerifiedField,
      });

    const { devVerifyUrl } = await this.sendVerification(
      user.id,
      user.email,
      user.name,
    );

    return {
      user,
      token: await this.createToken(user.id),
      // Only when SMTP isn't configured (local dev), like devResetUrl.
      ...(devVerifyUrl ? { devVerifyUrl } : {}),
    };
  }

  /**
   * Issues a fresh 24h verification link (older unused links stop working)
   * and emails it. Returns the link itself only when email isn't configured.
   */
  private async sendVerification(
    userId: string,
    email: string,
    name: string,
  ): Promise<{ devVerifyUrl?: string }> {
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    await this.db
      .delete(emailVerificationTokens)
      .where(
        and(
          eq(emailVerificationTokens.userId, userId),
          isNull(emailVerificationTokens.usedAt),
        ),
      );
    await this.db.insert(emailVerificationTokens).values({
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
    });

    const webUrl = this.config.get<string>('WEB_URL', 'http://localhost:3000');
    const verifyUrl = `${webUrl}/verify-email?token=${rawToken}`;
    const { sent } = await this.emailService.sendVerificationEmail(
      email,
      name,
      verifyUrl,
    );
    return sent || !this.isDev() ? {} : { devVerifyUrl: verifyUrl };
  }

  async verifyEmail(token: string): Promise<{ message: string }> {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const [record] = await this.db
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      .limit(1);

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'This verification link is invalid or has expired. Request a new one from your profile.',
      );
    }

    const now = new Date();
    await this.db
      .update(users)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(and(eq(users.id, record.userId), isNull(users.emailVerifiedAt)));
    await this.db
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(eq(emailVerificationTokens.id, record.id));

    return { message: 'Your email is verified. Welcome to CookRoots!' };
  }

  async resendVerification(userId: string): Promise<{
    message: string;
    alreadyVerified?: boolean;
    devVerifyUrl?: string;
  }> {
    const [user] = await this.db
      .select({
        email: users.email,
        name: users.name,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user) throw new UnauthorizedException();
    if (user.emailVerifiedAt) {
      return {
        message: 'Your email is already verified.',
        alreadyVerified: true,
      };
    }
    const { devVerifyUrl } = await this.sendVerification(
      userId,
      user.email,
      user.name,
    );
    return {
      message: `We sent a new verification link to ${user.email}.`,
      ...(devVerifyUrl ? { devVerifyUrl } : {}),
    };
  }

  /** Used by VerifiedEmailGuard. */
  async isEmailVerified(userId: string): Promise<boolean> {
    const [user] = await this.db
      .select({ emailVerifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return !!user?.emailVerifiedAt;
  }

  async login(dto: LoginDto) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizeEmail(dto.email)}`)
      .limit(1);

    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.sessionFor(user);
  }

  /** The user payload + a new session token, as login/signup/code sign-in return it. */
  private async sessionFor(user: typeof users.$inferSelect) {
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
        bio: user.bio,
        dietaryPreferences: user.dietaryPreferences,
        location: user.location,
        website: user.website,
        instagram: user.instagram,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        emailVerified: user.emailVerifiedAt !== null,
      },
      token: await this.createToken(user.id),
    };
  }

  private isDev() {
    return this.config.get<string>('NODE_ENV') !== 'production';
  }

  private findUserByEmail(email: string) {
    return this.db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1)
      .then((rows) => rows[0] ?? null);
  }

  /**
   * Passwordless step 1: email a 6-digit code. With `name` it's a sign-up
   * (the code will create the account); without, a sign-in. The response is
   * the same whether or not the email has an account, so it can't be used to
   * discover who is registered: an unknown email on sign-in gets a "no account
   * yet" email instead of a code, and sign-up for an existing email gets a
   * sign-in code (so it simply signs them in).
   */
  async requestLoginCode(dto: RequestCodeDto) {
    const email = normalizeEmail(dto.email);
    const expiresInMinutes = Math.round(LOGIN_CODE_TTL_MS / 60_000);
    const response = {
      message: 'Check your email for a 6-digit code.',
      expiresInMinutes,
    };

    const [recent] = await this.db
      .select({ createdAt: loginCodes.createdAt })
      .from(loginCodes)
      .where(and(eq(loginCodes.email, email), isNull(loginCodes.usedAt)))
      .orderBy(sql`${loginCodes.createdAt} desc`)
      .limit(1);
    if (
      recent &&
      Date.now() - recent.createdAt.getTime() < LOGIN_CODE_RESEND_MS
    ) {
      throw new BadRequestException(
        'A code was just sent. Wait a few seconds before asking for another.',
      );
    }

    const user = await this.findUserByEmail(email);
    const name = dto.name?.trim();

    if (!user && !name) {
      const webUrl = this.config.get<string>(
        'WEB_URL',
        'http://localhost:3000',
      );
      await this.emailService.sendNoAccountEmail(email, `${webUrl}/signup`);
      return response;
    }

    // A new code replaces any earlier unused one.
    await this.db
      .update(loginCodes)
      .set({ usedAt: new Date() })
      .where(and(eq(loginCodes.email, email), isNull(loginCodes.usedAt)));

    const code = generateLoginCode();
    await this.db.insert(loginCodes).values({
      email,
      codeHash: hashLoginCode(code, email, this.codeSecret()),
      name: user ? null : name,
      expiresAt: new Date(Date.now() + LOGIN_CODE_TTL_MS),
    });

    const { sent } = await this.emailService.sendLoginCodeEmail(email, code, {
      newAccount: !user,
      expiresInMinutes,
    });
    // Local dev without SMTP: return the code so the flow can be tested. Never in production.
    return !sent && this.isDev() ? { ...response, devCode: code } : response;
  }

  /**
   * Passwordless step 2: exchange the emailed code for a session. Creates the
   * account for a sign-up code. A correct code also proves the user owns the
   * email, so it marks the address verified.
   */
  async verifyLoginCode(dto: VerifyCodeDto) {
    const email = normalizeEmail(dto.email);
    const [row] = await this.db
      .select()
      .from(loginCodes)
      .where(
        and(
          eq(loginCodes.email, email),
          isNull(loginCodes.usedAt),
          gt(loginCodes.expiresAt, new Date()),
        ),
      )
      .orderBy(sql`${loginCodes.createdAt} desc`)
      .limit(1);

    if (!row) {
      throw new BadRequestException(
        'This code has expired. Ask for a new one.',
      );
    }
    if (row.attempts >= LOGIN_CODE_MAX_ATTEMPTS) {
      await this.db
        .update(loginCodes)
        .set({ usedAt: new Date() })
        .where(eq(loginCodes.id, row.id));
      throw new BadRequestException('Too many wrong codes. Ask for a new one.');
    }

    await this.db
      .update(loginCodes)
      .set({ attempts: sql`${loginCodes.attempts} + 1` })
      .where(eq(loginCodes.id, row.id));

    if (!loginCodeMatches(dto.code, email, row.codeHash, this.codeSecret())) {
      const left = LOGIN_CODE_MAX_ATTEMPTS - row.attempts - 1;
      throw new BadRequestException(
        left > 0
          ? `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.`
          : 'Too many wrong codes. Ask for a new one.',
      );
    }

    // Single use, even if two requests race with the same code.
    const claimed = await this.db
      .update(loginCodes)
      .set({ usedAt: new Date() })
      .where(and(eq(loginCodes.id, row.id), isNull(loginCodes.usedAt)))
      .returning({ id: loginCodes.id });
    if (!claimed.length) {
      throw new BadRequestException(
        'This code has already been used. Ask for a new one.',
      );
    }

    let user = await this.findUserByEmail(email);
    if (!user) {
      if (!row.name) {
        throw new BadRequestException(
          'There is no CookRoots account for this email yet.',
        );
      }
      try {
        [user] = await this.db
          .insert(users)
          .values({
            name: row.name,
            email,
            role: 'creator',
            emailVerifiedAt: new Date(),
          })
          .returning();
      } catch {
        // Created by a parallel request in the meantime: sign into that account.
        user = await this.findUserByEmail(email);
        if (!user)
          throw new ConflictException(
            'Could not create the account. Please try again.',
          );
      }
    } else if (!user.emailVerifiedAt) {
      [user] = await this.db
        .update(users)
        .set({ emailVerifiedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();
    }

    return this.sessionFor(user);
  }

  private codeSecret() {
    return this.config.getOrThrow<string>('JWT_SECRET');
  }

  /**
   * Starts a session for this device and returns its JWT. The token carries
   * the session id (`sid`), so logout/password reset can revoke it server-side.
   */
  async createToken(userId: string): Promise<string> {
    const sessionId = randomUUID();
    const token = this.jwtService.sign({ sub: userId, sid: sessionId });
    const { exp } = this.jwtService.decode<{ exp: number }>(token);

    // Opportunistic cleanup so the table doesn't grow without bound.
    await this.db
      .delete(sessions)
      .where(
        and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())),
      );
    await this.db
      .insert(sessions)
      .values({ id: sessionId, userId, expiresAt: new Date(exp * 1000) });
    return token;
  }

  /**
   * Returns the user id for a valid token whose session is still active.
   * Throws for a bad signature, an expired token, a token from before
   * sessions existed (no `sid`), or a revoked session.
   */
  async verifyToken(token: string): Promise<string> {
    return (await this.verifySession(token)).userId;
  }

  /**
   * verifyToken plus whether the user's email is verified, in one query, so
   * VerifiedEmailGuard needn't hit the database again on the same request.
   */
  async verifySession(
    token: string,
  ): Promise<{ userId: string; emailVerified: boolean }> {
    const payload = this.jwtService.verify<{ sub: string; sid?: string }>(
      token,
    );
    if (!payload.sid) throw new UnauthorizedException('Session expired');

    const [session] = await this.db
      .select({ id: sessions.id, emailVerifiedAt: users.emailVerifiedAt })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.id, payload.sid),
          eq(sessions.userId, payload.sub),
          gt(sessions.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (!session) throw new UnauthorizedException('Session expired');
    return { userId: payload.sub, emailVerified: !!session.emailVerifiedAt };
  }

  /** Logs out this token's device. Invalid/expired tokens are a no-op. */
  async revokeToken(token: string): Promise<void> {
    let sid: string | undefined;
    try {
      sid = this.jwtService.verify<{ sid?: string }>(token).sid;
    } catch {
      return;
    }
    if (sid) await this.db.delete(sessions).where(eq(sessions.id, sid));
  }

  async getProfile(userId: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        profileImage: users.profileImage,
        bio: users.bio,
        dietaryPreferences: users.dietaryPreferences,
        location: users.location,
        website: users.website,
        instagram: users.instagram,
        role: users.role,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        emailVerified: emailVerifiedField,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return user ?? null;
  }

  /**
   * Profile view for viewing *someone else's* page — deliberately omits
   * `email`. `getProfile` above returns the full row including email and
   * must stay reserved for self-view (`/auth/me`, or the viewer confirmed
   * to be the profile owner); this one is safe to expose on a public,
   * unauthenticated route.
   */
  async getPublicProfile(userId: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        name: users.name,
        profileImage: users.profileImage,
        bio: users.bio,
        dietaryPreferences: users.dietaryPreferences,
        location: users.location,
        website: users.website,
        instagram: users.instagram,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return user ?? null;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const [user] = await this.db
      .update(users)
      .set({
        ...dto,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        profileImage: users.profileImage,
        bio: users.bio,
        dietaryPreferences: users.dietaryPreferences,
        location: users.location,
        website: users.website,
        instagram: users.instagram,
        role: users.role,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        emailVerified: emailVerifiedField,
      });

    return user;
  }

  async upgradeToCreator(userId: string) {
    const [user] = await this.db
      .update(users)
      .set({ role: 'creator', updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        profileImage: users.profileImage,
        bio: users.bio,
        dietaryPreferences: users.dietaryPreferences,
        location: users.location,
        website: users.website,
        instagram: users.instagram,
        role: users.role,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        emailVerified: emailVerifiedField,
      });

    return user;
  }

  async forgotPassword(email: string): Promise<{
    message: string;
    expiresInMinutes: number;
    devResetUrl?: string;
  }> {
    // Same shape for every email (registered or not); the expiry is the policy,
    // not a hint about the account, so clients can show it without leaking anything.
    const genericResponse = {
      message:
        'If that email is registered, a password reset link has been sent.',
      expiresInMinutes: Math.round(RESET_TOKEN_TTL_MS / 60_000),
    };

    const [user] = await this.db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    // Always return the same generic message whether or not the email
    // exists, so this endpoint can't be used to enumerate registered users.
    if (!user) return genericResponse;

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.db.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    const webUrl = this.config.get<string>('WEB_URL', 'http://localhost:3000');
    const resetUrl = `${webUrl}/reset-password?token=${rawToken}`;

    const { sent } = await this.emailService.sendPasswordResetEmail(
      user.email,
      resetUrl,
    );

    // Never hand the link back in production, even if sending failed: anyone
    // could otherwise reset any account while email is down.
    return sent || !this.isDev()
      ? genericResponse
      : { ...genericResponse, devResetUrl: resetUrl };
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const [record] = await this.db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .limit(1);

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'This reset link is invalid or has expired.',
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await this.db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, record.userId));

    await this.db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, record.id));

    // A reset usually means the old password may be known to someone else:
    // sign the account out on every device.
    await this.db.delete(sessions).where(eq(sessions.userId, record.userId));

    return { message: 'Your password has been reset.' };
  }
}
