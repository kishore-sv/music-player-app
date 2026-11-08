import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library/legacy";
import { Platform } from "react-native";

import type { Track } from "@/types";

const PLAYBACK_CACHE_DIR = `${FileSystem.cacheDirectory ?? ""}playback-cache/`;

function extensionFromFilename(filename: string | undefined): string {
  if (!filename) return ".mp3";
  const match = /\.([a-z0-9]+)$/i.exec(filename);
  return match ? `.${match[1]!.toLowerCase()}` : ".mp3";
}

/** Resolved local URI ready for `expo-audio` / ExoPlayer. */
export async function resolvePlaybackUri(track: Track): Promise<string> {
  let uri = track.uri;

  if (!uri.startsWith("file://")) {
    try {
      const info = await MediaLibrary.getAssetInfoAsync(track.mediaLibraryId, {
        shouldDownloadFromNetwork: false,
      });
      const resolved = info.localUri ?? info.uri;
      if (resolved?.startsWith("file://")) {
        return resolved;
      }
      if (resolved) {
        uri = resolved;
      }
    } catch {
      // Use listing URI below.
    }
  }

  if (Platform.OS === "android" && uri.startsWith("content://")) {
    try {
      await FileSystem.makeDirectoryAsync(PLAYBACK_CACHE_DIR, {
        intermediates: true,
      });
      const dest = `${PLAYBACK_CACHE_DIR}${track.id}${extensionFromFilename(track.filename)}`;
      const cached = await FileSystem.getInfoAsync(dest);
      if (!cached.exists) {
        await FileSystem.copyAsync({ from: uri, to: dest });
      }
      return dest;
    } catch {
      return uri;
    }
  }

  return uri;
}

/** Shape accepted by `AudioPlayer.replace`. */
export function playbackSourceForUri(uri: string): { uri: string } {
  return { uri };
}
