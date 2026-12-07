import { useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { EmojiPickerButton } from "@/components/EmojiPickerButton";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";

/** Avatar + growing text field + emoji + send. Used for comments and replies. */
export function CommentComposer({
  onSubmit,
  placeholder = "Share a tip or a thought…",
  avatar,
  autoFocus,
  compact = false,
}: {
  /** Resolve true to clear the field. */
  onSubmit: (text: string) => Promise<boolean | void>;
  placeholder?: string;
  avatar?: { uri?: string | null; name?: string | null };
  autoFocus?: boolean;
  compact?: boolean;
}) {
  const colors = useColors();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const canSend = text.trim().length > 0 && !sending;

  async function send() {
    if (!canSend) return;
    setSending(true);
    try {
      const ok = await onSubmit(text.trim());
      if (ok !== false) setText("");
    } finally {
      setSending(false);
    }
  }

  return (
    <View className="flex-row items-end gap-2.5">
      {avatar && !compact ? <Avatar uri={avatar.uri} name={avatar.name} size="sm" className="mb-1.5" /> : null}
      <View className={cn("flex-1 flex-row items-end rounded-[22px] border border-line bg-surface pl-4 pr-1.5", compact ? "py-1" : "py-1.5")}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          multiline
          autoFocus={autoFocus}
          maxLength={2000}
          accessibilityLabel={placeholder}
          maxFontSizeMultiplier={1.5}
          className="max-h-32 min-h-[36px] flex-1 py-2 font-sans text-[15px] leading-[20px] text-ink"
          style={{ textAlignVertical: "center" }}
        />
        <EmojiPickerButton onSelect={(emoji) => setText((prev) => prev + emoji)} />
        <Pressable
          onPress={send}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Post"
          className={cn("mb-0.5 ml-0.5 h-9 w-9 items-center justify-center rounded-full", canSend ? "bg-primary" : "bg-sunken")}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Icon name="arrow-up" size={18} color={canSend ? colors.onPrimary : colors.muted} />
          )}
        </Pressable>
      </View>
    </View>
  );
}
