import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { runInBackground } from '../common/background';
import {
  and,
  contentReports,
  eq,
  recipeComments,
  recipes,
  triedPosts,
  userBlocks,
  users,
  type Database,
} from '@repo/db';
import { desc } from 'drizzle-orm';
import { DATABASE } from '../db/database.constants';
import { EmailService } from '../email/email.service';
import type { CreateReportDto, ReportTarget } from './dto/moderation.dto';
import { buildReportEmail } from './report-email';

type ReportTargetInfo = {
  ownerId: string;
  excerpt: string | null;
  recipeId: string | null;
};

@Injectable()
export class ModerationService {
  private readonly logger = new Logger(ModerationService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  async block(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) {
      throw new BadRequestException("You can't block yourself");
    }
    const [target] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, blockedId))
      .limit(1);
    if (!target) throw new NotFoundException('User not found');

    await this.db
      .insert(userBlocks)
      .values({ blockerId, blockedId })
      .onConflictDoNothing();
    return { blocked: true };
  }

  async unblock(blockerId: string, blockedId: string) {
    await this.db
      .delete(userBlocks)
      .where(
        and(
          eq(userBlocks.blockerId, blockerId),
          eq(userBlocks.blockedId, blockedId),
        ),
      );
    return { blocked: false };
  }

  /** People this user has blocked, newest first (Profile → Blocked people). */
  listBlocked(blockerId: string) {
    return this.db
      .select({
        id: users.id,
        name: users.name,
        profileImage: users.profileImage,
        blockedAt: userBlocks.createdAt,
      })
      .from(userBlocks)
      .innerJoin(users, eq(userBlocks.blockedId, users.id))
      .where(eq(userBlocks.blockerId, blockerId))
      .orderBy(desc(userBlocks.createdAt));
  }

  async report(reporterId: string, dto: CreateReportDto) {
    const target = await this.findTarget(dto.targetType, dto.targetId);
    if (!target) throw new NotFoundException("That content doesn't exist");
    if (target.ownerId === reporterId) {
      throw new BadRequestException("You can't report your own content");
    }

    const details = dto.details?.trim() || null;
    const [report] = await this.db
      .insert(contentReports)
      .values({
        reporterId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        targetUserId: target.ownerId,
        reason: dto.reason,
        details,
      })
      .onConflictDoNothing()
      .returning({ id: contentReports.id });

    // A repeat report of the same item by the same person is accepted quietly.
    // The team alert is an SMTP send (seconds); the reporter needn't wait for it.
    if (report) {
      runInBackground(
        this.alertTeam(report.id, dto, details, target),
        'report alert email',
      );
    }
    return { reported: true };
  }

  private async alertTeam(
    id: string,
    dto: CreateReportDto,
    details: string | null,
    target: ReportTargetInfo,
  ) {
    const to = this.config.get<string>('REPORTS_EMAIL');
    if (!to) {
      this.logger.warn(
        `Report ${id} (${dto.targetType} ${dto.targetId}, ${dto.reason}) saved; set REPORTS_EMAIL to get alerts.`,
      );
      return;
    }
    const webUrl = this.config.get<string>('WEB_URL', 'http://localhost:3000');
    const link =
      dto.targetType === 'user'
        ? `${webUrl}/users/${dto.targetId}`
        : target.recipeId
          ? `${webUrl}/recipes/${target.recipeId}`
          : null;
    await this.email.sendRaw(
      to,
      buildReportEmail({
        id,
        targetType: dto.targetType,
        targetId: dto.targetId,
        reason: dto.reason,
        details,
        excerpt: target.excerpt,
        link,
      }),
      'content report',
    );
  }

  private async findTarget(
    type: ReportTarget,
    id: string,
  ): Promise<ReportTargetInfo | null> {
    switch (type) {
      case 'recipe': {
        const [row] = await this.db
          .select({ ownerId: recipes.createdBy, title: recipes.title })
          .from(recipes)
          .where(eq(recipes.id, id))
          .limit(1);
        return row?.ownerId
          ? { ownerId: row.ownerId, excerpt: row.title, recipeId: id }
          : null;
      }
      case 'comment': {
        const [row] = await this.db
          .select({
            ownerId: recipeComments.userId,
            content: recipeComments.content,
            recipeId: recipeComments.recipeId,
          })
          .from(recipeComments)
          .where(eq(recipeComments.id, id))
          .limit(1);
        return row
          ? {
              ownerId: row.ownerId,
              excerpt: row.content.slice(0, 500),
              recipeId: row.recipeId,
            }
          : null;
      }
      case 'tried_post': {
        const [row] = await this.db
          .select({
            ownerId: triedPosts.userId,
            comment: triedPosts.comment,
            imageUrl: triedPosts.imageUrl,
            recipeId: triedPosts.recipeId,
          })
          .from(triedPosts)
          .where(eq(triedPosts.id, id))
          .limit(1);
        return row
          ? {
              ownerId: row.ownerId,
              excerpt:
                [row.comment, row.imageUrl].filter(Boolean).join(' · ') || null,
              recipeId: row.recipeId,
            }
          : null;
      }
      case 'user': {
        const [row] = await this.db
          .select({ id: users.id, name: users.name, bio: users.bio })
          .from(users)
          .where(eq(users.id, id))
          .limit(1);
        return row
          ? {
              ownerId: row.id,
              excerpt: [row.name, row.bio].filter(Boolean).join(' — '),
              recipeId: null,
            }
          : null;
      }
    }
  }
}
