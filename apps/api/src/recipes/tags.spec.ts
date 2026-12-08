import { normalizeTag, normalizeTags, planTagChanges } from './tags';

describe('normalizeTag', () => {
  it.each([
    ['Vegan', 'vegan'],
    ['  South   Indian ', 'south indian'],
    ['#Breakfast', 'breakfast'],
    ['சைவம்', 'சைவம்'],
    ['   ', ''],
  ])('%p -> %p', (input, expected) => {
    expect(normalizeTag(input)).toBe(expected);
  });
});

describe('normalizeTags', () => {
  it('drops empties and duplicates, keeping first-seen order', () => {
    expect(
      normalizeTags(['Vegan', 'quick', ' vegan', '', '#Quick', 'Dinner']),
    ).toEqual(['vegan', 'quick', 'dinner']);
  });
});

describe('aliases', () => {
  it('merges synonyms after cleaning', () => {
    expect(normalizeTag('Veg')).toBe('vegetarian');
    expect(normalizeTag(' Non  Veg ')).toBe('non-veg');
    expect(normalizeTags(['vegetarian', 'veg', 'Desserts', 'dessert'])).toEqual(
      ['vegetarian', 'dessert'],
    );
  });
});

describe('planTagChanges', () => {
  it('lists only rows whose tags would change', () => {
    const changes = planTagChanges([
      { id: '1', title: 'Clean', tags: ['vegan', 'quick'] },
      { id: '2', title: 'Messy', tags: ['Vegan', ' quick meals', 'vegan'] },
      { id: '3', title: 'None', tags: null },
    ]);
    expect(changes).toEqual([
      {
        id: '2',
        title: 'Messy',
        before: ['Vegan', ' quick meals', 'vegan'],
        after: ['vegan', 'quick'],
      },
    ]);
  });
});
