import { buildPushMessage, isExpoPushToken } from './push-message';

describe('push messages', () => {
  it('names the cook and the recipe', () => {
    expect(
      buildPushMessage({
        type: 'like',
        actorName: 'Priya',
        recipeTitle: 'Rasam',
      }),
    ).toEqual({
      title: 'Priya liked your recipe',
      body: '"Rasam"',
    });
  });

  it('uses the comment text as the body', () => {
    expect(
      buildPushMessage({
        type: 'comment',
        actorName: 'Priya',
        recipeTitle: 'Rasam',
        data: 'Lovely!',
      }).body,
    ).toBe('Lovely!');
  });

  it('falls back when names are missing', () => {
    expect(
      buildPushMessage({
        type: 'rating',
        actorName: null,
        recipeTitle: null,
        data: '5',
      }),
    ).toEqual({
      title: 'A cook rated your recipe',
      body: '5 out of 5 stars',
    });
  });

  it('recognises Expo push tokens only', () => {
    expect(isExpoPushToken('ExponentPushToken[abc123]')).toBe(true);
    expect(isExpoPushToken('ExpoPushToken[abc123]')).toBe(true);
    expect(isExpoPushToken('not-a-token')).toBe(false);
  });
});
