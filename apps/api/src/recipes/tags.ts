/**
 * Canonical tag form, so "Vegan", " vegan " and "#vegan" are one tag for
 * counting, filtering and search. Lowercase is the stored form; the app
 * title-cases tags for display. Non-Latin scripts pass through unchanged
 * (toLowerCase is a no-op for them).
 */
/**
 * Synonyms merged into one canonical tag (keys and values in normalised form).
 * Editorial: add or remove pairs here; both new recipes and the one-off
 * `npm run tags:normalize` script use this list.
 */
export const TAG_ALIASES: Readonly<Record<string, string>> = {
  veg: 'vegetarian',
  'non veg': 'non-veg',
  nonveg: 'non-veg',
  'non vegetarian': 'non-veg',
  'non-vegetarian': 'non-veg',
  'gluten free': 'gluten-free',
  'dairy free': 'dairy-free',
  desserts: 'dessert',
  snacks: 'snack',
  curries: 'curry',
  soups: 'soup',
  salads: 'salad',
  drinks: 'drink',
  mains: 'main course',
  'main dish': 'main course',
  'quick meal': 'quick',
  'quick meals': 'quick',
};

export function normalizeTag(raw: string): string {
  const cleaned = raw
    .normalize('NFC')
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return TAG_ALIASES[cleaned] ?? cleaned;
}

/** Normalises, drops empties and de-duplicates, keeping first-seen order. */
export function normalizeTags(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of raw) {
    const tag = normalizeTag(value);
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      out.push(tag);
    }
  }
  return out;
}

export type TagRow = { id: string; title: string; tags: string[] | null };
export type TagChange = {
  id: string;
  title: string;
  before: string[];
  after: string[];
};

/** Rows whose stored tags differ from their normalised form (for the cleanup script). */
export function planTagChanges(rows: readonly TagRow[]): TagChange[] {
  const changes: TagChange[] = [];
  for (const row of rows) {
    const before = row.tags ?? [];
    const after = normalizeTags(before);
    if (
      after.length !== before.length ||
      after.some((t, i) => t !== before[i])
    ) {
      changes.push({ id: row.id, title: row.title, before, after });
    }
  }
  return changes;
}

/** class-transformer hook for DTO fields: arrays of strings in, canonical tags out. */
export function transformTags({ value }: { value: unknown }): unknown {
  return Array.isArray(value) && value.every((v) => typeof v === 'string')
    ? normalizeTags(value)
    : value;
}

/** class-transformer hook for a single tag (the `tag` filter). */
export function transformTag({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? normalizeTag(value) : value;
}
