import { router } from "expo-router";
import { View } from "react-native";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Text } from "@/components/ui/Text";

/** Signed-out state for tabs that need an account (Create, Saved, Profile). */
export function AuthGate({
  icon,
  title,
  description,
  perks = [],
}: {
  icon: IconName;
  title: string;
  description: string;
  perks?: { icon: IconName; text: string }[];
}) {
  return (
    <ScreenContainer topInset tabBar contentContainerStyle={{ flexGrow: 1 }}>
      <BrandMark size={36} />
      <View className="flex-1 justify-center py-10">
        <View className="mb-6 h-16 w-16 items-center justify-center rounded-2xl bg-secondary-soft">
          <Icon name={icon} size={30} color="secondary" />
        </View>
        <Text variant="display">{title}</Text>
        <Text variant="bodyLg" tone="soft" className="mt-3">
          {description}
        </Text>
        {perks.length > 0 ? (
          <View className="mt-8 gap-4">
            {perks.map((p) => (
              <View key={p.text} className="flex-row items-center gap-3">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
                  <Icon name={p.icon} size={17} color="primary" />
                </View>
                <Text variant="body" tone="soft" className="flex-1">
                  {p.text}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View className="gap-3">
        <Button size="lg" fullWidth onPress={() => router.push("/(auth)/signup")}>
          Create a free account
        </Button>
        <Button size="lg" variant="outline" fullWidth onPress={() => router.push("/(auth)/login")}>
          I already have an account
        </Button>
      </View>
    </ScreenContainer>
  );
}
