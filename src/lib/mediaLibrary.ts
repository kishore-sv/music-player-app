import * as MediaLibrary from "expo-media-library/legacy";
import type { EventSubscription } from "expo-modules-core";

import type { AlbumGroup, Track } from "@/types";

const AUDIO_EXTENSIONS = [".mp3", ".m4a", ".wav"];
const PAGE_SIZE = 500;

function isAudioAsset(filename: string | null): boolean {
  if (!filename) return true;
  const lower = filename.toLowerCase();
  return AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function mapAssetToTrack(asset: MediaLibrary.Asset): Track {
  const filename = asset.filename ?? "";
  const titleFromFile = filename.replace(/\.[^/.]+$/, "");

  return {
    id: asset.id,
    mediaLibraryId: asset.id,
    title: titleFromFile || "Unknown Title",
    artist: "Unknown Artist",
    album: asset.albumId ?? "Unknown Album",
    duration: asset.duration,
    uri: asset.uri,
    artworkUri: undefined,
  };
}

export async function requestMediaPermissions(): Promise<boolean> {
  const { status } = await MediaLibrary.requestPermissionsAsync(false, [
    "audio",
  ]);
  return status === "granted";
}

export async function fetchLocalTracks(): Promise<{
  tracks: Track[];
  permissionGranted: boolean;
}> {
  const hasPermission = await requestMediaPermissions();
  if (!hasPermission) return { tracks: [], permissionGranted: false };

  const tracks: Track[] = [];
  let hasNextPage = true;
  let endCursor: string | undefined;

  while (hasNextPage) {
    const page = await MediaLibrary.getAssetsAsync({
      mediaType: MediaLibrary.MediaType.audio,
      first: PAGE_SIZE,
      after: endCursor,
      sortBy: [[MediaLibrary.SortBy.default, false]],
    });

    page.assets
      .filter((asset) => isAudioAsset(asset.filename))
      .forEach((asset) => tracks.push(mapAssetToTrack(asset)));

    hasNextPage = page.hasNextPage;
    endCursor = page.endCursor;
  }

  return { tracks, permissionGranted: true };
}

export function groupTracksByAlbum(tracks: Track[]): AlbumGroup[] {
  const map = new Map<string, AlbumGroup>();

  tracks.forEach((track) => {
    const key = `${track.album}::${track.artist}`;
    const existing = map.get(key);
    if (existing) {
      existing.tracks.push(track);
      if (!existing.artworkUri && track.artworkUri) {
        existing.artworkUri = track.artworkUri;
      }
    } else {
      map.set(key, {
        id: key,
        title: track.album,
        artist: track.artist,
        artworkUri: track.artworkUri,
        tracks: [track],
      });
    }
  });

  return Array.from(map.values()).sort((a, b) =>
    a.title.localeCompare(b.title),
  );
}

export function subscribeToLibraryChanges(
  onChange: () => void,
): EventSubscription | null {
  try {
    return MediaLibrary.addListener(onChange);
  } catch {
    return null;
  }
}
