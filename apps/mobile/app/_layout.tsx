import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PushNotifications } from "@/components/PushNotifications";
import { StatusView } from "@/components/StatusView";
import { DialogHost } from "@/components/ui/Dialog";
import "@/components/ui/animated";
import { AuthProvider } from "@/lib/auth-context";
import { CreateRecipeProvider } from "@/lib/create-recipe-context";
import { ModerationProvider } from "@/lib/moderation-context";
import { appFonts } from "@/lib/fonts";
import { SavedProvider } from "@/lib/saved-context";
import { ThemeProvider, useTheme } from "@/lib/theme-context";
import { ToastProvider } from "@/lib/toast-context";
import "../global.css";

SplashScreen.preventAutoHideAsync().catch(() => {});

/** App-wide status bar: dark icons on the light theme, light icons on dark. */
function ThemedStatusBar() {
  const { theme } = useTheme();
  return <StatusBar style={theme === "dark" ? "light" : "dark"} />;
}

function ThemedStack() {
  const { colors } = useTheme();

  return (
    <>
      <ThemedStatusBar />
      <Stack
        screenOptions={{
          headerTintColor: colors.ink,
          headerTitleStyle: { color: colors.ink, fontFamily: "Manrope_700Bold", fontSize: 16 },
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/signup" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/forgot-password" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/reset-password" options={{ headerShown: false }} />
        <Stack.Screen name="verify-email" options={{ headerShown: false }} />
        <Stack.Screen name="recipes/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen
          name="recipes/[id]/cook"
          options={{ headerShown: false, presentation: "fullScreenModal", animation: "slide_from_bottom" }}
        />
        <Stack.Screen name="recipes/[id]/edit" options={{ title: "Edit recipe" }} />
        <Stack.Screen name="recipes/match" options={{ title: "" }} />
        <Stack.Screen name="grocery/index" options={{ title: "" }} />
        <Stack.Screen name="grocery/[listId]" options={{ title: "" }} />
        <Stack.Screen name="notifications" options={{ title: "" }} />
        <Stack.Screen name="my-recipes" options={{ title: "" }} />
        <Stack.Screen name="edit-profile" options={{ title: "Edit profile", presentation: "modal" }} />
        <Stack.Screen name="delete-account" options={{ title: "Delete account" }} />
        <Stack.Screen name="blocked-users" options={{ title: "Blocked people" }} />
        <Stack.Screen name="notification-settings" options={{ title: "Notifications" }} />
        <Stack.Screen name="users/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="create/preview" options={{ title: "Review" }} />
        <Stack.Screen name="create/details" options={{ title: "Publish" }} />
      </Stack>
    </>
  );
}

/**
 * Catches render crashes anywhere in the app. It replaces the root layout, so
 * it renders outside the app's providers — keep it self-contained.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  if (__DEV__) console.error(error);
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedStatusBar />
        <View className="flex-1 bg-background">
          <StatusView
            icon="cloud-offline-outline"
            title="Something went wrong"
            description="CookRoots hit an unexpected problem. Please try again."
            actions={[{ label: "Try again", onPress: retry, icon: "refresh" }]}
          />
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // Keep the native splash up until fonts are ready (no flash of system type).
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <SavedProvider>
            <CreateRecipeProvider>
              <ToastProvider>
                <ModerationProvider>
                  <ThemedStack />
                  <PushNotifications />
                  <DialogHost />
                </ModerationProvider>
              </ToastProvider>
            </CreateRecipeProvider>
          </SavedProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
