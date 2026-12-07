import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { StringValue } from 'ms';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { VerifiedEmailGuard } from './verified-email.guard';
import { DbModule } from '../db';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        // No fallback: a hardcoded default secret would let anyone forge a
        // valid JWT for any user if this env var is ever unset in
        // production. Every environment (including local dev) must set it
        // explicitly — see apps/api/.env.example.
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          // `expiresIn` accepts an `ms`-style duration string (e.g. "7d");
          // it comes from env as a plain string, hence the cast.
          expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') as StringValue,
        },
      }),
    }),
    DbModule,
    EmailModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, VerifiedEmailGuard],
  exports: [AuthService, JwtAuthGuard, VerifiedEmailGuard, JwtModule],
})
export class AuthModule {}
