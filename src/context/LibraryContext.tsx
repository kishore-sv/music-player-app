import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, type AppStateStatus } from "react-native";

import {
  fetchLocalTracks,
  groupTracksByAlbum,
  subscribeToLibraryChanges,
} from "@/lib/mediaLibrary";
import type { AlbumGroup, Track } from "@/types";

interface LibraryContextValue {
  tracks: Track[];
  albums: AlbumGroup[];
  isLoading: boolean;
  permissionDenied: boolean;
  isReady: boolean;
  refreshLibrary: () => Promise<void>;
  getTrackById: (id: string) => Track | undefined;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const isRefreshing = useRef(false);

  const refreshLibrary = useCallback(async () => {
    if (isRefreshing.current) return;
    isRefreshing.current = true;
    setIsLoading(true);

    try {
      const { tracks: loaded, permissionGranted } = await fetchLocalTracks();
      setTracks(loaded);
      setPermissionDenied(!permissionGranted);
    } catch {
      setPermissionDenied(true);
    } finally {
      setIsLoading(false);
      setIsReady(true);
      isRefreshing.current = false;
    }
  }, []);

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  useEffect(() => {
    const subscription = subscribeToLibraryChanges(() => {
      void refreshLibrary();
    });
    return () => subscription?.remove();
  }, [refreshLibrary]);

  useEffect(() => {
    const handleAppState = (state: AppStateStatus) => {
      if (state === "active") {
        void refreshLibrary();
      }
    };
    const sub = AppState.addEventListener("change", handleAppState);
    return () => sub.remove();
  }, [refreshLibrary]);

  const albums = useMemo(() => groupTracksByAlbum(tracks), [tracks]);

  const trackMap = useMemo(() => {
    const map = new Map<string, Track>();
    tracks.forEach((track) => map.set(track.id, track));
    return map;
  }, [tracks]);

  const getTrackById = useCallback(
    (id: string) => trackMap.get(id),
    [trackMap],
  );

  const value = useMemo(
    () => ({
      tracks,
      albums,
      isLoading,
      permissionDenied,
      isReady,
      refreshLibrary,
      getTrackById,
    }),
    [
      tracks,
      albums,
      isLoading,
      permissionDenied,
      isReady,
      refreshLibrary,
      getTrackById,
    ],
  );

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error("useLibrary must be used within LibraryProvider");
  }
  return ctx;
}
