import { existsSync } from "fs";
import type { ConfigContext, ExpoConfig } from "expo/config";
import { withGradleProperties, type ConfigPlugin } from "expo/config-plugins";

/**
 * Gradle's JVM memory. The generated android/gradle.properties caps Metaspace
 * at 512 MB, which this app's native modules outgrow ("What went wrong:
 * Metaspace" during `eas build`). Applied on every prebuild, local or EAS.
 */
const GRADLE_JVM_ARGS = "-Xmx4096m -XX:MaxMetaspaceSize=1024m -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8";

const withGradleMemory: ConfigPlugin = (config) =>
  withGradleProperties(config, (mod) => {
    mod.modResults = mod.modResults.filter((item) => !(item.type === "property" && item.key === "org.gradle.jvmargs"));
    mod.modResults.push({ type: "property", key: "org.gradle.jvmargs", value: GRADLE_JVM_ARGS });
    return mod;
  });

/**
 * Extends app.json:
 *  - The Firebase config file (google-services.json), which is git-ignored and
 *    therefore never part of an EAS build's copy of the project:
 *     - EAS builds (cloud or --local): the GOOGLE_SERVICES_JSON secret file
 *       variable on EAS holds the file; EAS sets the variable to its path.
 *     - Local runs (npx expo run:android): ./google-services.json if present.
 *    Without either, the app builds without Firebase (no push notifications).
 *  - More memory for Gradle (see withGradleMemory).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const localFile = "./google-services.json";
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ?? (existsSync(localFile) ? localFile : undefined);

  return withGradleMemory({
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  });
};
