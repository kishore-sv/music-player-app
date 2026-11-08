import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  createDefaultFavoritesPlaylist,
  getFavoritesId,
  loadPlaylists,
  savePlaylists,
} from "@/lib/storage";
import type { Playlist, PlaylistSortField } from "@/types";

interface PlaylistContextValue {
  playlists: Playlist[];
  favoriteIds: Set<string>;
  isLoading: boolean;
  sortField: PlaylistSortField;
  setSortField: (field: PlaylistSortField) => void;
  sortedPlaylists: Playlist[];
  toggleFavorite: (trackId: string) => Promise<void>;
  isFavorite: (trackId: string) => boolean;
  createPlaylist: (name: string, coverUri?: string) => Promise<string>;
  deletePlaylist: (id: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (
    playlistId: string,
    trackId: string,
  ) => Promise<void>;
}

const PlaylistContext = createContext<PlaylistContextValue | null>(null);

function sortPlaylists(
  playlists: Playlist[],
  field: PlaylistSortField,
): Playlist[] {
  const copy = [...playlists];
  switch (field) {
    case "name":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "dateAdded":
      return copy.sort((a, b) => b.createdAt - a.createdAt);
    case "songCount":
      return copy.sort((a, b) => b.trackIds.length - a.trackIds.length);
    default:
      return copy;
  }
}

export function PlaylistProvider({ children }: { children: ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>([
    createDefaultFavoritesPlaylist(),
  ]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortField, setSortField] = useState<PlaylistSortField>("dateAdded");

  useEffect(() => {
    void (async () => {
      const loaded = await loadPlaylists();
      setPlaylists(loaded);
      setIsLoading(false);
    })();
  }, []);

  const persist = useCallback(async (next: Playlist[]) => {
    setPlaylists(next);
    await savePlaylists(next);
  }, []);

  const favoritesPlaylist = useMemo(
    () =>
      playlists.find((p) => p.id === getFavoritesId()) ??
      createDefaultFavoritesPlaylist(),
    [playlists],
  );

  const favoriteIds = useMemo(
    () => new Set(favoritesPlaylist.trackIds),
    [favoritesPlaylist.trackIds],
  );

  const toggleFavorite = useCallback(
    async (trackId: string) => {
      const favId = getFavoritesId();
      const next = playlists.map((playlist) => {
        if (playlist.id !== favId) return playlist;
        const has = playlist.trackIds.includes(trackId);
        return {
          ...playlist,
          trackIds: has
            ? playlist.trackIds.filter((id) => id !== trackId)
            : [...playlist.trackIds, trackId],
        };
      });
      await persist(next);
    },
    [playlists, persist],
  );

  const isFavorite = useCallback(
    (trackId: string) => favoriteIds.has(trackId),
    [favoriteIds],
  );

  const createPlaylist = useCallback(
    async (name: string, coverUri?: string) => {
      const playlist: Playlist = {
        id: `playlist_${Date.now()}`,
        name,
        trackIds: [],
        coverUri,
        createdAt: Date.now(),
      };
      await persist([...playlists, playlist]);
      return playlist.id;
    },
    [playlists, persist],
  );

  const deletePlaylist = useCallback(
    async (id: string) => {
      if (id === getFavoritesId()) return;
      await persist(playlists.filter((p) => p.id !== id));
    },
    [playlists, persist],
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const next = playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist;
        if (playlist.trackIds.includes(trackId)) return playlist;
        return { ...playlist, trackIds: [...playlist.trackIds, trackId] };
      });
      await persist(next);
    },
    [playlists, persist],
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const next = playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist;
        return {
          ...playlist,
          trackIds: playlist.trackIds.filter((id) => id !== trackId),
        };
      });
      await persist(next);
    },
    [playlists, persist],
  );

  const sortedPlaylists = useMemo(
    () => sortPlaylists(playlists, sortField),
    [playlists, sortField],
  );

  const value = useMemo(
    () => ({
      playlists,
      favoriteIds,
      isLoading,
      sortField,
      setSortField,
      sortedPlaylists,
      toggleFavorite,
      isFavorite,
      createPlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
    }),
    [
      playlists,
      favoriteIds,
      isLoading,
      sortField,
      sortedPlaylists,
      toggleFavorite,
      isFavorite,
      createPlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
    ],
  );

  return (
    <PlaylistContext.Provider value={value}>
      {children}
    </PlaylistContext.Provider>
  );
}

export function usePlaylists(): PlaylistContextValue {
  const ctx = useContext(PlaylistContext);
  if (!ctx) {
    throw new Error("usePlaylists must be used within PlaylistProvider");
  }
  return ctx;
}
