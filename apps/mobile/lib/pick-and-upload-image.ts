import { requireOptionalNativeModule } from "expo";
import * as ImagePicker from "expo-image-picker";
import { api, MAX_IMAGE_BYTES } from "./api";

/** Longest edge after shrinking: sharp on any phone, far below the upload limit. */
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.8;
/** Photos already this small (and within MAX_EDGE) are sent as they are. */
const SMALL_ENOUGH_BYTES = 1.5 * 1024 * 1024;

type Picked = { uri: string; name: string; type: string; width: number; height: number; fileSize?: number };

/**
 * Resizes and re-encodes a photo as JPEG so uploads are quick and never hit
 * the size limit. expo-image-manipulator is native: builds from before it was
 * added don't have it, so then the photo goes up unchanged (an over-the-air
 * update can still reach those builds).
 */
async function shrink(photo: Picked): Promise<Picked> {
  const longest = Math.max(photo.width, photo.height);
  if (longest <= MAX_EDGE && (photo.fileSize ?? Infinity) <= SMALL_ENOUGH_BYTES) return photo;
  if (!requireOptionalNativeModule("ExpoImageManipulator")) return photo;

  try {
    const { ImageManipulator, SaveFormat } = await import("expo-image-manipulator");
    const context = ImageManipulator.manipulate(photo.uri);
    if (longest > MAX_EDGE) {
      context.resize(photo.width >= photo.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
    }
    const image = await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
    const base = photo.name.replace(/\.\w+$/, "") || "photo";
    return { uri: result.uri, name: `${base}.jpg`, type: "image/jpeg", width: result.width, height: result.height };
  } catch {
    return photo; // Fall back to the original; the size check below still applies.
  }
}

/** Picks a photo and uploads it. Resolves null if cancelled; throws a readable Error otherwise. */
export async function pickAndUploadImage(): Promise<string | null> {
  // The system photo picker needs no storage permission, so none is requested.
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    quality: 0.9,
  });

  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  const filename = asset.fileName || asset.uri.split("/").pop() || "upload.jpg";
  const match = /\.(\w+)$/.exec(filename);
  const type = asset.mimeType || (match ? `image/${match[1]}` : "image/jpeg");

  const photo = await shrink({
    uri: asset.uri,
    name: filename,
    type,
    width: asset.width,
    height: asset.height,
    fileSize: asset.fileSize,
  });

  // Only reachable when shrinking wasn't possible (older build) and the original is huge.
  if (photo.uri === asset.uri && asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
    throw new Error(`That photo is too large (max ${MAX_IMAGE_BYTES / (1024 * 1024)} MB). Please choose a smaller one.`);
  }

  const { url } = await api.uploadFile({ uri: photo.uri, name: photo.name, type: photo.type });
  return url;
}
