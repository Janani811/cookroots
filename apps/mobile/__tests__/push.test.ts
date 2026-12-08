import { routeForNotification } from "@/lib/push";

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  AndroidImportance: { HIGH: 4 },
}));

describe("routeForNotification", () => {
  it("opens the recipe a notification is about", () => {
    expect(routeForNotification({ type: "comment", recipeId: "abc" })).toBe("/recipes/abc");
  });

  it("falls back to the Notifications screen", () => {
    expect(routeForNotification({ type: "like" })).toBe("/notifications");
    expect(routeForNotification(undefined)).toBe("/notifications");
    expect(routeForNotification({ recipeId: 42 })).toBe("/notifications");
  });
});
