import * as FileSystem from "expo-file-system/legacy";

import type { Track } from "@/types";

const CACHE_FILE = `${FileSystem.documentDirectory ?? ""}library-metadata-v2.json`;
const CACHE_VERSION = 4;

export interface CachedTrackMeta {
  modificationTime: number;
  title: string;
  artist: string;
  album: string;
  uri: string;
  artworkUri?: string;
  filename?: string;
}

interface LibraryCacheFile {
  version: number;
  entries: Record<string, CachedTrackMeta>;
}

export async function readLibraryCache(): Promise<Map<string, CachedTrackMeta>> {
  try {
    const info = await FileSystem.getInfoAsync(CACHE_FILE);
    if (!info.exists) return new Map();

    const raw = await FileSystem.readAsStringAsync(CACHE_FILE);
    const parsed = JSON.parse(raw) as LibraryCacheFile;
    if (parsed.version !== CACHE_VERSION || !parsed.entries) {
      return new Map();
    }
    return new Map(Object.entries(parsed.entries));
  } catch {
    return new Map();
  }
}

export async function writeLibraryCache(
  entries: Map<string, CachedTrackMeta>,
): Promise<void> {
  try {
    const payload: LibraryCacheFile = {
      version: CACHE_VERSION,
      entries: Object.fromEntries(entries),
    };
    await FileSystem.writeAsStringAsync(CACHE_FILE, JSON.stringify(payload));
  } catch {
    // Non-fatal
  }
}

export function trackToCacheEntry(track: Track, modificationTime: number): CachedTrackMeta {
  return {
    modificationTime,
    title: track.title,
    artist: track.artist,
    album: track.album,
    uri: track.uri,
    artworkUri: track.artworkUri,
    filename: track.filename,
  };
}
