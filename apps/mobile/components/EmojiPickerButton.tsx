import { useState } from "react";
import { Pressable, View } from "react-native";
import { REACTION_EMOJIS } from "@/components/EmojiReactions";
import { Icon } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";

/** Inserts an emoji into a text field. Renders the icon toggle and, when open, a row of emoji. */
export function EmojiPickerButton({ onSelect }: { onSelect: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel="Insert emoji"
        accessibilityState={{ expanded: open }}
        hitSlop={6}
        className="h-9 w-9 items-center justify-center rounded-full"
      >
        <Icon name="happy-outline" size={20} color={open ? "primary" : "muted"} />
      </Pressable>

      {open && (
        <View className="absolute bottom-11 right-0 z-10 flex-row rounded-full bg-elevated px-1.5 py-1 shadow-md shadow-black/15">
          {REACTION_EMOJIS.map((emoji) => (
            <Pressable
              key={emoji}
              accessibilityRole="button"
              accessibilityLabel={`Insert ${emoji}`}
              onPress={() => {
                onSelect(emoji);
                setOpen(false);
              }}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <Text variant="raw" tone="none" className="text-[22px] leading-[28px]">
                {emoji}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
