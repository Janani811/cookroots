import { Linking } from "react-native";

/** The CookRoots website (shareable links, legal pages). */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "https://cookroots.vercel.app").trim().replace(/\/+$/, "");

export const PRIVACY_URL = `${WEB_URL}/privacy`;

export function openPrivacyPolicy() {
  Linking.openURL(PRIVACY_URL).catch(() => {});
}
