import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";

/** Interactive (or read-only with `disabled`) five-star rating. */
export function StarRating({
  value,
  onChange,
  disabled,
  size = 26,
}: {
  value: number;
  onChange?: (rating: number) => void;
  disabled?: boolean;
  size?: number;
}) {
  const colors = useColors();
  const readOnly = disabled || !onChange;

  return (
    <View
      className="flex-row gap-1"
      accessibilityRole={readOnly ? "text" : "adjustable"}
      accessibilityLabel={`${value || 0} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Pressable
          key={star}
          disabled={readOnly}
          onPress={() => {
            haptics.select();
            onChange?.(star);
          }}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`Rate ${star} star${star === 1 ? "" : "s"}`}
        >
          <Icon name={star <= value ? "star" : "star-outline"} size={size} color={star <= value ? colors.accent : colors.lineStrong} />
        </Pressable>
      ))}
    </View>
  );
}
