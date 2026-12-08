import { Body, Controller, Delete, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AUTH_COOKIE_NAME } from '../auth/auth.constants';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { AccountService } from './account.service';
import { DeleteAccountDto } from './delete-account.dto';

@Controller('auth')
export class AccountController {
  constructor(
    private readonly accountService: AccountService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Deletes the signed-in user's account and data. The body must carry
   * `{ "confirm": "DELETE" }` so a stray request can't do it by accident.
   */
  @Delete('me')
  @UseGuards(JwtAuthGuard)
  async deleteMe(
    @Body() _dto: DeleteAccountDto,
    @CurrentUser() userId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.accountService.deleteAccount(userId);
    res.clearCookie(AUTH_COOKIE_NAME, {
      path: '/',
      domain: this.config.get<string>('COOKIE_DOMAIN'),
    });
    return result;
  }
}
