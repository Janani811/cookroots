import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  and,
  eq,
  loginCodes,
  media,
  recipes,
  triedPosts,
  users,
  type Database,
} from '@repo/db';
import { DATABASE } from '../db/database.constants';
import { normalizeEmail } from '../auth/login-code';
import { UploadService } from '../upload/upload.service';

@Injectable()
export class AccountService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly uploads: UploadService,
  ) {}

  /**
   * Permanently deletes the account and everything that belongs to it.
   * Every table that references users cascades (recipes and their media,
   * comments, likes, ratings, saved recipes, collections, grocery lists,
   * "I made it" posts, notifications, sessions, push tokens, tokens), so the
   * user row goes last in one statement. Sign-in codes are keyed by email and
   * are removed separately. Photos are then deleted from Cloudinary.
   */
  async deleteAccount(userId: string) {
    const [user] = await this.db
      .select({ email: users.email, profileImage: users.profileImage })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user) throw new NotFoundException('Account not found');

    // Collect photo URLs before the rows disappear.
    const recipeImages = await this.db
      .select({ url: media.url })
      .from(media)
      .innerJoin(recipes, eq(media.recipeId, recipes.id))
      .where(and(eq(recipes.createdBy, userId), eq(media.type, 'image')));
    const triedImages = await this.db
      .select({ url: triedPosts.imageUrl })
      .from(triedPosts)
      .where(eq(triedPosts.userId, userId));

    await this.db.delete(users).where(eq(users.id, userId));
    await this.db
      .delete(loginCodes)
      .where(eq(loginCodes.email, normalizeEmail(user.email)));

    await this.uploads.deleteByUrls([
      user.profileImage,
      ...recipeImages.map((r) => r.url),
      ...triedImages.map((r) => r.url),
    ]);

    return { deleted: true };
  }
}
