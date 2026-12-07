import { useState } from "react";
import { Pressable, View } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { Icon } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import type { ReactionSummary } from "@/lib/api";

export const REACTION_EMOJIS = ["❤️", "😋", "🔥", "👏", "😍", "🤤"] as const;

/** Reaction pills (user content, so emoji are the point here) plus an add-reaction picker. */
export function EmojiReactions({
  reactions,
  onToggle,
  className,
}: {
  reactions: ReactionSummary[];
  onToggle: (emoji: string, reactedByViewer: boolean) => void;
  className?: string;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <View className={cn("mt-2", className)}>
      <View className="flex-row flex-wrap items-center gap-1.5">
        {reactions
          .filter((r) => r.count > 0)
          .map((r) => (
            <Pressable
              key={r.emoji}
              onPress={() => onToggle(r.emoji, r.reactedByViewer)}
              accessibilityRole="button"
              accessibilityState={{ selected: r.reactedByViewer }}
              accessibilityLabel={`${r.emoji} ${r.count}${r.reactedByViewer ? ", you reacted" : ""}`}
              className={cn(
                "h-8 flex-row items-center gap-1 rounded-full px-2.5",
                r.reactedByViewer ? "border border-primary bg-primary-soft" : "bg-sunken"
              )}
            >
              <Text variant="raw" tone="none" className="text-[13px] leading-[17px]">
                {r.emoji}
              </Text>
              <Text variant="caption" tone={r.reactedByViewer ? "primary" : "soft"}>
                {String(r.count)}
              </Text>
            </Pressable>
          ))}

        <Pressable
          onPress={() => setPickerOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel="Add a reaction"
          accessibilityState={{ expanded: pickerOpen }}
          hitSlop={4}
          className={cn("h-8 w-10 items-center justify-center rounded-full", pickerOpen ? "bg-primary-soft" : "bg-sunken")}
        >
          <Icon name="happy-outline" size={17} color={pickerOpen ? "primary" : "muted"} />
        </Pressable>
      </View>

      {pickerOpen && (
        <AnimatedView
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(120)}
          className="mt-2 flex-row self-start rounded-full bg-elevated px-1.5 py-1 shadow-md shadow-black/10"
        >
          {REACTION_EMOJIS.map((emoji) => {
            const existing = reactions.find((r) => r.emoji === emoji);
            return (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={`React ${emoji}`}
                onPress={() => {
                  onToggle(emoji, existing?.reactedByViewer ?? false);
                  setPickerOpen(false);
                }}
                className={cn("h-10 w-10 items-center justify-center rounded-full", existing?.reactedByViewer && "bg-primary-soft")}
              >
                <Text variant="raw" tone="none" className="text-[22px] leading-[28px]">
                  {emoji}
                </Text>
              </Pressable>
            );
          })}
        </AnimatedView>
      )}
    </View>
  );
}
