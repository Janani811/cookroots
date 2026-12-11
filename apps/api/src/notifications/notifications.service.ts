import { Inject, Injectable } from '@nestjs/common';
import { runInBackground } from '../common/background';
import {
  and,
  eq,
  notifications,
  recipes,
  users,
  type Database,
} from '@repo/db';
import { count, desc } from 'drizzle-orm';
import { DATABASE } from '../db/database.constants';
import { hasBlocked, notBlockedBy } from '../moderation/blocks';
import { buildPushMessage } from './push-message';
import { PushService } from './push.service';

export const NOTIFICATION_TYPES = [
  'like',
  'comment',
  'reply',
  'rating',
  'tried',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly push: PushService,
  ) {}

  /** No-ops when the actor is the recipient (e.g. liking your own recipe). */
  async create(params: {
    userId: string;
    actorId: string;
    type: NotificationType;
    recipeId?: string;
    data?: string;
  }) {
    if (params.userId === params.actorId) return null;
    // Nothing from people the recipient blocked.
    if (await hasBlocked(this.db, params.userId, params.actorId)) return null;

    const [notification] = await this.db
      .insert(notifications)
      .values(params)
      .returning();

    // Don't make the request wait for the phone push: it is several more DB
    // reads plus a call to Expo (up to 3 s). runInBackground keeps the Vercel
    // function alive until it's sent.
    runInBackground(this.sendPush(params), 'push notification');
    return notification;
  }

  /** Phone notification for the recipient's devices (best effort, never throws). */
  private async sendPush(params: {
    userId: string;
    actorId: string;
    type: NotificationType;
    recipeId?: string;
    data?: string;
  }) {
    try {
      const [recipient] = await this.db
        .select({ muted: users.pushMutedTypes })
        .from(users)
        .where(eq(users.id, params.userId))
        .limit(1);
      // Turned off in Profile → Notifications (still listed in the app).
      if (recipient?.muted?.includes(params.type)) return;

      const [actor] = await this.db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, params.actorId))
        .limit(1);
      const [recipe] = params.recipeId
        ? await this.db
            .select({ title: recipes.title })
            .from(recipes)
            .where(eq(recipes.id, params.recipeId))
            .limit(1)
        : [];
      const { title, body } = buildPushMessage({
        type: params.type,
        actorName: actor?.name ?? null,
        recipeTitle: recipe?.title ?? null,
        data: params.data,
      });
      await this.push.sendToUser(params.userId, {
        title,
        body,
        // The app opens the recipe when tapped, or the Notifications screen.
        data: {
          type: params.type,
          ...(params.recipeId ? { recipeId: params.recipeId } : {}),
          // Comment and reply notifications open the recipe at its comments.
          ...(params.type === 'comment' || params.type === 'reply'
            ? { focus: 'comments' }
            : {}),
        },
      });
    } catch {
      // Never let a push problem fail the like/comment/rating itself.
    }
  }

  async findForUser(userId: string, limit = 30) {
    return this.db
      .select({
        id: notifications.id,
        type: notifications.type,
        recipeId: notifications.recipeId,
        data: notifications.data,
        isRead: notifications.isRead,
        createdAt: notifications.createdAt,
        actor: {
          id: users.id,
          name: users.name,
          profileImage: users.profileImage,
        },
        recipeTitle: recipes.title,
      })
      .from(notifications)
      .innerJoin(users, eq(notifications.actorId, users.id))
      .leftJoin(recipes, eq(notifications.recipeId, recipes.id))
      .where(
        and(
          eq(notifications.userId, userId),
          notBlockedBy(userId, notifications.actorId),
        ),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(limit);
  }

  async unreadCount(userId: string) {
    const [row] = await this.db
      .select({ count: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false),
          notBlockedBy(userId, notifications.actorId),
        ),
      );

    return row?.count ?? 0;
  }

  async markRead(id: string, userId: string) {
    await this.db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));

    return { success: true };
  }

  /** Notification types the user muted on their phone. */
  async getPreferences(userId: string) {
    const [row] = await this.db
      .select({ muted: users.pushMutedTypes })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return { mutedTypes: (row?.muted ?? []) as NotificationType[] };
  }

  async setPreferences(userId: string, mutedTypes: NotificationType[]) {
    const unique = [...new Set(mutedTypes)];
    await this.db
      .update(users)
      .set({ pushMutedTypes: unique })
      .where(eq(users.id, userId));
    return { mutedTypes: unique };
  }

  async markAllRead(userId: string) {
    await this.db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));

    return { success: true };
  }
}
