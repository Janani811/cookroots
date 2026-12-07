import * as ImagePicker from "expo-image-picker";
import { api, MAX_IMAGE_BYTES } from "./api";

/** Picks a photo and uploads it. Resolves null if cancelled; throws a readable Error otherwise. */
export async function pickAndUploadImage(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Allow photo library access in Settings to attach a photo.");
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    quality: 0.8,
  });

  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
    throw new Error(`That photo is too large (max ${MAX_IMAGE_BYTES / (1024 * 1024)} MB). Please choose a smaller one.`);
  }

  const filename = asset.fileName || asset.uri.split("/").pop() || "upload.jpg";
  const match = /\.(\w+)$/.exec(filename);
  const type = asset.mimeType || (match ? `image/${match[1]}` : "image/jpeg");

  const { url } = await api.uploadFile({ uri: asset.uri, name: filename, type });
  return url;
}
