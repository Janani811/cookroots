import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, pushTokens, type Database } from '@repo/db';
import { inArray, sql } from 'drizzle-orm';
import { DATABASE } from '../db/database.constants';
import { isExpoPushToken } from './push-message';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Keep likes/comments snappy: a slow push service must not hold up the request. */
const SEND_TIMEOUT_MS = 3000;

type ExpoTicket = { status: 'ok' | 'error'; details?: { error?: string } };

/**
 * Device registration and delivery through Expo's push service (which hands
 * Android messages to Firebase Cloud Messaging using the FCM key uploaded with
 * `eas credentials`). Set EXPO_ACCESS_TOKEN if "enhanced push security" is on
 * for the Expo project.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly config: ConfigService,
  ) {}

  /** Saves (or moves to this user) a device's token. */
  async register(userId: string, token: string, platform: string) {
    await this.db
      .insert(pushTokens)
      .values({ userId, token, platform })
      .onConflictDoUpdate({
        target: pushTokens.token,
        set: { userId, platform, lastSeenAt: sql`now()` },
      });
    return { success: true };
  }

  /** Forgets a device (sign-out). Only the owner can remove their token. */
  async unregister(userId: string, token: string) {
    await this.db
      .delete(pushTokens)
      .where(and(eq(pushTokens.token, token), eq(pushTokens.userId, userId)));
    return { success: true };
  }

  /** Sends to every device of `userId`. Never throws: a failed push must not fail the action. */
  async sendToUser(
    userId: string,
    message: { title: string; body: string; data: Record<string, string> },
  ) {
    try {
      const rows = await this.db
        .select({ token: pushTokens.token })
        .from(pushTokens)
        .where(eq(pushTokens.userId, userId));
      const tokens = rows.map((r) => r.token).filter(isExpoPushToken);
      if (!tokens.length) return;

      const accessToken = this.config.get<string>('EXPO_ACCESS_TOKEN');
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(
          tokens.map((to) => ({
            to,
            title: message.title,
            body: message.body,
            data: message.data,
            sound: 'default',
            channelId: 'default',
            priority: 'high',
          })),
        ),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      if (!res.ok) {
        this.logger.warn(`Expo push returned HTTP ${res.status}`);
        return;
      }

      const { data: tickets } = (await res.json()) as { data?: ExpoTicket[] };
      // Tickets come back in the same order as the messages: drop dead devices.
      const dead = (tickets ?? [])
        .map((t, i) =>
          t.status === 'error' && t.details?.error === 'DeviceNotRegistered'
            ? tokens[i]
            : null,
        )
        .filter((t): t is string => !!t);
      if (dead.length) {
        await this.db.delete(pushTokens).where(inArray(pushTokens.token, dead));
      }
    } catch (err) {
      this.logger.warn(
        `Push not sent: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
