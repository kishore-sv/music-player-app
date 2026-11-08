import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

const TAG_CACHE_DIR = `${FileSystem.cacheDirectory ?? ""}audio-tag-cache/`;

function cacheKey(uri: string): string {
  let hash = 0;
  for (let i = 0; i < uri.length; i += 1) {
    hash = (hash * 31 + uri.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16);
}

function extensionFromUri(uri: string): string {
  const match = /\.(mp3|m4a|aac|flac|ogg|opus|wav|wma|amr|3gp)(\?|$)/i.exec(uri);
  return match ? `.${match[1]!.toLowerCase()}` : ".mp3";
}

function toFileUri(pathOrUri: string): string {
  if (pathOrUri.startsWith("file://") || pathOrUri.startsWith("content://")) {
    return pathOrUri;
  }
  if (pathOrUri.startsWith("/")) {
    return `file://${pathOrUri}`;
  }
  return pathOrUri;
}

/**
 * jsmediatags must receive a filesystem path **without** a URL scheme.
 * If XHR sees `file://` it wins over ReactNativeFileReader and tag reads fail on RN.
 */
export async function preparePathForTagReading(uri: string): Promise<string | null> {
  if (!uri) return null;

  const fileUri = toFileUri(uri);

  if (fileUri.startsWith("file://")) {
    try {
      const info = await FileSystem.getInfoAsync(fileUri, { size: true });
      if (info.exists && (info.size ?? 0) > 0) {
        return fileUri.replace(/^file:\/\//, "");
      }
    } catch {
      // Fall through to cache copy.
    }
  }

  if (!fileUri.startsWith("content://") && !fileUri.startsWith("file://")) {
    return uri;
  }

  try {
    await FileSystem.makeDirectoryAsync(TAG_CACHE_DIR, { intermediates: true });
    const dest = `${TAG_CACHE_DIR}${cacheKey(fileUri)}${extensionFromUri(fileUri)}`;
    const existing = await FileSystem.getInfoAsync(dest, { size: true });
    if (!existing.exists || (existing.size ?? 0) === 0) {
      await FileSystem.copyAsync({ from: fileUri, to: dest });
    }
    return dest.replace(/^file:\/\//, "");
  } catch {
    return null;
  }
}

/** MediaStore album art (same source many OEM music apps use). */
export function androidAlbumArtContentUri(albumId: string | undefined): string | undefined {
  if (Platform.OS !== "android" || !albumId) return undefined;
  const id = albumId.trim();
  if (!/^-?\d+$/.test(id)) return undefined;
  return `content://media/external/audio/albumart/${id}`;
}
