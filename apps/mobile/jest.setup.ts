/**
 * Test environment for the mobile app (jest-expo preset).
 * Native-only modules are replaced with their official mocks or no-ops.
 */
// The API client requires a base URL at import time; tests never reach it.
process.env.EXPO_PUBLIC_API_URL ??= "http://api.test/api";

import mockSafeAreaContext from "react-native-safe-area-context/jest/mock";

jest.mock("react-native-safe-area-context", () => mockSafeAreaContext);
jest.mock("react-native-worklets", () => require("react-native-worklets/src/mock"));
// Reanimated's own mock, plus hooks it doesn't cover.
jest.mock("react-native-reanimated", () => ({
  ...require("react-native-reanimated/mock"),
  useReducedMotion: () => false,
}));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
