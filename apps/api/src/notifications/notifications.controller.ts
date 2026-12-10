import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationPreferencesDto, PushTokenDto } from './dto/push-token.dto';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly pushService: PushService,
  ) {}

  /** The app registers its Expo push token after sign-in (and on each launch). */
  @Post('push-tokens')
  registerPushToken(@Body() dto: PushTokenDto, @CurrentUser() userId: string) {
    return this.pushService.register(
      userId,
      dto.token,
      dto.platform ?? 'android',
    );
  }

  /** Called on sign-out so the device stops receiving this user's notifications. */
  @Delete('push-tokens')
  unregisterPushToken(
    @Body() dto: PushTokenDto,
    @CurrentUser() userId: string,
  ) {
    return this.pushService.unregister(userId, dto.token);
  }

  /** Which notification types reach the phone (all of them stay in the list). */
  @Get('preferences')
  getPreferences(@CurrentUser() userId: string) {
    return this.notificationsService.getPreferences(userId);
  }

  @Patch('preferences')
  setPreferences(
    @Body() dto: NotificationPreferencesDto,
    @CurrentUser() userId: string,
  ) {
    return this.notificationsService.setPreferences(userId, dto.mutedTypes);
  }

  @Get()
  findForUser(@CurrentUser() userId: string) {
    return this.notificationsService.findForUser(userId);
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() userId: string) {
    const count = await this.notificationsService.unreadCount(userId);
    return { count };
  }

  @Patch('read-all')
  markAllRead(@CurrentUser() userId: string) {
    return this.notificationsService.markAllRead(userId);
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string, @CurrentUser() userId: string) {
    return this.notificationsService.markRead(id, userId);
  }
}
