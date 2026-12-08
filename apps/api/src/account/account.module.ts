import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DbModule } from '../db';
import { UploadModule } from '../upload/upload.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

@Module({
  imports: [DbModule, AuthModule, UploadModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
