import { routeForNotification } from "@/lib/push";

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  AndroidImportance: { HIGH: 4 },
}));

describe("routeForNotification", () => {
  it("opens the recipe a notification is about", () => {
    expect(routeForNotification({ type: "comment", recipeId: "abc" })).toBe("/recipes/abc");
  });

  it("opens comment and reply notifications at the comments", () => {
    expect(routeForNotification({ type: "comment", recipeId: "abc", focus: "comments" })).toBe("/recipes/abc?focus=comments");
    expect(routeForNotification({ type: "like", recipeId: "abc", focus: "other" })).toBe("/recipes/abc");
  });

  it("falls back to the Notifications screen", () => {
    expect(routeForNotification({ type: "like" })).toBe("/notifications");
    expect(routeForNotification(undefined)).toBe("/notifications");
    expect(routeForNotification({ recipeId: 42 })).toBe("/notifications");
  });
});
