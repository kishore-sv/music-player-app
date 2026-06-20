import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from "expo-av";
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

import { useLibrary } from "@/context/LibraryContext";
import { usePlaylists } from "@/context/PlaylistContext";
import { regularShuffle, smartShuffle } from "@/lib/smartShuffle";
import type { LoopMode, ShuffleMode, Track } from "@/types";

interface AudioContextValue {
  currentTrack: Track | null;
  queue: Track[];
  playbackQueue: Track[];
  isPlaying: boolean;
  position: number;
  duration: number;
  isLoading: boolean;
  loopMode: LoopMode;
  shuffleMode: ShuffleMode;
  playTrack: (track: Track, queue?: Track[]) => Promise<void>;
  playQueue: (tracks: Track[], startIndex?: number) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  skipNext: () => Promise<void>;
  skipPrevious: () => Promise<void>;
  seekTo: (positionMs: number) => Promise<void>;
  cycleLoopMode: () => void;
  cycleShuffleMode: () => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

async function configureAudioMode(): Promise<void> {
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    staysActiveInBackground: true,
    playsInSilentModeIOS: true,
    interruptionModeIOS: InterruptionModeIOS.DoNotMix,
    interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
  });
}

function buildPlaybackQueue(
  source: Track[],
  shuffleMode: ShuffleMode,
  favoriteIds: Set<string>,
  currentTrackId?: string,
): Track[] {
  if (source.length === 0) return [];

  let ordered: Track[];
  switch (shuffleMode) {
    case "REGULAR_SHUFFLE":
      ordered = regularShuffle(source);
      break;
    case "SMART_SHUFFLE":
      ordered = smartShuffle(source, favoriteIds);
      break;
    default:
      ordered = [...source];
  }

  if (!currentTrackId) return ordered;

  const currentIndex = ordered.findIndex((t) => t.id === currentTrackId);
  if (currentIndex <= 0) return ordered;
  return [...ordered.slice(currentIndex), ...ordered.slice(0, currentIndex)];
}

export function AudioProvider({ children }: { children: ReactNode }) {
  const { getTrackById } = useLibrary();
  const { favoriteIds } = usePlaylists();

  const soundRef = useRef<Audio.Sound | null>(null);
  const queueRef = useRef<Track[]>([]);
  const playbackIndexRef = useRef(0);
  const loopModeRef = useRef<LoopMode>("OFF");
  const isMountedRef = useRef(true);
  const skipNextRef = useRef<() => Promise<void>>(async () => {});

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [playbackQueue, setPlaybackQueue] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loopMode, setLoopMode] = useState<LoopMode>("OFF");
  const [shuffleMode, setShuffleMode] = useState<ShuffleMode>("OFF");

  useEffect(() => {
    loopModeRef.current = loopMode;
  }, [loopMode]);

  useEffect(() => {
    isMountedRef.current = true;
    void configureAudioMode();

    return () => {
      isMountedRef.current = false;
      void soundRef.current?.unloadAsync();
      soundRef.current = null;
    };
  }, []);

  const unloadSound = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch {
        // Sound may already be unloaded
      }
      soundRef.current = null;
    }
  }, []);

  const seekToInternal = useCallback(async (positionMs: number) => {
    if (soundRef.current) {
      await soundRef.current.setPositionAsync(positionMs);
      setPosition(positionMs);
    }
  }, []);

  const loadAndPlay = useCallback(
    async (track: Track) => {
      setIsLoading(true);
      await unloadSound();

      try {
        const { sound } = await Audio.Sound.createAsync(
          { uri: track.uri },
          {
            shouldPlay: true,
            progressUpdateIntervalMillis: 500,
            isLooping: loopModeRef.current === "ONE",
          },
          (status) => {
            if (!status.isLoaded || !isMountedRef.current) return;

            setPosition(status.positionMillis);
            setDuration(status.durationMillis ?? 0);
            setIsPlaying(status.isPlaying);

            if (status.didJustFinish && !status.isLooping) {
              void skipNextRef.current();
            }
          },
        );

        soundRef.current = sound;
        setCurrentTrack(track);
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      } finally {
        if (isMountedRef.current) setIsLoading(false);
      }
    },
    [unloadSound],
  );

  const skipNextInternal = useCallback(async () => {
    const pq = queueRef.current;
    if (pq.length === 0) return;

    let nextIndex = playbackIndexRef.current + 1;

    if (nextIndex >= pq.length) {
      if (loopModeRef.current === "ALL") {
        nextIndex = 0;
      } else {
        setIsPlaying(false);
        return;
      }
    }

    playbackIndexRef.current = nextIndex;
    const nextTrack = pq[nextIndex];
    if (nextTrack) await loadAndPlay(nextTrack);
  }, [loadAndPlay]);

  useEffect(() => {
    skipNextRef.current = skipNextInternal;
  }, [skipNextInternal]);

  const skipPreviousInternal = useCallback(async () => {
    if (position > 3000) {
      await seekToInternal(0);
      return;
    }

    const pq = queueRef.current;
    if (pq.length === 0) return;

    let prevIndex = playbackIndexRef.current - 1;
    if (prevIndex < 0) {
      if (loopModeRef.current === "ALL") {
        prevIndex = pq.length - 1;
      } else {
        await seekToInternal(0);
        return;
      }
    }

    playbackIndexRef.current = prevIndex;
    const prevTrack = pq[prevIndex];
    if (prevTrack) await loadAndPlay(prevTrack);
  }, [loadAndPlay, position, seekToInternal]);

  const applyQueue = useCallback(
    async (tracks: Track[], startIndex = 0) => {
      const ordered = buildPlaybackQueue(
        tracks,
        shuffleMode,
        favoriteIds,
        tracks[startIndex]?.id,
      );

      queueRef.current = ordered;
      setQueue(tracks);
      setPlaybackQueue(ordered);

      const index = ordered.findIndex((t) => t.id === tracks[startIndex]?.id);
      playbackIndexRef.current = index >= 0 ? index : 0;

      const track = ordered[playbackIndexRef.current];
      if (track) await loadAndPlay(track);
    },
    [favoriteIds, loadAndPlay, shuffleMode],
  );

  const playTrack = useCallback(
    async (track: Track, sourceQueue?: Track[]) => {
      const q = sourceQueue ?? [track];
      const startIndex = q.findIndex((t) => t.id === track.id);
      await applyQueue(q, startIndex >= 0 ? startIndex : 0);
    },
    [applyQueue],
  );

  const playQueue = useCallback(
    async (tracks: Track[], startIndex = 0) => {
      await applyQueue(tracks, startIndex);
    },
    [applyQueue],
  );

  const togglePlayPause = useCallback(async () => {
    if (!soundRef.current) return;
    const status = await soundRef.current.getStatusAsync();
    if (!status.isLoaded) return;

    if (status.isPlaying) {
      await soundRef.current.pauseAsync();
      setIsPlaying(false);
    } else {
      await soundRef.current.playAsync();
      setIsPlaying(true);
    }
  }, []);

  const skipNext = useCallback(async () => {
    await skipNextInternal();
  }, [skipNextInternal]);

  const skipPrevious = useCallback(async () => {
    await skipPreviousInternal();
  }, [skipPreviousInternal]);

  const seekTo = useCallback(
    async (positionMs: number) => {
      await seekToInternal(positionMs);
    },
    [seekToInternal],
  );

  const cycleLoopMode = useCallback(() => {
    setLoopMode((prev) => {
      const modes: LoopMode[] = ["OFF", "ALL", "ONE"];
      const next = modes[(modes.indexOf(prev) + 1) % modes.length];
      loopModeRef.current = next;
      if (soundRef.current) {
        void soundRef.current.setIsLoopingAsync(next === "ONE");
      }
      return next;
    });
  }, []);

  const cycleShuffleMode = useCallback(() => {
    setShuffleMode((prev) => {
      const modes: ShuffleMode[] = [
        "OFF",
        "REGULAR_SHUFFLE",
        "SMART_SHUFFLE",
      ];
      const next = modes[(modes.indexOf(prev) + 1) % modes.length];

      if (queueRef.current.length > 0 && currentTrack) {
        const reordered = buildPlaybackQueue(
          queue,
          next,
          favoriteIds,
          currentTrack.id,
        );
        queueRef.current = reordered;
        setPlaybackQueue(reordered);
        playbackIndexRef.current = 0;
      }

      return next;
    });
  }, [currentTrack, favoriteIds, queue]);

  useEffect(() => {
    if (currentTrack && !getTrackById(currentTrack.id)) {
      void unloadSound();
      setCurrentTrack(null);
    }
  }, [currentTrack, getTrackById, unloadSound]);

  const value = useMemo(
    () => ({
      currentTrack,
      queue,
      playbackQueue,
      isPlaying,
      position,
      duration,
      isLoading,
      loopMode,
      shuffleMode,
      playTrack,
      playQueue,
      togglePlayPause,
      skipNext,
      skipPrevious,
      seekTo,
      cycleLoopMode,
      cycleShuffleMode,
    }),
    [
      currentTrack,
      queue,
      playbackQueue,
      isPlaying,
      position,
      duration,
      isLoading,
      loopMode,
      shuffleMode,
      playTrack,
      playQueue,
      togglePlayPause,
      skipNext,
      skipPrevious,
      seekTo,
      cycleLoopMode,
      cycleShuffleMode,
    ],
  );

  return (
    <AudioContext.Provider value={value}>{children}</AudioContext.Provider>
  );
}

export function useAudio(): AudioContextValue {
  const ctx = useContext(AudioContext);
  if (!ctx) {
    throw new Error("useAudio must be used within AudioProvider");
  }
  return ctx;
}
