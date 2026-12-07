import { Text, View } from "react-native";
import { Button } from "@/components/ui/Button";

type Action = { label: string; onPress: () => void; variant?: "primary" | "outline" };

/**
 * Friendly full-area message for "not found", "couldn't load", and empty
 * states, with optional actions (e.g. Try again / Go back).
 */
export function StatusView({
  emoji,
  title,
  description,
  actions = [],
}: {
  emoji: string;
  title: string;
  description?: string;
  actions?: Action[];
}) {
  return (
    <View className="flex-1 items-center justify-center px-8 py-16">
      <View className="mb-5 h-24 w-24 items-center justify-center rounded-full bg-primary-50 dark:bg-primary-900/40">
        <Text className="text-5xl">{emoji}</Text>
      </View>
      <Text className="mb-2 text-center text-xl font-bold text-neutral-900 dark:text-neutral-50">{title}</Text>
      {description ? (
        <Text className="mb-6 text-center text-neutral-500 dark:text-neutral-400">{description}</Text>
      ) : null}
      {actions.length > 0 ? (
        <View className="w-full max-w-xs gap-2">
          {actions.map((a) => (
            <Button key={a.label} variant={a.variant ?? "primary"} onPress={a.onPress}>
              {a.label}
            </Button>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** True when fetch() itself failed (offline, wrong API URL) rather than the API answering. */
export function isNetworkError(err: unknown) {
  return err instanceof Error && /network request failed|failed to fetch/i.test(err.message);
}
