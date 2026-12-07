import { Image, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { hashString, initials } from "@/lib/format";
import { sizedImage } from "@/lib/images";

const SIZES = {
  xxs: { box: "h-5 w-5", text: "text-[9px]", preset: "avatar" },
  xs: { box: "h-7 w-7", text: "text-[11px]", preset: "avatar" },
  sm: { box: "h-9 w-9", text: "text-[13px]", preset: "avatar" },
  md: { box: "h-11 w-11", text: "text-[15px]", preset: "avatar" },
  lg: { box: "h-16 w-16", text: "text-[22px]", preset: "avatarLarge" },
  xl: { box: "h-24 w-24", text: "text-[32px]", preset: "avatarLarge" },
} as const;

/** Earthy fallback tones so initials avatars feel part of the palette. */
const FALLBACKS = [
  "bg-primary-soft text-primary",
  "bg-secondary-soft text-secondary",
  "bg-accent-soft text-on-accent",
  "bg-sunken text-ink-soft",
];

export function Avatar({
  uri,
  name,
  size = "sm",
  ring = false,
  className,
}: {
  uri?: string | null;
  name?: string | null;
  size?: keyof typeof SIZES;
  /** Cream ring, for avatars that overlap imagery or colour bands. */
  ring?: boolean;
  className?: string;
}) {
  const s = SIZES[size];
  const [bg, fg] = FALLBACKS[hashString(name ?? "?") % FALLBACKS.length].split(" ");
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      className={cn(
        "items-center justify-center overflow-hidden rounded-full",
        s.box,
        uri ? "bg-sunken" : bg,
        ring && "border-[3px] border-background",
        className
      )}
    >
      {uri ? (
        <Image source={{ uri: sizedImage(uri, s.preset) }} className="h-full w-full" resizeMode="cover" />
      ) : (
        <Text variant="raw" className={cn("font-serif", s.text, fg)} tone="none">
          {initials(name)}
        </Text>
      )}
    </View>
  );
}
