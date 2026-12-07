import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  collectionRecipes,
  collections,
  eq,
  media,
  or,
  recipes,
  savedRecipes,
  type Database,
} from '@repo/db';
import { count, desc, inArray } from 'drizzle-orm';
import { DATABASE } from '../db/database.constants';
import { RecipesService } from '../recipes/recipes.service';

const MAX_COLLECTIONS_PER_USER = 50;

@Injectable()
export class SavedService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly recipesService: RecipesService,
  ) {}

  /** A recipe the user is allowed to see: public+published, or their own. */
  private visibleTo(userId: string) {
    return or(
      and(eq(recipes.visibility, 'public'), eq(recipes.status, 'published')),
      eq(recipes.createdBy, userId),
    );
  }

  private async assertRecipeVisible(recipeId: string, userId: string) {
    const [row] = await this.db
      .select({ id: recipes.id })
      .from(recipes)
      .where(and(eq(recipes.id, recipeId), this.visibleTo(userId)))
      .limit(1);
    if (!row) throw new NotFoundException('Recipe not found');
  }

  private async getOwnCollection(collectionId: string, userId: string) {
    const [row] = await this.db
      .select()
      .from(collections)
      .where(
        and(eq(collections.id, collectionId), eq(collections.userId, userId)),
      )
      .limit(1);
    if (!row) throw new NotFoundException('Collection not found');
    return row;
  }

  // ---- Saved (bookmarks) -------------------------------------------------

  /** All saved recipes, newest save first; hides ones that became private. */
  async listSaved(userId: string) {
    const rows = await this.db
      .select({ recipe: recipes })
      .from(savedRecipes)
      .innerJoin(recipes, eq(savedRecipes.recipeId, recipes.id))
      .where(and(eq(savedRecipes.userId, userId), this.visibleTo(userId)))
      .orderBy(desc(savedRecipes.createdAt))
      .limit(200);
    return this.recipesService.toCards(rows.map((r) => r.recipe));
  }

  async listSavedIds(userId: string) {
    const rows = await this.db
      .select({ recipeId: savedRecipes.recipeId })
      .from(savedRecipes)
      .where(eq(savedRecipes.userId, userId));
    return rows.map((r) => r.recipeId);
  }

  /** Whether the user saved this recipe, and which of their collections hold it. */
  async getState(recipeId: string, userId: string) {
    const [[saved], inCollections] = await Promise.all([
      this.db
        .select({ recipeId: savedRecipes.recipeId })
        .from(savedRecipes)
        .where(
          and(
            eq(savedRecipes.userId, userId),
            eq(savedRecipes.recipeId, recipeId),
          ),
        )
        .limit(1),
      this.db
        .select({ id: collectionRecipes.collectionId })
        .from(collectionRecipes)
        .innerJoin(
          collections,
          eq(collectionRecipes.collectionId, collections.id),
        )
        .where(
          and(
            eq(collections.userId, userId),
            eq(collectionRecipes.recipeId, recipeId),
          ),
        ),
    ]);
    return { saved: !!saved, collectionIds: inCollections.map((c) => c.id) };
  }

  async save(recipeId: string, userId: string) {
    await this.assertRecipeVisible(recipeId, userId);
    await this.db
      .insert(savedRecipes)
      .values({ userId, recipeId })
      .onConflictDoNothing();
    return { saved: true };
  }

  /** Unsaving also removes the recipe from all of the user's collections. */
  async unsave(recipeId: string, userId: string) {
    const ownCollectionIds = this.db
      .select({ id: collections.id })
      .from(collections)
      .where(eq(collections.userId, userId));

    await this.db.transaction(async (tx) => {
      await tx
        .delete(collectionRecipes)
        .where(
          and(
            eq(collectionRecipes.recipeId, recipeId),
            inArray(collectionRecipes.collectionId, ownCollectionIds),
          ),
        );
      await tx
        .delete(savedRecipes)
        .where(
          and(
            eq(savedRecipes.userId, userId),
            eq(savedRecipes.recipeId, recipeId),
          ),
        );
    });
    return { saved: false };
  }

  // ---- Collections -------------------------------------------------------

  /** The user's collections with recipe counts and a cover image. */
  async listCollections(userId: string) {
    const rows = await this.db
      .select({
        id: collections.id,
        name: collections.name,
        createdAt: collections.createdAt,
        recipeCount: count(collectionRecipes.recipeId),
      })
      .from(collections)
      .leftJoin(
        collectionRecipes,
        eq(collectionRecipes.collectionId, collections.id),
      )
      .where(eq(collections.userId, userId))
      .groupBy(collections.id)
      .orderBy(desc(collections.createdAt));

    // Cover = image of the most recently added recipe in each collection.
    const images = rows.length
      ? await this.db
          .select({
            collectionId: collectionRecipes.collectionId,
            url: media.url,
          })
          .from(collectionRecipes)
          .innerJoin(
            media,
            and(
              eq(media.recipeId, collectionRecipes.recipeId),
              eq(media.type, 'image'),
            ),
          )
          .where(
            inArray(
              collectionRecipes.collectionId,
              rows.map((r) => r.id),
            ),
          )
          .orderBy(desc(collectionRecipes.addedAt), desc(media.createdAt))
      : [];
    const coverById = new Map<string, string>();
    for (const img of images) {
      if (!coverById.has(img.collectionId)) {
        coverById.set(img.collectionId, img.url);
      }
    }

    return rows.map((r) => ({
      ...r,
      coverImageUrl: coverById.get(r.id) ?? null,
    }));
  }

  async createCollection(userId: string, name: string) {
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(collections)
      .where(eq(collections.userId, userId));
    if (total >= MAX_COLLECTIONS_PER_USER) {
      throw new ConflictException(
        `You can have up to ${MAX_COLLECTIONS_PER_USER} collections`,
      );
    }
    const [created] = await this.db
      .insert(collections)
      .values({ userId, name })
      .returning();
    return { ...created, recipeCount: 0, coverImageUrl: null };
  }

  async renameCollection(collectionId: string, userId: string, name: string) {
    await this.getOwnCollection(collectionId, userId);
    const [updated] = await this.db
      .update(collections)
      .set({ name })
      .where(eq(collections.id, collectionId))
      .returning();
    return updated;
  }

  /** Deletes the collection only — recipes stay in Saved. */
  async deleteCollection(collectionId: string, userId: string) {
    await this.getOwnCollection(collectionId, userId);
    await this.db.delete(collections).where(eq(collections.id, collectionId));
    return { success: true };
  }

  async getCollection(collectionId: string, userId: string) {
    const collection = await this.getOwnCollection(collectionId, userId);
    const rows = await this.db
      .select({ recipe: recipes })
      .from(collectionRecipes)
      .innerJoin(recipes, eq(collectionRecipes.recipeId, recipes.id))
      .where(
        and(
          eq(collectionRecipes.collectionId, collectionId),
          this.visibleTo(userId),
        ),
      )
      .orderBy(desc(collectionRecipes.addedAt));
    return {
      ...collection,
      recipes: await this.recipesService.toCards(rows.map((r) => r.recipe)),
    };
  }

  /** Adding to a collection also saves the recipe. */
  async addToCollection(
    collectionId: string,
    recipeId: string,
    userId: string,
  ) {
    await this.getOwnCollection(collectionId, userId);
    await this.assertRecipeVisible(recipeId, userId);
    await this.db.transaction(async (tx) => {
      await tx
        .insert(savedRecipes)
        .values({ userId, recipeId })
        .onConflictDoNothing();
      await tx
        .insert(collectionRecipes)
        .values({ collectionId, recipeId })
        .onConflictDoNothing();
    });
    return { success: true };
  }

  async removeFromCollection(
    collectionId: string,
    recipeId: string,
    userId: string,
  ) {
    await this.getOwnCollection(collectionId, userId);
    await this.db
      .delete(collectionRecipes)
      .where(
        and(
          eq(collectionRecipes.collectionId, collectionId),
          eq(collectionRecipes.recipeId, recipeId),
        ),
      );
    return { success: true };
  }
}
