import { useState } from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { pickAndUploadImage } from "@/lib/pick-and-upload-image";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";

/** Photo drop-zone: big tappable placeholder, or the chosen photo with change/remove controls. */
export function ImagePickerField({
  label,
  imageUrl,
  onChange,
  shape = "wide",
  hint = "JPG or PNG, up to 5 MB",
}: {
  label?: string;
  imageUrl: string | null;
  onChange: (url: string | null) => void;
  /** `round` for profile photos. */
  shape?: "wide" | "round";
  hint?: string;
}) {
  const colors = useColors();
  const toast = useToast();
  const [uploading, setUploading] = useState(false);

  async function handlePick() {
    setUploading(true);
    try {
      const url = await pickAndUploadImage();
      if (url) onChange(url);
    } catch (err) {
      toast.fromError(err, "Couldn't upload the photo");
    } finally {
      setUploading(false);
    }
  }

  if (shape === "round") {
    return (
      <View className="items-center">
        <PressableScale onPress={handlePick} disabled={uploading} accessibilityRole="button" accessibilityLabel={imageUrl ? "Change photo" : "Add photo"}>
          <View className="h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-sunken">
            {imageUrl ? <Image source={{ uri: imageUrl }} className="h-full w-full" resizeMode="cover" /> : <Icon name="person" size={44} color="lineStrong" />}
            {uploading ? (
              <View className="absolute inset-0 items-center justify-center bg-black/40">
                <ActivityIndicator color="#FFFFFF" />
              </View>
            ) : null}
          </View>
          <View className="absolute bottom-0 right-0 h-9 w-9 items-center justify-center rounded-full border-[3px] border-background bg-primary">
            <Icon name="camera" size={15} color={colors.onPrimary} />
          </View>
        </PressableScale>
        {imageUrl ? (
          <Pressable onPress={() => onChange(null)} hitSlop={8} className="mt-3" accessibilityRole="button">
            <Text variant="caption" tone="error">
              Remove photo
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View>
      {label ? (
        <Text variant="label" tone="soft" className="mb-2">
          {label}
        </Text>
      ) : null}
      {imageUrl ? (
        <View className="overflow-hidden rounded-card">
          <Image source={{ uri: imageUrl }} className="h-48 w-full bg-sunken" resizeMode="cover" />
          <View className="absolute bottom-3 right-3 flex-row gap-2">
            <Pressable
              onPress={handlePick}
              disabled={uploading}
              accessibilityRole="button"
              className="h-9 flex-row items-center gap-1.5 rounded-full bg-black/55 px-3.5"
            >
              {uploading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Icon name="image-outline" size={15} color="#FFFFFF" />}
              <Text variant="caption" tone="white">
                Change
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onChange(null)}
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              className="h-9 w-9 items-center justify-center rounded-full bg-black/55"
            >
              <Icon name="trash-outline" size={15} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      ) : (
        <PressableScale
          onPress={handlePick}
          disabled={uploading}
          accessibilityRole="button"
          accessibilityLabel="Add a photo"
          className={cn("h-40 items-center justify-center rounded-card border border-dashed border-line-strong bg-surface")}
        >
          {uploading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
                <Icon name="camera-outline" size={22} color="primary" />
              </View>
              <Text variant="label" className="mt-3">
                Add a photo
              </Text>
              <Text variant="caption" tone="muted" className="mt-0.5">
                {hint}
              </Text>
            </>
          )}
        </PressableScale>
      )}
    </View>
  );
}
