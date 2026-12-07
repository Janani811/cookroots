import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { ImagePickerField } from "@/components/ImagePickerField";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { StickyFooter } from "@/components/ui/StickyFooter";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";

/** Profile editing (was an inline mode of the Profile tab). */
export default function EditProfileScreen() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [location, setLocation] = useState(user?.location || "");
  const [website, setWebsite] = useState(user?.website || "");
  const [instagram, setInstagram] = useState(user?.instagram || "");
  const [dietaryPreferences, setDietaryPreferences] = useState((user?.dietaryPreferences || []).join(", "));
  const [profileImage, setProfileImage] = useState<string | null>(user?.profileImage || null);
  const [nameError, setNameError] = useState<string | null>(null);

  if (!user) {
    router.replace("/(auth)/login");
    return null;
  }

  async function handleSave() {
    if (!name.trim()) {
      setNameError("Name can't be empty.");
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateProfile(user!.id, {
        name,
        bio,
        location,
        website,
        instagram,
        profileImage,
        dietaryPreferences: dietaryPreferences
          ? dietaryPreferences
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      });
      refreshUser(updated);
      toast.success("Profile updated");
      router.back();
    } catch (err) {
      toast.fromError(err, "Couldn't update your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenContainer>
        <ImagePickerField shape="round" imageUrl={profileImage} onChange={setProfileImage} />

        <Text variant="overline" tone="muted" className="mb-3 mt-8">
          About you
        </Text>
        <View className="gap-4">
          <Input
            label="Name"
            icon="person-outline"
            placeholder="Your name"
            value={name}
            onChangeText={(v) => {
              if (nameError) setNameError(null);
              setName(v);
            }}
            error={nameError}
            autoComplete="name"
          />
          <Input label="Bio" placeholder="What do you love to cook? Where are your recipes from?" value={bio} onChangeText={setBio} multiline />
          <Input label="Location" icon="location-outline" placeholder="City, Country" value={location} onChangeText={setLocation} />
          <Input
            label="Dietary preferences"
            icon="leaf-outline"
            placeholder="Vegetarian, gluten-free…"
            hint="Separate with commas"
            value={dietaryPreferences}
            onChangeText={setDietaryPreferences}
          />
        </View>

        <Text variant="overline" tone="muted" className="mb-3 mt-8">
          Links
        </Text>
        <View className="gap-4">
          <Input
            label="Website"
            icon="globe-outline"
            placeholder="yoursite.com"
            value={website}
            onChangeText={setWebsite}
            keyboardType="url"
            autoCapitalize="none"
          />
          <Input
            label="Instagram"
            icon="logo-instagram"
            placeholder="username"
            value={instagram}
            onChangeText={setInstagram}
            autoCapitalize="none"
          />
        </View>

        <Text variant="overline" tone="muted" className="mb-3 mt-8">
          Account
        </Text>
        <Input label="Email" icon="mail-outline" value={user.email} editable={false} hint="Your email isn't shown on your public profile." />
      </ScreenContainer>

      <StickyFooter>
        <Button variant="outline" size="lg" onPress={() => router.back()} disabled={saving}>
          Cancel
        </Button>
        <Button size="lg" className="flex-1" fullWidth icon="checkmark" onPress={handleSave} loading={saving}>
          Save profile
        </Button>
      </StickyFooter>
    </View>
  );
}
