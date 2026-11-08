import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library/legacy";
import { Platform } from "react-native";

import { androidAlbumArtContentUri } from "@/lib/audioTagUri";
import { readId3Tags } from "@/lib/trackMetadata";
import type { Track } from "@/types";

const ARTWORK_CACHE_DIR = `${FileSystem.cacheDirectory ?? ""}artwork-cache/`;

const memoryCache = new Map<string, string>();
const inflight = new Map<string, Promise<string | undefined>>();

function isDirectlyDisplayable(uri: string): boolean {
  const lower = uri.toLowerCase();
  return (
    lower.startsWith("data:") ||
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("file://")
  );
}

/** URIs expo-image can load without extra resolution. */
export function displayableArtworkUri(
  artworkUri: string | undefined,
): string | undefined {
  if (!artworkUri || !isDirectlyDisplayable(artworkUri)) {
    return undefined;
  }
  return artworkUri;
}

function albumArtContentCandidates(albumMediaId?: string): string[] {
  if (Platform.OS !== "android" || !albumMediaId) return [];
  const id = albumMediaId.trim();
  if (!/^-?\d+$/.test(id)) return [];
  const primary = androidAlbumArtContentUri(id);
  return primary
    ? [primary, `content://media/external/audio/albums/${id}/albumart`]
    : [];
}

async function cacheContentUri(
  sourceUri: string,
  cacheKey: string,
): Promise<string | undefined> {
  await FileSystem.makeDirectoryAsync(ARTWORK_CACHE_DIR, {
    intermediates: true,
  });
  const dest = `${ARTWORK_CACHE_DIR}${cacheKey}.img`;
  const existing = await FileSystem.getInfoAsync(dest, { size: true });
  if (existing.exists && (existing.size ?? 0) > 0) {
    return dest;
  }

  try {
    await FileSystem.copyAsync({ from: sourceUri, to: dest });
    const afterCopy = await FileSystem.getInfoAsync(dest, { size: true });
    if (afterCopy.exists && (afterCopy.size ?? 0) > 0) {
      return dest;
    }
  } catch {
    // Fall through to base64 read.
  }

  try {
    const base64 = await FileSystem.readAsStringAsync(sourceUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (!base64 || base64.length < 32) return undefined;
    await FileSystem.writeAsStringAsync(dest, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return dest;
  } catch {
    return undefined;
  }
}

async function embeddedArtFromAudioFile(
  track: Track,
): Promise<string | undefined> {
  let tagUri = track.uri;
  try {
    const info = await MediaLibrary.getAssetInfoAsync(track.mediaLibraryId, {
      shouldDownloadFromNetwork: false,
    });
    tagUri = info.localUri ?? info.uri ?? track.uri;
  } catch {
    // Use listing URI.
  }

  if (!tagUri.startsWith("file://") && !tagUri.startsWith("content://")) {
    return undefined;
  }

  const tags = await readId3Tags(tagUri);
  return displayableArtworkUri(tags.artworkUri);
}

async function resolveFromMediaStore(
  track: Track,
): Promise<string | undefined> {
  const candidates = [
    ...albumArtContentCandidates(track.albumMediaId),
    ...(track.artworkUri && track.artworkUri.startsWith("content://")
      ? [track.artworkUri]
      : []),
  ];

  for (const candidate of candidates) {
    const cached = await cacheContentUri(
      candidate,
      `album-${track.albumMediaId ?? track.id}-${candidate.length}`,
    );
    if (cached) return cached;
  }
  return undefined;
}

async function resolveTrackArtworkInternal(
  track: Track,
): Promise<string | undefined> {
  const direct = displayableArtworkUri(track.artworkUri);
  if (direct) return direct;

  const embedded = await embeddedArtFromAudioFile(track);
  if (embedded) return embedded;

  return resolveFromMediaStore(track);
}

/**
 * Resolves artwork like the system music app: embedded tags first, then MediaStore album art.
 */
export async function resolveTrackArtwork(
  track: Track,
): Promise<string | undefined> {
  const hit = memoryCache.get(track.id);
  if (hit) return hit;

  const pending = inflight.get(track.id);
  if (pending) return pending;

  const job = resolveTrackArtworkInternal(track).then((uri) => {
    inflight.delete(track.id);
    if (uri) memoryCache.set(track.id, uri);
    return uri;
  });
  inflight.set(track.id, job);
  return job;
}

/** @deprecated Use resolveTrackArtwork(track) */
export async function resolveArtworkUriForDisplay(
  artworkUri: string | undefined,
  albumMediaId?: string,
  trackId?: string,
): Promise<string | undefined> {
  const direct = displayableArtworkUri(artworkUri);
  if (direct) return direct;

  const stub: Track = {
    id: trackId ?? "unknown",
    mediaLibraryId: trackId ?? "unknown",
    title: "",
    artist: "",
    album: "",
    duration: 0,
    uri: "",
    artworkUri,
    albumMediaId,
  };

  return resolveTrackArtwork(stub);
}

export function primeArtworkCache(trackId: string, uri: string): void {
  if (displayableArtworkUri(uri)) {
    memoryCache.set(trackId, uri);
  }
}
