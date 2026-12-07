import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Icon, type IconName } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { sizedImage } from "@/lib/images";
import type { PublicUser } from "@/lib/types";

export type ProfileStat = { label: string; value: string };

export function LinkChip({ icon, label, url }: { icon: IconName; label: string; url: string }) {
  return (
    <Pressable
      onPress={() => Linking.openURL(url).catch(() => {})}
      accessibilityRole="link"
      className="flex-row items-center gap-1.5 rounded-full bg-sunken px-3 py-1.5 active:opacity-70"
    >
      <Icon name={icon} size={14} color="inkSoft" />
      <Text variant="caption" tone="soft" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Forest cover band, overlapping avatar, name, bio, links, dietary badges and stats. */
export function ProfileHeader({
  profile,
  stats,
  actions,
  topLeft,
  topRight,
  coverImageUrl,
}: {
  profile: PublicUser;
  /** Photo for the cover band (e.g. the cook's most-loved recipe); forest gradient alone when absent. */
  coverImageUrl?: string | null;
  stats: ProfileStat[];
  /** Buttons under the bio (Edit profile, etc.). */
  actions?: ReactNode;
  /** Element in the cover's top-left corner (e.g. back button). */
  topLeft?: ReactNode;
  /** Element in the cover's top-right corner (e.g. share or settings). */
  topRight?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const website = profile.website?.trim();
  const websiteUrl = website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : null;
  const instagram = profile.instagram?.trim().replace(/^@/, "");

  return (
    <View>
      <View style={{ height: (coverImageUrl ? 176 : 132) + insets.top }} className="overflow-hidden bg-forest">
        {coverImageUrl ? (
          <>
            <Image
              source={{ uri: sizedImage(coverImageUrl, "hero") }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              accessible={false}
            />
            <LinearGradient
              colors={["rgba(14,25,18,0.55)", "rgba(21,37,28,0.35)", "rgba(21,37,28,0.75)"]}
              locations={[0, 0.45, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : (
          <>
            <LinearGradient colors={["#103B28", "#174D32", "#2C6544"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
            <View className="absolute -right-12 -top-8 h-48 w-48 rounded-full bg-white/5" />
            <View className="absolute -bottom-20 left-16 h-40 w-40 rounded-full bg-saffron/10" />
          </>
        )}
        <View className="absolute left-4" style={{ top: insets.top + 8 }}>
          {topLeft ?? (
            <IconButton
              icon="chevron-back"
              variant="overlay"
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
              accessibilityLabel="Go back"
            />
          )}
        </View>
        {topRight ? (
          <View className="absolute right-4" style={{ top: insets.top + 8 }}>
            {topRight}
          </View>
        ) : null}
      </View>

      <View className="px-5">
        <View className="-mt-12">
          <Avatar uri={profile.profileImage} name={profile.name} size="xl" ring />
        </View>
        <Text variant="title" className="mt-3">
          {profile.name || "CookRoots cook"}
        </Text>
        {profile.location ? (
          <View className="mt-1 flex-row items-center gap-1">
            <Icon name="location-outline" size={14} color="muted" />
            <Text variant="bodySm" tone="muted">
              {profile.location}
            </Text>
          </View>
        ) : null}
        {profile.bio ? (
          <Text variant="body" tone="soft" className="mt-3">
            {profile.bio}
          </Text>
        ) : null}

        {websiteUrl || instagram ? (
          <View className="mt-3 flex-row flex-wrap gap-2">
            {websiteUrl ? <LinkChip icon="globe-outline" label={website!.replace(/^https?:\/\//i, "")} url={websiteUrl} /> : null}
            {instagram ? <LinkChip icon="logo-instagram" label={`@${instagram}`} url={`https://instagram.com/${instagram}`} /> : null}
          </View>
        ) : null}

        {profile.dietaryPreferences?.length ? (
          <View className="mt-3 flex-row flex-wrap gap-2">
            {profile.dietaryPreferences.map((pref) => (
              <Badge key={pref} tone="success" icon="leaf">
                {pref}
              </Badge>
            ))}
          </View>
        ) : null}

        {actions ? <View className="mt-5 flex-row gap-2.5">{actions}</View> : null}

        {stats.length ? (
          <View className="mt-6 flex-row rounded-card bg-surface py-4">
            {stats.map((s, i) => (
              <View
                key={s.label}
                className={cn("flex-1 items-center", i > 0 && "border-l border-line")}
                accessible
                accessibilityLabel={`${s.label}: ${s.value}`}
              >
                <Text variant="raw" className="font-serif text-[24px] leading-[30px]">
                  {s.value}
                </Text>
                <Text variant="caption" tone="muted">
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}
