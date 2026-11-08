import * as MediaLibrary from "expo-media-library/legacy";
import type { EventSubscription } from "expo-modules-core";

import { runWhenIdle } from "@/lib/runWhenIdle";

import {
  displayableArtworkUri,
  primeArtworkCache,
  resolveTrackArtwork,
} from "@/lib/artworkUri";
import { androidAlbumArtContentUri } from "@/lib/audioTagUri";
import {
  readLibraryCache,
  trackToCacheEntry,
  writeLibraryCache,
  type CachedTrackMeta,
} from "@/lib/libraryCache";
import {
  isNumericAlbumId,
  mapWithConcurrency,
  parseFilenameMetadata,
  readId3Tags,
} from "@/lib/trackMetadata";
import type { AlbumGroup, Track } from "@/types";

const AUDIO_EXTENSIONS = [
  ".mp3",
  ".m4a",
  ".wav",
  ".aac",
  ".flac",
  ".ogg",
  ".opus",
  ".wma",
  ".amr",
  ".3gp",
];
const FIRST_PAGE_SIZE = 60;
const PAGE_SIZE = 500;
const ENRICH_CONCURRENCY = 2;
const AUDIO_GRANULAR: MediaLibrary.GranularPermission[] = ["audio"];

function isAudioAsset(filename: string | null): boolean {
  if (!filename) return true;
  const lower = filename.toLowerCase();
  return AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

async function buildAlbumTitleMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const albums = await MediaLibrary.getAlbumsAsync();
    albums.forEach((album) => {
      if (album.id && album.title) {
        map.set(album.id, album.title);
      }
    });
  } catch {
    // Album index unavailable
  }
  return map;
}

function albumTitleForAsset(
  asset: MediaLibrary.Asset,
  albumTitleById: Map<string, string>,
): string {
  return (
    (asset.albumId && albumTitleById.get(asset.albumId)) ||
    (isNumericAlbumId(asset.albumId) ? "Unknown Album" : asset.albumId) ||
    "Unknown Album"
  );
}

function mapAssetQuick(
  asset: MediaLibrary.Asset,
  albumTitleById: Map<string, string>,
  cached?: CachedTrackMeta,
): Track {
  if (cached && cached.modificationTime === asset.modificationTime) {
    return {
      id: asset.id,
      mediaLibraryId: asset.id,
      title: cached.title,
      artist: cached.artist,
      album: cached.album,
      duration: asset.duration,
      uri: cached.uri,
      filename: cached.filename ?? asset.filename ?? undefined,
      artworkUri: displayableArtworkUri(cached.artworkUri),
      albumMediaId: asset.albumId,
    };
  }

  const filename = asset.filename ?? "";
  const fromFilename = parseFilenameMetadata(filename);

  return {
    id: asset.id,
    mediaLibraryId: asset.id,
    title: fromFilename.title || "Unknown Title",
    artist: fromFilename.artist ?? "Unknown Artist",
    album: albumTitleForAsset(asset, albumTitleById),
    duration: asset.duration,
    uri: asset.uri,
    filename: filename || undefined,
    artworkUri: undefined,
    albumMediaId: asset.albumId,
  };
}

async function enrichAssetHeavy(
  asset: MediaLibrary.Asset,
  albumTitleById: Map<string, string>,
  seed: Track,
): Promise<Track> {
  let title = seed.title;
  let artist = seed.artist;
  let album = seed.album;
  let artworkUri = seed.artworkUri;
  let playbackUri = seed.uri;

  try {
    const info = await MediaLibrary.getAssetInfoAsync(asset, {
      shouldDownloadFromNetwork: false,
    });
    if (info.localUri) playbackUri = info.localUri;

    const tagUri = info.localUri ?? asset.uri;
    if (tagUri.startsWith("file://") || tagUri.startsWith("content://")) {
      const tags = await readId3Tags(tagUri);
      if (tags.title) title = tags.title;
      if (tags.artist) artist = tags.artist;
      if (tags.album) album = tags.album;
      if (tags.artworkUri) artworkUri = tags.artworkUri;
    }

    if (!artworkUri) {
      artworkUri = androidAlbumArtContentUri(asset.albumId);
    }
  } catch {
    if (!artworkUri) {
      artworkUri = androidAlbumArtContentUri(asset.albumId);
    }
  }

  const enrichedTrack: Track = {
    ...seed,
    title,
    artist,
    album,
    uri: playbackUri,
    artworkUri,
  };

  const displayArtwork = await resolveTrackArtwork(enrichedTrack);

  if (displayArtwork) {
    primeArtworkCache(asset.id, displayArtwork);
  }

  return {
    ...enrichedTrack,
    artworkUri: displayArtwork,
  };
}

function needsHeavyEnrich(
  asset: MediaLibrary.Asset,
  cached: Map<string, CachedTrackMeta>,
): boolean {
  const entry = cached.get(asset.id);
  if (!entry) return true;
  if (entry.modificationTime !== asset.modificationTime) return true;
  if (!entry.artworkUri) return true;
  if (entry.artworkUri.startsWith("content://")) return true;
  if (!displayableArtworkUri(entry.artworkUri)) return true;
  return false;
}

interface LibraryScanState {
  rawAssets: MediaLibrary.Asset[];
  mutableCache: Map<string, CachedTrackMeta>;
  albumTitleById: Map<string, string>;
  tracks: Track[];
}

async function scanAudioLibrary(
  progress?: LibraryProgressHandler,
): Promise<LibraryScanState> {
  const sortBy: MediaLibrary.SortByValue[] = [
    [MediaLibrary.SortBy.default, false],
  ];
  const mediaType: MediaLibrary.MediaTypeValue[] = [
    MediaLibrary.MediaType.audio,
  ];

  const [mutableCache, firstPage] = await Promise.all([
    readLibraryCache().then((cache) => new Map(cache)),
    MediaLibrary.getAssetsAsync({
      mediaType,
      first: FIRST_PAGE_SIZE,
      sortBy,
    }),
  ]);

  let rawAssets = firstPage.assets.filter((asset) =>
    isAudioAsset(asset.filename),
  );
  let tracks = rawAssets.map((asset) =>
    mapAssetQuick(asset, new Map(), mutableCache.get(asset.id)),
  );

  progress?.onQuickTracks?.(tracks);

  const albumTitleById = await buildAlbumTitleMap();
  tracks = rawAssets.map((asset) =>
    mapAssetQuick(asset, albumTitleById, mutableCache.get(asset.id)),
  );
  progress?.onTracksPatch?.(tracks);

  let hasNextPage = firstPage.hasNextPage;
  let endCursor = firstPage.endCursor;

  while (hasNextPage) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const page = await MediaLibrary.getAssetsAsync({
      mediaType,
      first: PAGE_SIZE,
      after: endCursor,
      sortBy,
    });
    const batch = page.assets.filter((asset) => isAudioAsset(asset.filename));
    rawAssets = [...rawAssets, ...batch];
    tracks = [
      ...tracks,
      ...batch.map((asset) =>
        mapAssetQuick(asset, albumTitleById, mutableCache.get(asset.id)),
      ),
    ];
    progress?.onTracksPatch?.(tracks);

    hasNextPage = page.hasNextPage;
    endCursor = page.endCursor;
  }

  return { rawAssets, mutableCache, albumTitleById, tracks };
}

export async function requestMediaPermissions(): Promise<boolean> {
  const existing = await MediaLibrary.getPermissionsAsync(false, AUDIO_GRANULAR);
  if (existing.granted || existing.status === "granted") {
    return true;
  }

  if (!existing.canAskAgain) {
    return false;
  }

  const { status, granted } = await MediaLibrary.requestPermissionsAsync(
    false,
    AUDIO_GRANULAR,
  );
  return granted ?? status === "granted";
}

export async function openAppSettings(): Promise<void> {
  const { Linking } = await import("react-native");
  await Linking.openSettings();
}

export type LibraryProgressHandler = {
  onQuickTracks?: (tracks: Track[]) => void;
  onTracksPatch?: (tracks: Track[]) => void;
};

export async function fetchLocalTracks(
  progress?: LibraryProgressHandler,
): Promise<{
  tracks: Track[];
  permissionGranted: boolean;
}> {
  const hasPermission = await requestMediaPermissions();
  if (!hasPermission) {
    return { tracks: [], permissionGranted: false };
  }

  const { rawAssets, mutableCache, albumTitleById, tracks: scannedTracks } =
    await scanAudioLibrary(progress);

  const assetsNeedingEnrich = rawAssets.filter((asset) =>
    needsHeavyEnrich(asset, mutableCache),
  );

  if (assetsNeedingEnrich.length === 0) {
    return { tracks: scannedTracks, permissionGranted: true };
  }

  await new Promise<void>((resolve) => {
    const task = runWhenIdle(() => resolve());
    void task;
  });

  const trackById = new Map(scannedTracks.map((track) => [track.id, track]));

  await mapWithConcurrency(
    assetsNeedingEnrich,
    ENRICH_CONCURRENCY,
    async (asset) => {
      const seed = trackById.get(asset.id);
      if (!seed) return;

      const enriched = await enrichAssetHeavy(asset, albumTitleById, seed);
      trackById.set(asset.id, enriched);
      mutableCache.set(
        asset.id,
        trackToCacheEntry(enriched, asset.modificationTime),
      );
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    },
  );

  const finalTracks = rawAssets.map(
    (asset) => trackById.get(asset.id)!,
  );
  progress?.onTracksPatch?.(finalTracks);
  runWhenIdle(() => {
    void writeLibraryCache(mutableCache);
  });

  return { tracks: finalTracks, permissionGranted: true };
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

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      tracks: [...group.tracks].sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      ),
    }))
    .sort((a, b) =>
      a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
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
