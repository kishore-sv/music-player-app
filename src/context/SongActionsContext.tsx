import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { SongActionsMenu } from "@/components/SongActionsMenu";
import type { Track } from "@/types";

interface SongActionsOpenOptions {
  sourcePlaylistId?: string;
}

interface SongActionsContextValue {
  openSongActions: (track: Track, options?: SongActionsOpenOptions) => void;
}

const SongActionsContext = createContext<SongActionsContextValue | null>(null);

export function SongActionsProvider({ children }: { children: ReactNode }) {
  const [track, setTrack] = useState<Track | null>(null);
  const [sourcePlaylistId, setSourcePlaylistId] = useState<string | undefined>();

  const openSongActions = useCallback(
    (nextTrack: Track, options?: SongActionsOpenOptions) => {
      setTrack(nextTrack);
      setSourcePlaylistId(options?.sourcePlaylistId);
    },
    [],
  );

  const close = useCallback(() => {
    setTrack(null);
    setSourcePlaylistId(undefined);
  }, []);

  const value = useMemo(
    () => ({ openSongActions }),
    [openSongActions],
  );

  return (
    <SongActionsContext.Provider value={value}>
      {children}
      <SongActionsMenu
        track={track}
        sourcePlaylistId={sourcePlaylistId}
        onClose={close}
      />
    </SongActionsContext.Provider>
  );
}

export function useSongActions(): SongActionsContextValue {
  const ctx = useContext(SongActionsContext);
  if (!ctx) {
    throw new Error("useSongActions must be used within SongActionsProvider");
  }
  return ctx;
}
