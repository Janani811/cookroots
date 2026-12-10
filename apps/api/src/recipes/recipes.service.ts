import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import {
  and,
  eq,
  ilike,
  ingredients,
  media,
  or,
  recipeBadges,
  recipeComments,
  recipeLikes,
  recipeNutrition,
  recipeRatings,
  recipeSummaries,
  recipeTranslations,
  recipes,
  sql,
  steps,
  triedPosts,
  users,
  type Database,
} from '@repo/db';
import { count, desc, inArray, type SQL } from 'drizzle-orm';
import type { HealthBadge, StructuredRecipe } from '@repo/types';
import { notBlockedBy } from '../moderation/blocks';
import { DATABASE } from '../db/database.constants';
import { AiService } from '../ai/ai.service';
import type { CreateRecipeDto, UpdateRecipeDto } from './dto/recipes.dto';

type RecipeRow = typeof recipes.$inferSelect;

/** Split a search box value into up to 5 distinct words. */
function searchTerms(input?: string): string[] {
  if (!input) return [];
  const words = input.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return [...new Set(words)].slice(0, 5);
}

/** Make user input literal inside ILIKE (so "50%" doesn't act as a wildcard). */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}
type IngredientRow = typeof ingredients.$inferSelect;

const MEAT_EGG_KEYWORDS = [
  'chicken',
  'mutton',
  'beef',
  'pork',
  'bacon',
  'ham',
  'meat',
  'fish',
  'prawn',
  'shrimp',
  'crab',
  'squid',
  'octopus',
  'anchovy',
  'lamb',
  'turkey',
  'duck',
  'goat',
  'venison',
  'egg',
  'eggs',
  'non-veg',
  'nonveg',
];

function recipeText(recipe: StructuredRecipe): string {
  const ingredientNames =
    recipe.ingredients?.map((i) => i.name).join(' ') ?? '';
  const tags = recipe.tags?.join(' ') ?? '';
  return `${ingredientNames} ${tags}`.toLowerCase();
}

function containsMeatOrEgg(recipe: StructuredRecipe): boolean {
  const text = recipeText(recipe);
  return MEAT_EGG_KEYWORDS.some((keyword) =>
    new RegExp(`\\b${keyword}\\b`).test(text),
  );
}

function sanitizeDietaryBadges(
  recipe: StructuredRecipe,
  badges: HealthBadge[],
): HealthBadge[] {
  if (!containsMeatOrEgg(recipe)) return badges;
  return badges.filter((b) => b !== 'vegetarian' && b !== 'vegan');
}

@Injectable()
export class RecipesService {
  private readonly logger = new Logger(RecipesService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly aiService: AiService,
  ) {}

  async create(dto: CreateRecipeDto, userId: string) {
    const [recipe] = await this.db
      .insert(recipes)
      .values({
        title: dto.title,
        description: dto.description,
        rawInput: dto.rawInput,
        createdBy: userId,
        cookingTimeMinutes: dto.cookingTimeMinutes,
        difficulty: dto.difficulty,
        status: dto.status ?? 'published',
        visibility: dto.visibility ?? 'public',
        tags: dto.tags ?? [],
        language: dto.language ?? null,
      })
      .returning();

    if (!recipe) throw new Error('Failed to create recipe');

    if (dto.ingredients.length > 0) {
      await this.db.insert(ingredients).values(
        dto.ingredients.map((item) => ({
          recipeId: recipe.id,
          name: item.name,
          quantity: item.quantity,
        })),
      );
    }

    if (dto.steps.length > 0) {
      await this.db.insert(steps).values(
        dto.steps.map((item) => ({
          recipeId: recipe.id,
          stepNumber: item.stepNumber,
          instructionText: item.instructionText,
          audioUrl: item.audioUrl,
        })),
      );
    }

    if (dto.imageUrl) {
      await this.db
        .insert(media)
        .values({ recipeId: recipe.id, type: 'image', url: dto.imageUrl });
    }

    await this.classifyAndPersistHealth(recipe.id, {
      title: dto.title,
      description: dto.description,
      ingredients: dto.ingredients,
      steps: dto.steps,
      cookingTimeMinutes: dto.cookingTimeMinutes ?? null,
      difficulty: dto.difficulty ?? null,
      tags: dto.tags ?? [],
    });

    return this.findById(recipe.id, userId);
  }

  async findAll(
    filters?: {
      q?: string;
      search?: string;
      tag?: string;
      difficulty?: string;
      createdBy?: string;
      badge?: string;
      maxMinutes?: number;
      page?: number;
      limit?: number;
    },
    viewerUserId?: string,
  ) {
    const conditions = [];
    const isOwnRecipes =
      !!filters?.createdBy && filters.createdBy === viewerUserId;

    if (filters?.createdBy) {
      conditions.push(eq(recipes.createdBy, filters.createdBy));
    }

    if (!isOwnRecipes) {
      conditions.push(eq(recipes.status, 'published'));
      conditions.push(eq(recipes.visibility, 'public'));
    }

    // Recipes by people the viewer blocked never show up in feeds or search.
    if (viewerUserId && !isOwnRecipes) {
      conditions.push(notBlockedBy(viewerUserId, recipes.createdBy));
    }

    // Every word must match somewhere: title, description, a tag, or an
    // ingredient. Trigram (pg_trgm) indexes keep these ILIKEs fast, and work
    // for any script (Tamil, Hindi, ...) and partial words ("panee").
    const terms = searchTerms(filters?.q || filters?.search);
    const relevance: SQL[] = [];
    for (const term of terms) {
      const pattern = `%${escapeLike(term)}%`;
      const inTags = sql`exists (select 1 from unnest(${recipes.tags}) as t(tag) where t.tag ilike ${pattern})`;
      const inIngredients = sql`exists (select 1 from ${ingredients} where ${ingredients.recipeId} = ${recipes.id} and (${ingredients.name} ilike ${pattern} or ${ingredients.normalizedName} ilike ${pattern}))`;
      conditions.push(
        or(
          ilike(recipes.title, pattern),
          ilike(recipes.description, pattern),
          inTags,
          inIngredients,
        ),
      );
      // Rank title hits above tag/ingredient hits above description-only hits.
      relevance.push(
        sql`(case when ${recipes.title} ilike ${pattern} then 3 when ${inTags} or ${inIngredients} then 2 else 1 end)`,
      );
    }

    if (filters?.difficulty) {
      conditions.push(
        eq(
          recipes.difficulty,
          filters.difficulty as 'easy' | 'medium' | 'hard',
        ),
      );
    }

    if (filters?.tag) {
      conditions.push(sql`${filters.tag} = ANY(${recipes.tags})`);
    }

    if (filters?.badge) {
      conditions.push(
        sql`exists (select 1 from ${recipeBadges} where ${recipeBadges.recipeId} = ${recipes.id} and ${recipeBadges.badge} = ${filters.badge})`,
      );
    }

    if (filters?.maxMinutes) {
      conditions.push(
        sql`${recipes.cookingTimeMinutes} is not null and ${recipes.cookingTimeMinutes} > 0 and ${recipes.cookingTimeMinutes} <= ${filters.maxMinutes}`,
      );
    }

    // Bounded default so this can never turn into an unbounded full-table
    // scan. Browse screens page through with `page`/`limit` ("Load more").
    const limit = Math.min(Math.max(filters?.limit ?? 60, 1), 200);
    const page = Math.max(filters?.page ?? 1, 1);
    const offset = (page - 1) * limit;

    const rows = await this.db
      .select()
      .from(recipes)
      .where(and(...conditions))
      // When searching, best matches first. `id` breaks ties so rows with
      // equal createdAt can't repeat or be skipped across pages.
      .orderBy(
        ...(relevance.length
          ? [sql`(${sql.join(relevance, sql` + `)}) desc`]
          : []),
        sql`${recipes.createdAt} desc`,
        sql`${recipes.id} desc`,
      )
      .limit(limit)
      .offset(offset);

    return this.toCards(rows);
  }

  /**
   * Tag usage across every published, public recipe (GET /recipes/tags), most
   * used first. Powers the craving/cuisine categories with exact counts instead
   * of counts sampled from one page of recipes. Tags are grouped exactly as
   * stored, matching the exact-match `tag` filter on GET /recipes. Each tag
   * carries the photo of its newest recipe that has one, as an optional cover.
   */
  async tagStats(limit = 60) {
    const capped = Math.min(Math.max(Math.trunc(limit) || 60, 1), 200);
    const result = await this.db.execute<{
      tag: string;
      count: number;
      cover_id: string | null;
      cover_title: string | null;
      cover_image_url: string | null;
    }>(sql`
      select t.tag,
             count(*)::int as count,
             (array_agg(${recipes.id} order by ${recipes.createdAt} desc) filter (where img.url is not null))[1] as cover_id,
             (array_agg(${recipes.title} order by ${recipes.createdAt} desc) filter (where img.url is not null))[1] as cover_title,
             (array_agg(img.url order by ${recipes.createdAt} desc) filter (where img.url is not null))[1] as cover_image_url
      from ${recipes}
      cross join lateral unnest(${recipes.tags}) as t(tag)
      left join lateral (
        select ${media.url} as url
        from ${media}
        where ${media.recipeId} = ${recipes.id} and ${media.type} = 'image'
        order by ${media.createdAt} desc
        limit 1
      ) img on true
      where ${recipes.status} = 'published'
        and ${recipes.visibility} = 'public'
        and btrim(t.tag) <> ''
      group by t.tag
      order by count desc, t.tag asc
      limit ${capped}
    `);
    return result.rows.map((r) => ({
      tag: r.tag,
      count: Number(r.count),
      cover:
        r.cover_id && r.cover_image_url
          ? {
              id: r.cover_id,
              title: r.cover_title ?? '',
              imageUrl: r.cover_image_url,
            }
          : null,
    }));
  }

  async findById(id: string, viewerUserId?: string) {
    const [recipe] = await this.db
      .select()
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1);

    if (!recipe) throw new NotFoundException('Recipe not found');
    if (recipe.visibility === 'private' && recipe.createdBy !== viewerUserId) {
      throw new NotFoundException('Recipe not found');
    }

    const recipeIngredients = await this.db
      .select()
      .from(ingredients)
      .where(eq(ingredients.recipeId, id));

    const recipeSteps = await this.db
      .select()
      .from(steps)
      .where(eq(steps.recipeId, id))
      .orderBy(steps.stepNumber);

    const [author] = await this.db
      .select({
        id: users.id,
        name: users.name,
        profileImage: users.profileImage,
      })
      .from(users)
      .where(eq(users.id, recipe.createdBy))
      .limit(1);

    const [likesResult] = await this.db
      .select({ count: count() })
      .from(recipeLikes)
      .where(eq(recipeLikes.recipeId, id));

    const [commentsResult] = await this.db
      .select({ count: count() })
      .from(recipeComments)
      .where(eq(recipeComments.recipeId, id));

    const [triedResult] = await this.db
      .select({ count: count() })
      .from(triedPosts)
      .where(eq(triedPosts.recipeId, id));

    let likedByViewer = false;
    if (viewerUserId) {
      const [like] = await this.db
        .select({ id: recipeLikes.id })
        .from(recipeLikes)
        .where(
          and(
            eq(recipeLikes.recipeId, id),
            eq(recipeLikes.userId, viewerUserId),
          ),
        )
        .limit(1);
      likedByViewer = !!like;
    }

    const [ratingStats] = await this.getRatingStats([id]);
    let viewerRating: number | null = null;
    if (viewerUserId) {
      const [mine] = await this.db
        .select({ rating: recipeRatings.rating })
        .from(recipeRatings)
        .where(
          and(
            eq(recipeRatings.recipeId, id),
            eq(recipeRatings.userId, viewerUserId),
          ),
        )
        .limit(1);
      viewerRating = mine?.rating ?? null;
    }

    const { nutrition, badges } = await this.getHealthInfo(id);
    const imageUrl = await this.getImageUrl(id);

    return {
      ...recipe,
      ingredients: recipeIngredients,
      steps: recipeSteps,
      author: author ?? null,
      likesCount: likesResult?.count ?? 0,
      commentsCount: commentsResult?.count ?? 0,
      triedCount: triedResult?.count ?? 0,
      averageRating: ratingStats?.averageRating ?? null,
      ratingsCount: ratingStats?.ratingsCount ?? 0,
      viewerRating,
      likedByViewer,
      nutrition,
      badges,
      imageUrl,
    };
  }

  async translate(id: string, targetLanguage: string, viewerUserId?: string) {
    // Reuses findById so private recipes stay gated to their owner.
    const recipe = await this.findById(id, viewerUserId);

    const [cached] = await this.db
      .select()
      .from(recipeTranslations)
      .where(
        and(
          eq(recipeTranslations.recipeId, id),
          eq(recipeTranslations.language, targetLanguage),
        ),
      )
      .limit(1);

    if (cached) {
      return {
        title: cached.title,
        description: cached.description,
        ingredients: cached.ingredients as { name: string; quantity: string }[],
        steps: cached.steps as {
          stepNumber: number;
          instructionText: string;
        }[],
      };
    }

    const translated = await this.aiService.translateRecipe(
      {
        title: recipe.title,
        description: recipe.description ?? undefined,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        cookingTimeMinutes: recipe.cookingTimeMinutes,
        difficulty: recipe.difficulty,
        tags: recipe.tags ?? [],
      },
      targetLanguage,
    );

    await this.db
      .insert(recipeTranslations)
      .values({
        recipeId: id,
        language: targetLanguage,
        title: translated.title,
        description: translated.description,
        ingredients: translated.ingredients,
        steps: translated.steps,
      })
      .onConflictDoNothing();

    return translated;
  }

  async summarize(id: string, viewerUserId?: string) {
    const recipe = await this.findById(id, viewerUserId);

    try {
      const [cached] = await this.db
        .select()
        .from(recipeSummaries)
        .where(eq(recipeSummaries.recipeId, id))
        .limit(1);

      if (cached) {
        return {
          overview: cached.overview,
          keyIngredients: cached.keyIngredients,
          quickTips: cached.quickTips,
          source: 'cached' as const,
        };
      }
    } catch {
      // Cache table may not exist yet before migration:push; fall through to live summary.
    }

    try {
      const summary = await this.aiService.summarizeRecipe({
        title: recipe.title,
        description: recipe.description ?? undefined,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        cookingTimeMinutes: recipe.cookingTimeMinutes,
        difficulty: recipe.difficulty,
        tags: recipe.tags ?? [],
      });

      try {
        await this.db
          .insert(recipeSummaries)
          .values({
            recipeId: id,
            overview: summary.overview,
            keyIngredients: summary.keyIngredients,
            quickTips: summary.quickTips,
          })
          .onConflictDoUpdate({
            target: recipeSummaries.recipeId,
            set: {
              overview: summary.overview,
              keyIngredients: summary.keyIngredients,
              quickTips: summary.quickTips,
              createdAt: new Date(),
            },
          });
      } catch {
        // Non-fatal if cache table isn't migrated yet.
      }

      return { ...summary, source: 'ai' as const };
    } catch (err) {
      this.logger.warn(
        `Recipe summary AI failed for ${id}, using fallback: ${err instanceof Error ? err.message : err}`,
      );
      const timePart = recipe.cookingTimeMinutes
        ? `Ready in about ${recipe.cookingTimeMinutes} minutes`
        : 'A homemade dish';
      const diffPart = recipe.difficulty ? ` (${recipe.difficulty})` : '';
      const overview = recipe.description?.trim()
        ? `${recipe.description.trim()} ${timePart}${diffPart} with ${recipe.ingredients.length} ingredients across ${recipe.steps.length} steps.`
        : `${recipe.title}: ${timePart.toLowerCase()}${diffPart} using ${recipe.ingredients.length} ingredients across ${recipe.steps.length} steps.`;
      return {
        overview,
        keyIngredients: recipe.ingredients.slice(0, 5).map((i) => i.name),
        quickTips: recipe.steps
          .slice(0, 3)
          .map((s) => s.instructionText.split(/(?<=[.!?])\s+/)[0])
          .filter(Boolean),
        source: 'fallback' as const,
      };
    }
  }

  async update(id: string, userId: string, dto: UpdateRecipeDto) {
    const [recipe] = await this.db
      .select()
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1);

    if (!recipe) throw new NotFoundException('Recipe not found');
    if (recipe.createdBy !== userId) {
      throw new ForbiddenException('Not allowed to edit this recipe');
    }

    await this.db
      .update(recipes)
      .set({
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.cookingTimeMinutes !== undefined && {
          cookingTimeMinutes: dto.cookingTimeMinutes,
        }),
        ...(dto.difficulty !== undefined && { difficulty: dto.difficulty }),
        ...(dto.tags !== undefined && { tags: dto.tags }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.visibility !== undefined && { visibility: dto.visibility }),
        ...(dto.language !== undefined && { language: dto.language }),
        updatedAt: new Date(),
      })
      .where(eq(recipes.id, id));

    if (dto.ingredients) {
      await this.db.delete(ingredients).where(eq(ingredients.recipeId, id));
      if (dto.ingredients.length > 0) {
        await this.db.insert(ingredients).values(
          dto.ingredients.map((item) => ({
            recipeId: id,
            name: item.name,
            quantity: item.quantity,
          })),
        );
      }
    }

    if (dto.steps) {
      await this.db.delete(steps).where(eq(steps.recipeId, id));
      if (dto.steps.length > 0) {
        await this.db.insert(steps).values(
          dto.steps.map((item) => ({
            recipeId: id,
            stepNumber: item.stepNumber,
            instructionText: item.instructionText,
            audioUrl: item.audioUrl,
          })),
        );
      }
    }

    if (dto.imageUrl) {
      await this.db
        .delete(media)
        .where(and(eq(media.recipeId, id), eq(media.type, 'image')));
      await this.db
        .insert(media)
        .values({ recipeId: id, type: 'image', url: dto.imageUrl });
    }

    try {
      await this.db
        .delete(recipeSummaries)
        .where(eq(recipeSummaries.recipeId, id));
    } catch {
      // Ignore if cache table isn't migrated yet.
    }

    const updated = await this.findById(id, userId);

    await this.classifyAndPersistHealth(id, {
      title: updated.title,
      description: updated.description ?? undefined,
      ingredients: updated.ingredients,
      steps: updated.steps,
      cookingTimeMinutes: updated.cookingTimeMinutes,
      difficulty: updated.difficulty,
      tags: updated.tags ?? [],
    });

    return this.findById(id, userId);
  }

  async delete(id: string, userId: string) {
    const [recipe] = await this.db
      .select()
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1);

    if (!recipe) throw new NotFoundException('Recipe not found');
    if (recipe.createdBy !== userId) {
      throw new ForbiddenException('Not allowed to delete this recipe');
    }

    await this.db.delete(recipes).where(eq(recipes.id, id));
    return { deleted: true };
  }

  async matchByIngredients(inputIngredients: string[]) {
    const normalized = inputIngredients.map((i) => i.toLowerCase().trim());
    // Explicit max: findAll()'s own default (60) would silently shrink the
    // pool ingredient-matching scans over. This keeps today's matching
    // quality while still being bounded rather than truly unlimited.
    const allRecipes = await this.findAll({ limit: 200 });

    return Promise.all(
      allRecipes.map(async (recipe: RecipeRow & { likesCount?: number }) => {
        const recipeIngredients = await this.db
          .select()
          .from(ingredients)
          .where(eq(ingredients.recipeId, recipe.id));

        const recipeNames = recipeIngredients.map((i: IngredientRow) =>
          (i.normalizedName ?? i.name).toLowerCase(),
        );

        const matched = normalized.filter((input) =>
          recipeNames.some(
            (name: string) => name.includes(input) || input.includes(name),
          ),
        );

        const missing = recipeNames.filter(
          (name: string) =>
            !normalized.some(
              (input) => name.includes(input) || input.includes(name),
            ),
        );

        const matchType =
          missing.length === 0 && matched.length === recipeNames.length
            ? ('exact' as const)
            : matched.length > 0
              ? ('partial' as const)
              : null;

        if (!matchType) return null;

        return {
          recipeId: recipe.id,
          title: recipe.title,
          matchType,
          matchedIngredients: matched,
          missingIngredients: missing,
        };
      }),
    ).then((results) => results.filter(Boolean));
  }

  /**
   * Recipe rows → the card shape `GET /recipes` returns (also used by Saved).
   *
   * Batched: 7 queries for the whole list (one per related table) instead of
   * 7 per recipe, which made a 24-card page cost ~170 round trips.
   */
  async toCards(rows: RecipeRow[]) {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);

    const [
      ingredientRows,
      stepRows,
      likeCounts,
      commentCounts,
      nutritionRows,
      badgeRows,
      imageRows,
      ratingRows,
      authorRows,
    ] = await Promise.all([
      this.db
        .select()
        .from(ingredients)
        .where(inArray(ingredients.recipeId, ids)),
      this.db
        .select()
        .from(steps)
        .where(inArray(steps.recipeId, ids))
        .orderBy(steps.recipeId, steps.stepNumber),
      this.db
        .select({ recipeId: recipeLikes.recipeId, count: count() })
        .from(recipeLikes)
        .where(inArray(recipeLikes.recipeId, ids))
        .groupBy(recipeLikes.recipeId),
      this.db
        .select({ recipeId: recipeComments.recipeId, count: count() })
        .from(recipeComments)
        .where(inArray(recipeComments.recipeId, ids))
        .groupBy(recipeComments.recipeId),
      this.db
        .select({
          recipeId: recipeNutrition.recipeId,
          calories: recipeNutrition.calories,
          proteinG: recipeNutrition.proteinG,
          carbsG: recipeNutrition.carbsG,
          fatG: recipeNutrition.fatG,
        })
        .from(recipeNutrition)
        .where(inArray(recipeNutrition.recipeId, ids)),
      this.db
        .select({ recipeId: recipeBadges.recipeId, badge: recipeBadges.badge })
        .from(recipeBadges)
        .where(inArray(recipeBadges.recipeId, ids)),
      // Latest image per recipe.
      this.db
        .selectDistinctOn([media.recipeId], {
          recipeId: media.recipeId,
          url: media.url,
        })
        .from(media)
        .where(and(inArray(media.recipeId, ids), eq(media.type, 'image')))
        .orderBy(media.recipeId, desc(media.createdAt)),
      this.getRatingStats(ids),
      // Public author details for list cards (same fields as findById).
      this.db
        .select({
          id: users.id,
          name: users.name,
          profileImage: users.profileImage,
        })
        .from(users)
        .where(inArray(users.id, [...new Set(rows.map((r) => r.createdBy))])),
    ]);

    const ingredientsBy = groupBy(ingredientRows, (r) => r.recipeId);
    const stepsBy = groupBy(stepRows, (r) => r.recipeId);
    const badgesBy = groupBy(badgeRows, (r) => r.recipeId);
    const likesBy = new Map(likeCounts.map((r) => [r.recipeId, r.count]));
    const commentsBy = new Map(commentCounts.map((r) => [r.recipeId, r.count]));
    const nutritionBy = new Map(
      nutritionRows.map(({ recipeId, ...n }) => [recipeId, n]),
    );
    const imageBy = new Map(imageRows.map((r) => [r.recipeId, r.url]));
    const ratingBy = new Map(ratingRows.map((r) => [r.recipeId, r]));
    const authorBy = new Map(authorRows.map((a) => [a.id, a]));

    return rows.map((recipe) => ({
      ...recipe,
      ingredients: ingredientsBy.get(recipe.id) ?? [],
      steps: stepsBy.get(recipe.id) ?? [],
      likesCount: likesBy.get(recipe.id) ?? 0,
      commentsCount: commentsBy.get(recipe.id) ?? 0,
      nutrition: nutritionBy.get(recipe.id) ?? null,
      badges: (badgesBy.get(recipe.id) ?? []).map((b) => b.badge),
      imageUrl: imageBy.get(recipe.id) ?? null,
      averageRating: ratingBy.get(recipe.id)?.averageRating ?? null,
      ratingsCount: ratingBy.get(recipe.id)?.ratingsCount ?? 0,
      author: authorBy.get(recipe.createdBy) ?? null,
    }));
  }

  /**
   * Average star rating (rounded to 1 decimal) and number of ratings per
   * recipe. Recipes with no ratings are simply absent from the result.
   */
  async getRatingStats(recipeIds: string[]) {
    if (recipeIds.length === 0) return [];
    const rows = await this.db
      .select({
        recipeId: recipeRatings.recipeId,
        average: sql<string>`avg(${recipeRatings.rating})`,
        ratingsCount: count(),
      })
      .from(recipeRatings)
      .where(inArray(recipeRatings.recipeId, recipeIds))
      .groupBy(recipeRatings.recipeId);
    return rows.map((r) => ({
      recipeId: r.recipeId,
      // Postgres returns numeric averages as strings.
      averageRating: Math.round(Number(r.average) * 10) / 10,
      ratingsCount: r.ratingsCount,
    }));
  }

  private async getImageUrl(recipeId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ url: media.url })
      .from(media)
      .where(and(eq(media.recipeId, recipeId), eq(media.type, 'image')))
      .orderBy(sql`${media.createdAt} desc`)
      .limit(1);

    return row?.url ?? null;
  }

  private async getHealthInfo(recipeId: string) {
    const [nutritionRow] = await this.db
      .select({
        calories: recipeNutrition.calories,
        proteinG: recipeNutrition.proteinG,
        carbsG: recipeNutrition.carbsG,
        fatG: recipeNutrition.fatG,
      })
      .from(recipeNutrition)
      .where(eq(recipeNutrition.recipeId, recipeId))
      .limit(1);

    const badgeRows = await this.db
      .select({ badge: recipeBadges.badge })
      .from(recipeBadges)
      .where(eq(recipeBadges.recipeId, recipeId));

    return {
      nutrition: nutritionRow ?? null,
      badges: badgeRows.map((row) => row.badge),
    };
  }

  private async classifyAndPersistHealth(
    recipeId: string,
    recipe: StructuredRecipe,
  ) {
    try {
      const classification = await this.aiService.classifyHealth(recipe);
      const badges = sanitizeDietaryBadges(recipe, classification.badges);

      await this.db
        .insert(recipeNutrition)
        .values({ recipeId, ...classification.nutritionEstimate })
        .onConflictDoUpdate({
          target: recipeNutrition.recipeId,
          set: { ...classification.nutritionEstimate },
        });

      await this.db
        .delete(recipeBadges)
        .where(eq(recipeBadges.recipeId, recipeId));

      if (badges.length > 0) {
        await this.db.insert(recipeBadges).values(
          badges.map((badge) => ({
            recipeId,
            badge,
          })),
        );
      }
    } catch (err) {
      this.logger.warn(
        `Health classification failed for recipe ${recipeId}: ${err instanceof Error ? err.message : err}`,
      );
    }
  }
}
