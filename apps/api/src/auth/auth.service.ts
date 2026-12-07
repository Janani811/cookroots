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
  passwordResetTokens,
  sessions,
  users,
} from '@repo/db';
import { gt, isNull, lt, sql } from 'drizzle-orm';
import * as bcrypt from 'bcryptjs';
import { randomBytes, createHash, randomUUID } from 'crypto';
import { DATABASE } from '../db/database.constants';
import { EmailService } from '../email/email.service';
import type { Database } from '@repo/db';
import type { LoginDto, SignupDto, UpdateProfileDto } from './dto/auth.dto';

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
    return sent ? {} : { devVerifyUrl: verifyUrl };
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
      .where(eq(users.email, dto.email))
      .limit(1);

    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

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
    const payload = this.jwtService.verify<{ sub: string; sid?: string }>(
      token,
    );
    if (!payload.sid) throw new UnauthorizedException('Session expired');

    const [session] = await this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(
        and(
          eq(sessions.id, payload.sid),
          eq(sessions.userId, payload.sub),
          gt(sessions.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (!session) throw new UnauthorizedException('Session expired');
    return payload.sub;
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

  async forgotPassword(
    email: string,
  ): Promise<{ message: string; devResetUrl?: string }> {
    const genericResponse = {
      message:
        'If that email is registered, a password reset link has been sent.',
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

    return sent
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
