import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { createRateLimiter } from './common/middlewares/rate-limit.middleware';

export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const raw = (process.env.CORS_ORIGINS ?? 'http://localhost:3000').trim();
  const origin =
    raw === '*'
      ? true
      : raw
          .split(',')
          .map((o) => o.trim().replace(/\/+$/, ''))
          .filter(Boolean);
  app.enableCors({
    origin,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });
  app.use(cookieParser());

  // General backstop against a single client hammering any /api route.
  const rateLimitWindowMinutes = Number(process.env.RATE_LIMIT_WINDOW ?? 15);
  const rateLimitMax = Number(process.env.RATE_LIMIT_MAX_REQUESTS ?? 300);
  app.use(
    '/api',
    createRateLimiter({
      windowMs: rateLimitWindowMinutes * 60 * 1000,
      max: rateLimitMax,
    }),
  );

  // Tighter, non-configurable limiter on credential-related routes to slow
  // down brute-force/credential-stuffing attempts specifically.
  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many attempts. Please wait a few minutes and try again.',
  });
  for (const path of [
    '/api/auth/login',
    '/api/auth/signup',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    '/api/auth/verify-email',
    '/api/auth/resend-verification',
    '/api/auth/code/request',
    '/api/auth/code/verify',
  ]) {
    app.use(path, authLimiter);
  }

  // AI routes call Gemini (paid, slow), so they get their own tighter budget
  // on top of the global one. Configurable via AI_RATE_LIMIT_MAX_REQUESTS.
  app.use(
    '/api/ai',
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: Number(process.env.AI_RATE_LIMIT_MAX_REQUESTS ?? 40),
      message: 'Too many AI requests. Please wait a few minutes and try again.',
    }),
  );

  app.setGlobalPrefix('api', { exclude: ['/'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  return app;
}
