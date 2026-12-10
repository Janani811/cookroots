import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DbModule } from '../db';
import { EmailModule } from '../email/email.module';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';

@Module({
  imports: [DbModule, AuthModule, EmailModule],
  controllers: [ModerationController],
  providers: [ModerationService],
})
export class ModerationModule {}
