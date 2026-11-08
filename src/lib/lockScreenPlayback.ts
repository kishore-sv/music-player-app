import {
  requestNotificationPermissionsAsync,
  type AudioLockScreenOptions,
  type AudioMetadata,
} from "expo-audio";
import { Platform } from "react-native";

import type { Track } from "@/types";

interface LockScreenPlayer {
  setActiveForLockScreen(
    active: boolean,
    metadata?: AudioMetadata,
    options?: AudioLockScreenOptions,
  ): void;
  updateLockScreenMetadata(metadata: AudioMetadata): void;
}

/** Minimal transport controls (no 10s skip) — matches in-app mini player. */
const LOCK_SCREEN_OPTIONS: AudioLockScreenOptions = {
  showSeekBackward: false,
  showSeekForward: false,
};

/** expo-audio lock-screen artwork must be http(s) or file — not content:// or data: */
function lockScreenSafeArtworkUrl(artwork: string | undefined): string | undefined {
  if (!artwork) return undefined;
  const lower = artwork.toLowerCase();
  if (
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("file://")
  ) {
    return artwork;
  }
  return undefined;
}

export function lockScreenMetadataForTrack(track: Track): AudioMetadata {
  const metadata: AudioMetadata = {
    title: track.title,
    artist: track.artist,
    albumTitle: track.album,
  };

  const artworkUrl = lockScreenSafeArtworkUrl(track.artworkUri);
  if (artworkUrl) {
    metadata.artworkUrl = artworkUrl;
  }

  return metadata;
}

export async function ensureAndroidNotificationPermission(): Promise<void> {
  if (Platform.OS !== "android") return;

  try {
    await requestNotificationPermissionsAsync();
  } catch {
    // Notification may still appear on older Android versions.
  }
}

export function activateLockScreenForTrack(
  player: LockScreenPlayer,
  track: Track,
): void {
  try {
    player.setActiveForLockScreen(
      true,
      lockScreenMetadataForTrack(track),
      LOCK_SCREEN_OPTIONS,
    );
  } catch {
    // Lock screen metadata must never block playback.
  }
}

export function updateLockScreenForTrack(
  player: LockScreenPlayer,
  track: Track,
): void {
  try {
    player.updateLockScreenMetadata(lockScreenMetadataForTrack(track));
  } catch {
    // Best-effort notification refresh.
  }
}

export function deactivateLockScreen(player: LockScreenPlayer): void {
  try {
    player.setActiveForLockScreen(false);
  } catch {
    // Player may already be released.
  }
}

/** Android notification previous/next taps (see plugins/withMusicMediaNotification.js). */
export const MUSIC_PLAYER_REMOTE_SKIP_EVENT = "musicPlayerRemoteSkip";
