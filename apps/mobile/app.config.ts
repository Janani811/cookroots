import { existsSync } from "fs";
import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Extends app.json. Only adds the Firebase config file (google-services.json),
 * which is git-ignored and therefore never part of an EAS build's copy of the
 * project:
 *  - EAS builds (cloud or --local): the GOOGLE_SERVICES_JSON secret file
 *    variable on EAS holds the file; EAS sets the variable to its path.
 *  - Local runs (npx expo run:android): ./google-services.json if present.
 * Without either, the app builds without Firebase (no push notifications).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const localFile = "./google-services.json";
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ?? (existsSync(localFile) ? localFile : undefined);

  return {
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  };
};
