/**
 * One-off cleanup: rewrites existing recipe tags into the canonical form the
 * API now stores (src/recipes/tags.ts: trimmed, lowercased, "#" removed,
 * synonyms merged, duplicates dropped).
 *
 *   npm run tags:normalize            # dry run: lists what would change
 *   npm run tags:normalize -- --apply # writes the changes in one transaction
 *
 * Uses the database configured in apps/api/.env. Safe to re-run: rows that
 * are already clean are left alone.
 */
import { createDb, eq, recipes } from '@repo/db';
import { planTagChanges } from '../src/recipes/tags';

async function main() {
  const apply = process.argv.includes('--apply');
  const db = createDb();
  try {
    const rows = await db
      .select({ id: recipes.id, title: recipes.title, tags: recipes.tags })
      .from(recipes);
    const changes = planTagChanges(rows);

    for (const c of changes) {
      console.log(
        `• ${c.title}\n    before: ${JSON.stringify(c.before)}\n    after:  ${JSON.stringify(c.after)}`,
      );
    }
    console.log(
      `\n${changes.length} of ${rows.length} recipes need tag changes.`,
    );

    if (!changes.length) return;
    if (!apply) {
      console.log(
        'Dry run: nothing written. Re-run with --apply to save these changes.',
      );
      return;
    }
    await db.transaction(async (tx) => {
      for (const c of changes) {
        await tx
          .update(recipes)
          .set({ tags: c.after })
          .where(eq(recipes.id, c.id));
      }
    });
    console.log(`Updated ${changes.length} recipes.`);
  } finally {
    await db.$client.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
