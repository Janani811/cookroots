/** What a push says for each notification type (mirrors the app's Notifications screen). */
export type PushNotificationType =
  | 'like'
  | 'comment'
  | 'reply'
  | 'rating'
  | 'tried';

/** Expo push tokens look like ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]. */
export function isExpoPushToken(token: string): boolean {
  return /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token);
}

export function buildPushMessage(params: {
  type: PushNotificationType;
  actorName: string | null;
  recipeTitle: string | null;
  data?: string | null;
}): { title: string; body: string } {
  const who = params.actorName?.trim() || 'A cook';
  const recipe = params.recipeTitle ? `"${params.recipeTitle}"` : 'your recipe';
  const snippet = params.data?.trim();

  switch (params.type) {
    case 'like':
      return { title: `${who} liked your recipe`, body: recipe };
    case 'comment':
      return {
        title: `${who} commented on ${recipe}`,
        body: snippet || 'Tap to read it.',
      };
    case 'reply':
      return {
        title: `${who} replied to your comment`,
        body: snippet || `On ${recipe}`,
      };
    case 'rating':
      return {
        title: `${who} rated ${recipe}`,
        body: snippet ? `${snippet} out of 5 stars` : 'Tap to see the rating.',
      };
    case 'tried':
      return {
        title: `${who} made ${recipe}`,
        body: 'See their photo and notes.',
      };
  }
}
