import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  commentLikes,
  eq,
  reactions,
  recipeComments,
  recipeLikes,
  recipeRatings,
  recipes,
  triedPosts,
  users,
  type Database,
} from '@repo/db';
import { count, desc, inArray, sql } from 'drizzle-orm';
import { DATABASE } from '../db/database.constants';
import { hasBlocked, notBlockedBy } from '../moderation/blocks';
import { NotificationsService } from '../notifications/notifications.service';
import { checkCommentLimits, COMMENT_LIMITS } from './comment-limits';
import type { ReactionTargetType } from './dto/social.dto';

@Injectable()
export class SocialService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async getRecipeOwner(recipeId: string): Promise<string | null> {
    const [recipe] = await this.db
      .select({ createdBy: recipes.createdBy })
      .from(recipes)
      .where(eq(recipes.id, recipeId))
      .limit(1);

    return recipe?.createdBy ?? null;
  }

  async likeRecipe(recipeId: string, userId: string) {
    const ownerId = await this.getRecipeOwner(recipeId);
    if (ownerId === userId) {
      throw new ForbiddenException('You cannot like your own recipe');
    }

    const result = await this.db
      .insert(recipeLikes)
      .values({ recipeId, userId })
      .onConflictDoNothing()
      .returning();

    if (result.length > 0 && ownerId) {
      await this.notificationsService.create({
        userId: ownerId,
        actorId: userId,
        type: 'like',
        recipeId,
      });
    }

    return result;
  }

  unlikeRecipe(recipeId: string, userId: string) {
    return this.db
      .delete(recipeLikes)
      .where(
        and(eq(recipeLikes.recipeId, recipeId), eq(recipeLikes.userId, userId)),
      )
      .returning();
  }

  async getComments(recipeId: string, viewerUserId?: string) {
    // Hard cap so a recipe that attracts an unusually large (or spammed)
    // comment volume can't turn this into an unbounded query. Ordered
    // newest-first, so a reply whose parent falls outside this window would
    // render as orphaned in the client's thread grouping — an acceptable
    // trade-off for a bound today; a real paginated/threaded comments API
    // is the proper long-term fix.
    const rows = await this.db
      .select({
        id: recipeComments.id,
        recipeId: recipeComments.recipeId,
        parentCommentId: recipeComments.parentCommentId,
        content: recipeComments.content,
        createdAt: recipeComments.createdAt,
        updatedAt: recipeComments.updatedAt,
        userId: recipeComments.userId,
        userName: users.name,
        userProfileImage: users.profileImage,
      })
      .from(recipeComments)
      .innerJoin(users, eq(recipeComments.userId, users.id))
      .where(
        and(
          eq(recipeComments.recipeId, recipeId),
          // Hide comments by people the viewer blocked.
          viewerUserId
            ? notBlockedBy(viewerUserId, recipeComments.userId)
            : undefined,
        ),
      )
      .orderBy(desc(recipeComments.createdAt))
      .limit(500);

    const commentIds = rows.map((r) => r.id);
    const [likeCounts, viewerLikedIds, reactionSummaries] = await Promise.all([
      this.getLikeCounts(commentIds),
      viewerUserId
        ? this.getViewerLikedCommentIds(commentIds, viewerUserId)
        : Promise.resolve(new Set<string>()),
      this.getReactionSummaries('comment', commentIds, viewerUserId),
    ]);

    return rows.map((row) => ({
      id: row.id,
      recipeId: row.recipeId,
      parentCommentId: row.parentCommentId,
      text: row.content,
      content: row.content,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      user: {
        id: row.userId,
        name: row.userName,
        profileImage: row.userProfileImage,
      },
      likesCount: likeCounts.get(row.id) ?? 0,
      likedByViewer: viewerLikedIds.has(row.id),
      reactions: reactionSummaries.get(row.id) ?? [],
    }));
  }

  async comment(
    recipeId: string,
    userId: string,
    content: string,
    parentCommentId?: string,
  ) {
    // Independent checks: run them together instead of one after another.
    const [, ownerId] = await Promise.all([
      this.enforceCommentLimits(recipeId, userId, content),
      this.getRecipeOwner(recipeId),
    ]);

    // Someone who blocked you won't get your comments on their recipe.
    if (ownerId && (await hasBlocked(this.db, ownerId, userId))) {
      throw new ForbiddenException("You can't comment on this recipe");
    }

    let parentAuthorId: string | null = null;
    if (parentCommentId) {
      const [parent] = await this.db
        .select({
          id: recipeComments.id,
          recipeId: recipeComments.recipeId,
          parentCommentId: recipeComments.parentCommentId,
          userId: recipeComments.userId,
        })
        .from(recipeComments)
        .where(eq(recipeComments.id, parentCommentId))
        .limit(1);

      if (!parent || parent.recipeId !== recipeId) {
        throw new NotFoundException('Comment not found');
      }
      if (parent.parentCommentId) {
        throw new BadRequestException('Cannot reply to a reply');
      }
      if (await hasBlocked(this.db, parent.userId, userId)) {
        throw new ForbiddenException("You can't reply to this comment");
      }
      parentAuthorId = parent.userId;
    }

    const [[comment], [user]] = await Promise.all([
      this.db
        .insert(recipeComments)
        .values({ recipeId, userId, content, parentCommentId })
        .returning(),
      this.db
        .select({
          id: users.id,
          name: users.name,
          profileImage: users.profileImage,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
    ]);

    if (parentCommentId) {
      if (parentAuthorId) {
        await this.notificationsService.create({
          userId: parentAuthorId,
          actorId: userId,
          type: 'reply',
          recipeId,
          data: content.slice(0, 140),
        });
      }
    } else {
      if (ownerId) {
        await this.notificationsService.create({
          userId: ownerId,
          actorId: userId,
          type: 'comment',
          recipeId,
          data: content.slice(0, 140),
        });
      }
    }

    return {
      ...comment,
      text: comment.content,
      user: user ?? { id: userId, name: 'User', profileImage: null },
      likesCount: 0,
      likedByViewer: false,
      reactions: [],
    };
  }

  /** Per-author spam rules (see comment-limits.ts); throws when broken. */
  private async enforceCommentLimits(
    recipeId: string,
    userId: string,
    content: string,
  ) {
    const [recent] = await this.db
      .select({
        lastMinute: sql<number>`count(*) filter (where ${recipeComments.createdAt} > now() - interval '1 minute')`.mapWith(Number),
        lastHour: count(),
        duplicate: sql<boolean>`coalesce(bool_or(${recipeComments.recipeId} = ${recipeId} and ${recipeComments.content} = ${content} and ${recipeComments.createdAt} > now() - make_interval(mins => ${COMMENT_LIMITS.duplicateWindowMinutes})), false)`,
      })
      .from(recipeComments)
      .where(
        and(
          eq(recipeComments.userId, userId),
          sql`${recipeComments.createdAt} > now() - interval '1 hour'`,
        ),
      );
    const result = checkCommentLimits(content, {
      lastMinute: recent?.lastMinute ?? 0,
      lastHour: recent?.lastHour ?? 0,
      duplicate: !!recent?.duplicate,
    });
    if (result.ok === false) throw new HttpException(result.message, result.status);
  }

  private async getCommentForRecipe(recipeId: string, commentId: string) {
    const [comment] = await this.db
      .select({ id: recipeComments.id, userId: recipeComments.userId })
      .from(recipeComments)
      .where(
        and(
          eq(recipeComments.id, commentId),
          eq(recipeComments.recipeId, recipeId),
        ),
      )
      .limit(1);
    if (!comment) throw new NotFoundException('Comment not found');
    return comment;
  }

  /** Only the comment's author can edit it. */
  async updateComment(
    recipeId: string,
    commentId: string,
    userId: string,
    content: string,
  ) {
    const comment = await this.getCommentForRecipe(recipeId, commentId);
    if (comment.userId !== userId) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    const [updated] = await this.db
      .update(recipeComments)
      .set({ content: content.trim(), updatedAt: new Date() })
      .where(eq(recipeComments.id, commentId))
      .returning({
        id: recipeComments.id,
        content: recipeComments.content,
        updatedAt: recipeComments.updatedAt,
      });

    return { ...updated, text: updated.content };
  }

  /**
   * The comment's author or the recipe's owner (moderating their own recipe)
   * can delete it. Replies are removed with it via the FK cascade.
   */
  async deleteComment(recipeId: string, commentId: string, userId: string) {
    const comment = await this.getCommentForRecipe(recipeId, commentId);
    if (comment.userId !== userId) {
      const ownerId = await this.getRecipeOwner(recipeId);
      if (ownerId !== userId) {
        throw new ForbiddenException('You can only delete your own comments');
      }
    }

    await this.db
      .delete(recipeComments)
      .where(eq(recipeComments.id, commentId));
    return { success: true };
  }

  async likeComment(commentId: string, userId: string) {
    return this.db
      .insert(commentLikes)
      .values({ commentId, userId })
      .onConflictDoNothing()
      .returning();
  }

  unlikeComment(commentId: string, userId: string) {
    return this.db
      .delete(commentLikes)
      .where(
        and(
          eq(commentLikes.commentId, commentId),
          eq(commentLikes.userId, userId),
        ),
      )
      .returning();
  }

  private async getLikeCounts(
    commentIds: string[],
  ): Promise<Map<string, number>> {
    if (commentIds.length === 0) return new Map();
    const rows = await this.db
      .select({ commentId: commentLikes.commentId, n: count() })
      .from(commentLikes)
      .where(inArray(commentLikes.commentId, commentIds))
      .groupBy(commentLikes.commentId);
    return new Map(rows.map((r) => [r.commentId, r.n]));
  }

  private async getViewerLikedCommentIds(
    commentIds: string[],
    userId: string,
  ): Promise<Set<string>> {
    if (commentIds.length === 0) return new Set();
    const rows = await this.db
      .select({ commentId: commentLikes.commentId })
      .from(commentLikes)
      .where(
        and(
          inArray(commentLikes.commentId, commentIds),
          eq(commentLikes.userId, userId),
        ),
      );
    return new Set(rows.map((r) => r.commentId));
  }

  async react(
    targetType: ReactionTargetType,
    targetId: string,
    userId: string,
    emoji: string,
  ) {
    return this.db
      .insert(reactions)
      .values({ targetType, targetId, userId, emoji })
      .onConflictDoNothing()
      .returning();
  }

  unreact(
    targetType: ReactionTargetType,
    targetId: string,
    userId: string,
    emoji: string,
  ) {
    return this.db
      .delete(reactions)
      .where(
        and(
          eq(reactions.targetType, targetType),
          eq(reactions.targetId, targetId),
          eq(reactions.userId, userId),
          eq(reactions.emoji, emoji),
        ),
      )
      .returning();
  }

  async getReactionsForTarget(
    targetType: ReactionTargetType,
    targetId: string,
    viewerUserId?: string,
  ) {
    const summaries = await this.getReactionSummaries(
      targetType,
      [targetId],
      viewerUserId,
    );
    return summaries.get(targetId) ?? [];
  }

  private async getReactionSummaries(
    targetType: ReactionTargetType,
    targetIds: string[],
    viewerUserId?: string,
  ): Promise<
    Map<string, { emoji: string; count: number; reactedByViewer: boolean }[]>
  > {
    if (targetIds.length === 0) return new Map();

    const rows = await this.db
      .select({
        targetId: reactions.targetId,
        emoji: reactions.emoji,
        n: count(),
      })
      .from(reactions)
      .where(
        and(
          eq(reactions.targetType, targetType),
          inArray(reactions.targetId, targetIds),
        ),
      )
      .groupBy(reactions.targetId, reactions.emoji);

    const viewerRows = viewerUserId
      ? await this.db
          .select({ targetId: reactions.targetId, emoji: reactions.emoji })
          .from(reactions)
          .where(
            and(
              eq(reactions.targetType, targetType),
              inArray(reactions.targetId, targetIds),
              eq(reactions.userId, viewerUserId),
            ),
          )
      : [];
    const viewerSet = new Set(
      viewerRows.map((r) => `${r.targetId}:${r.emoji}`),
    );

    const map = new Map<
      string,
      { emoji: string; count: number; reactedByViewer: boolean }[]
    >();
    for (const row of rows) {
      const list = map.get(row.targetId) ?? [];
      list.push({
        emoji: row.emoji,
        count: row.n,
        reactedByViewer: viewerSet.has(`${row.targetId}:${row.emoji}`),
      });
      map.set(row.targetId, list);
    }
    return map;
  }

  async rate(recipeId: string, userId: string, rating: number) {
    const ownerId = await this.getRecipeOwner(recipeId);
    if (!ownerId) throw new NotFoundException('Recipe not found');
    if (ownerId === userId) {
      throw new ForbiddenException('You cannot rate your own recipe');
    }

    await this.db
      .insert(recipeRatings)
      .values({ recipeId, userId, rating })
      .onConflictDoUpdate({
        target: [recipeRatings.recipeId, recipeRatings.userId],
        set: { rating },
      });

    await this.notificationsService.create({
      userId: ownerId,
      actorId: userId,
      type: 'rating',
      recipeId,
      data: String(rating),
    });

    // Fresh totals so clients can update the displayed average immediately.
    const [stats] = await this.db
      .select({
        average: sql<string>`avg(${recipeRatings.rating})`,
        ratingsCount: count(),
      })
      .from(recipeRatings)
      .where(eq(recipeRatings.recipeId, recipeId));

    return {
      rating,
      averageRating: Math.round(Number(stats?.average ?? 0) * 10) / 10,
      ratingsCount: stats?.ratingsCount ?? 0,
    };
  }

  /**
   * Public "who tried it" gallery for a recipe, newest first. Private recipes
   * only expose their tried posts to the recipe owner, matching recipe access.
   */
  async getTriedPosts(recipeId: string, viewerUserId?: string) {
    const [recipe] = await this.db
      .select({ createdBy: recipes.createdBy, visibility: recipes.visibility })
      .from(recipes)
      .where(eq(recipes.id, recipeId))
      .limit(1);
    if (
      !recipe ||
      (recipe.visibility === 'private' && recipe.createdBy !== viewerUserId)
    ) {
      throw new NotFoundException('Recipe not found');
    }

    const rows = await this.db
      .select({
        id: triedPosts.id,
        imageUrl: triedPosts.imageUrl,
        comment: triedPosts.comment,
        rating: triedPosts.rating,
        createdAt: triedPosts.createdAt,
        userId: triedPosts.userId,
        userName: users.name,
        userProfileImage: users.profileImage,
      })
      .from(triedPosts)
      .innerJoin(users, eq(triedPosts.userId, users.id))
      .where(
        and(
          eq(triedPosts.recipeId, recipeId),
          viewerUserId
            ? notBlockedBy(viewerUserId, triedPosts.userId)
            : undefined,
        ),
      )
      .orderBy(desc(triedPosts.createdAt))
      .limit(100);

    return rows.map((row) => ({
      id: row.id,
      imageUrl: row.imageUrl,
      comment: row.comment,
      rating: row.rating,
      createdAt: row.createdAt,
      user: {
        id: row.userId,
        name: row.userName,
        profileImage: row.userProfileImage,
      },
    }));
  }

  async deleteTriedPost(recipeId: string, postId: string, userId: string) {
    const [post] = await this.db
      .select({ userId: triedPosts.userId })
      .from(triedPosts)
      .where(and(eq(triedPosts.id, postId), eq(triedPosts.recipeId, recipeId)))
      .limit(1);
    if (!post) throw new NotFoundException('Tried post not found');
    if (post.userId !== userId) {
      throw new ForbiddenException('You can only delete your own posts');
    }

    await this.db.delete(triedPosts).where(eq(triedPosts.id, postId));
    return { success: true };
  }

  async triedPost(
    recipeId: string,
    userId: string,
    imageUrl?: string,
    comment?: string,
    rating?: number,
  ) {
    const recipeOwnerId = await this.getRecipeOwner(recipeId);
    if (recipeOwnerId && (await hasBlocked(this.db, recipeOwnerId, userId))) {
      throw new ForbiddenException("You can't post on this recipe");
    }

    // One tried post per user per recipe: posting again edits the existing
    // post (fields left out are cleared) instead of creating a duplicate.
    const [existing] = await this.db
      .select({ id: triedPosts.id })
      .from(triedPosts)
      .where(
        and(eq(triedPosts.recipeId, recipeId), eq(triedPosts.userId, userId)),
      )
      .orderBy(desc(triedPosts.createdAt))
      .limit(1);

    if (existing) {
      return this.db
        .update(triedPosts)
        .set({
          imageUrl: imageUrl ?? null,
          comment: comment ?? null,
          rating: rating ?? null,
        })
        .where(eq(triedPosts.id, existing.id))
        .returning();
    }

    const result = await this.db
      .insert(triedPosts)
      .values({ recipeId, userId, imageUrl, comment, rating })
      .returning();

    const ownerId = await this.getRecipeOwner(recipeId);
    if (ownerId) {
      await this.notificationsService.create({
        userId: ownerId,
        actorId: userId,
        type: 'tried',
        recipeId,
      });
    }

    return result;
  }
}
