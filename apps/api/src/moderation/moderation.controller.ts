import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { BlockUserParamDto, CreateReportDto } from './dto/moderation.dto';
import { ModerationService } from './moderation.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Post('reports')
  @HttpCode(201)
  report(@Body() dto: CreateReportDto, @CurrentUser() userId: string) {
    return this.moderation.report(userId, dto);
  }

  @Get('blocks')
  listBlocked(@CurrentUser() userId: string) {
    return this.moderation.listBlocked(userId);
  }

  @Post('blocks/:userId')
  block(@Param() params: BlockUserParamDto, @CurrentUser() userId: string) {
    return this.moderation.block(userId, params.userId);
  }

  @Delete('blocks/:userId')
  unblock(@Param() params: BlockUserParamDto, @CurrentUser() userId: string) {
    return this.moderation.unblock(userId, params.userId);
  }
}
