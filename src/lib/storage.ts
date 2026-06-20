import * as SecureStore from "expo-secure-store";

import type { Playlist } from "@/types";

const PLAYLISTS_KEY = "music_player_playlists";
const FAVORITES_ID = "system_favorites";

export function createDefaultFavoritesPlaylist(): Playlist {
  return {
    id: FAVORITES_ID,
    name: "Favorites",
    trackIds: [],
    createdAt: Date.now(),
    isSystem: true,
  };
}

export async function loadPlaylists(): Promise<Playlist[]> {
  try {
    const raw = await SecureStore.getItemAsync(PLAYLISTS_KEY);
    if (!raw) return [createDefaultFavoritesPlaylist()];

    const parsed = JSON.parse(raw) as Playlist[];
    const hasFavorites = parsed.some((p) => p.id === FAVORITES_ID);
    if (!hasFavorites) {
      return [createDefaultFavoritesPlaylist(), ...parsed];
    }
    return parsed;
  } catch {
    return [createDefaultFavoritesPlaylist()];
  }
}

export async function savePlaylists(playlists: Playlist[]): Promise<void> {
  await SecureStore.setItemAsync(PLAYLISTS_KEY, JSON.stringify(playlists));
}

export function getFavoritesId(): string {
  return FAVORITES_ID;
}
