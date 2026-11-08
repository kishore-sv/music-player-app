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

import { runWhenIdle } from "@/lib/runWhenIdle";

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
  isIndexing: boolean;
  permissionDenied: boolean;
  isReady: boolean;
  refreshLibrary: () => Promise<void>;
  getTrackById: (id: string) => Track | undefined;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isIndexing, setIsIndexing] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const isRefreshing = useRef(false);
  const hasTracksRef = useRef(false);
  const lastForegroundRefreshAt = useRef(0);
  const patchFrameRef = useRef<number | null>(null);
  const pendingPatchRef = useRef<Track[] | null>(null);
  const libraryChangeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [albumsTracks, setAlbumsTracks] = useState<Track[]>([]);

  const scheduleTracksPatch = useCallback((patch: Track[]) => {
    pendingPatchRef.current = patch;
    if (patchFrameRef.current !== null) return;
    patchFrameRef.current = requestAnimationFrame(() => {
      patchFrameRef.current = null;
      const next = pendingPatchRef.current;
      pendingPatchRef.current = null;
      if (!next) return;
      hasTracksRef.current = next.length > 0;
      setTracks(next);
    });
  }, []);

  const refreshLibrary = useCallback(async () => {
    if (isRefreshing.current) return;
    isRefreshing.current = true;
    setIsIndexing(true);
    if (!hasTracksRef.current) {
      setIsLoading(true);
    }

    try {
      const { tracks: loaded, permissionGranted } = await fetchLocalTracks({
        onQuickTracks: (quick) => {
          hasTracksRef.current = quick.length > 0;
          setTracks(quick);
          setPermissionDenied(false);
          setIsLoading(false);
        },
        onTracksPatch: scheduleTracksPatch,
      });
      hasTracksRef.current = loaded.length > 0;
      setTracks(loaded);
      setPermissionDenied(!permissionGranted);
      setIsLoading(false);
    } catch {
      setPermissionDenied(true);
      setIsLoading(false);
    } finally {
      setIsIndexing(false);
      isRefreshing.current = false;
    }
  }, [scheduleTracksPatch]);

  useEffect(() => {
    const task = runWhenIdle(() => {
      void refreshLibrary();
    });
    return () => task.cancel();
  }, [refreshLibrary]);

  useEffect(() => {
    const subscription = subscribeToLibraryChanges(() => {
      if (libraryChangeTimerRef.current) {
        clearTimeout(libraryChangeTimerRef.current);
      }
      libraryChangeTimerRef.current = setTimeout(() => {
        libraryChangeTimerRef.current = null;
        void refreshLibrary();
      }, 2000);
    });
    return () => {
      subscription?.remove();
      if (libraryChangeTimerRef.current) {
        clearTimeout(libraryChangeTimerRef.current);
      }
    };
  }, [refreshLibrary]);

  useEffect(() => {
    const handleAppState = (state: AppStateStatus) => {
      if (state !== "active") return;
      const now = Date.now();
      if (now - lastForegroundRefreshAt.current < 120_000) return;
      lastForegroundRefreshAt.current = now;
      void refreshLibrary();
    };
    const sub = AppState.addEventListener("change", handleAppState);
    return () => sub.remove();
  }, [refreshLibrary]);

  useEffect(() => {
    if (!isIndexing) {
      setAlbumsTracks(tracks);
    }
  }, [tracks, isIndexing]);

  const albums = useMemo(
    () => groupTracksByAlbum(albumsTracks),
    [albumsTracks],
  );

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
      isIndexing,
      permissionDenied,
      isReady: true,
      refreshLibrary,
      getTrackById,
    }),
    [
      tracks,
      albums,
      isLoading,
      isIndexing,
      permissionDenied,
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
