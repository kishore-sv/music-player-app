import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
} from "expo-audio";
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
import { DeviceEventEmitter, Platform } from "react-native";

import { usePlaylists } from "@/context/PlaylistContext";
import {
  PLAYER_STATUS_INTERVAL_MS,
  POSITION_UI_INTERVAL_MS,
} from "@/lib/playbackUi";
import { runWhenIdle } from "@/lib/runWhenIdle";
import {
  activateLockScreenForTrack,
  deactivateLockScreen,
  ensureAndroidNotificationPermission,
  MUSIC_PLAYER_REMOTE_SKIP_EVENT,
  updateLockScreenForTrack,
} from "@/lib/lockScreenPlayback";
import {
  playbackSourceForUri,
  resolvePlaybackUri,
} from "@/lib/playbackUri";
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
  setLoopMode: (mode: LoopMode) => void;
  cycleShuffleMode: () => void;
  setShuffleMode: (mode: ShuffleMode) => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

async function configureAudioMode(): Promise<void> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: "doNotMix",
    allowsRecording: false,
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
  const { favoriteIds } = usePlaylists();

  const playerRef = useRef<AudioPlayer | null>(null);
  const statusSubscriptionRef = useRef<{ remove: () => void } | null>(null);
  const queueRef = useRef<Track[]>([]);
  const originalQueueRef = useRef<Track[]>([]);
  const playbackIndexRef = useRef(0);
  const loopModeRef = useRef<LoopMode>("OFF");
  const shuffleModeRef = useRef<ShuffleMode>("OFF");
  const shuffleRebuildTokenRef = useRef(0);
  const favoriteIdsRef = useRef(favoriteIds);
  const isMountedRef = useRef(true);
  const skipNextRef = useRef<() => Promise<void>>(async () => {});
  const skipPreviousRef = useRef<() => Promise<void>>(async () => {});
  const audioModeReadyRef = useRef(false);
  const positionRef = useRef(0);
  const lastPositionUiAtRef = useRef(0);
  const lastPlayingRef = useRef(false);
  const lastLoadingRef = useRef(false);
  const lastDurationRef = useRef(0);
  const currentTrackRef = useRef<Track | null>(null);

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
    shuffleModeRef.current = shuffleMode;
  }, [shuffleMode]);

  useEffect(() => {
    favoriteIdsRef.current = favoriteIds;
  }, [favoriteIds]);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  const ensureAudioMode = useCallback(async () => {
    if (audioModeReadyRef.current) return;
    await configureAudioMode();
    audioModeReadyRef.current = true;
  }, []);

  const detachStatusListener = useCallback(() => {
    statusSubscriptionRef.current?.remove();
    statusSubscriptionRef.current = null;
  }, []);

  const releasePlayer = useCallback(() => {
    detachStatusListener();
    const player = playerRef.current;
    if (player) {
      deactivateLockScreen(player);
      player.remove();
    }
    playerRef.current = null;
  }, [detachStatusListener]);

  const attachStatusListener = useCallback((player: AudioPlayer) => {
    detachStatusListener();
    statusSubscriptionRef.current = player.addListener(
      "playbackStatusUpdate",
      (status) => {
        if (!isMountedRef.current || !status.isLoaded) return;

        const positionMs = Math.round(status.currentTime * 1000);
        const durationMs = Math.round(status.duration * 1000);
        positionRef.current = positionMs;

        if (durationMs !== lastDurationRef.current) {
          lastDurationRef.current = durationMs;
          setDuration(durationMs);
        }

        const playing = status.playing;
        const loading = status.isBuffering && !playing;

        if (playing !== lastPlayingRef.current) {
          const optimisticPlay =
            lastPlayingRef.current && status.isBuffering && !playing;
          if (!optimisticPlay) {
            lastPlayingRef.current = playing;
            setIsPlaying(playing);
          }
          if (playing) {
            setPosition(positionMs);
            lastPositionUiAtRef.current = Date.now();
          }
        }

        if (loading !== lastLoadingRef.current) {
          lastLoadingRef.current = loading;
          setIsLoading(loading);
        }

        const now = Date.now();
        if (
          !playing ||
          now - lastPositionUiAtRef.current >= POSITION_UI_INTERVAL_MS
        ) {
          setPosition(positionMs);
          lastPositionUiAtRef.current = now;
        }

        if (status.didJustFinish && !status.loop) {
          void skipNextRef.current();
        }
      },
    );
  }, [detachStatusListener]);

  const ensurePlayer = useCallback((): AudioPlayer => {
    if (playerRef.current) return playerRef.current;

    const player = createAudioPlayer(null, {
      updateInterval: PLAYER_STATUS_INTERVAL_MS,
      downloadFirst: false,
    });
    playerRef.current = player;
    attachStatusListener(player);
    return player;
  }, [attachStatusListener]);

  useEffect(() => {
    isMountedRef.current = true;
    void ensureAudioMode();
    const task = runWhenIdle(() => {
      void ensureAndroidNotificationPermission();
    });

    return () => {
      task.cancel();
      isMountedRef.current = false;
      releasePlayer();
    };
  }, [ensureAudioMode, releasePlayer]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !currentTrack) return;
    updateLockScreenForTrack(player, currentTrack);
  }, [currentTrack]);

  const seekToInternal = useCallback(async (positionMs: number) => {
    const player = playerRef.current;
    if (!player) return;
    await player.seekTo(positionMs / 1000);
    positionRef.current = positionMs;
    lastPositionUiAtRef.current = Date.now();
    setPosition(positionMs);
  }, []);

  const loadAndPlay = useCallback(
    async (track: Track) => {
      setIsLoading(true);
      await ensureAudioMode();

      try {
        const player = ensurePlayer();
        const playableUri = await resolvePlaybackUri(track);
        const source = playbackSourceForUri(playableUri);

        setCurrentTrack(track);
        currentTrackRef.current = track;
        player.loop = loopModeRef.current === "ONE";
        player.replace(source);
        player.play();
        lastPlayingRef.current = true;
        setIsPlaying(true);
        activateLockScreenForTrack(player, track);
      } catch (error) {
        if (__DEV__) {
          console.warn("loadAndPlay failed", track.id, error);
        }
        lastPlayingRef.current = false;
        setIsPlaying(false);
        setCurrentTrack(null);
        currentTrackRef.current = null;
      } finally {
        if (isMountedRef.current) setIsLoading(false);
      }
    },
    [ensureAudioMode, ensurePlayer],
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

  useEffect(() => {
    skipPreviousRef.current = skipPreviousInternal;
  }, [skipPreviousInternal]);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    const subscription = DeviceEventEmitter.addListener(
      MUSIC_PLAYER_REMOTE_SKIP_EVENT,
      (payload: { direction?: string }) => {
        if (payload.direction === "next") {
          void skipNextRef.current();
        } else if (payload.direction === "previous") {
          void skipPreviousRef.current();
        }
      },
    );

    return () => subscription.remove();
  }, []);

  const applyQueue = useCallback(
    async (tracks: Track[], startIndex = 0) => {
      originalQueueRef.current = tracks;
      const ordered = buildPlaybackQueue(
        tracks,
        shuffleModeRef.current,
        favoriteIdsRef.current,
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
    [loadAndPlay],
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
    const player = playerRef.current;
    if (!player) return;

    if (player.playing) {
      player.pause();
      lastPlayingRef.current = false;
      setIsPlaying(false);
    } else {
      player.play();
      lastPlayingRef.current = true;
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

  const applyLoopMode = useCallback((mode: LoopMode) => {
    loopModeRef.current = mode;
    setLoopMode(mode);
    if (playerRef.current) {
      playerRef.current.loop = mode === "ONE";
    }
  }, []);

  const cycleLoopMode = useCallback(() => {
    const modes: LoopMode[] = ["OFF", "ALL", "ONE"];
    const next = modes[(modes.indexOf(loopModeRef.current) + 1) % modes.length];
    applyLoopMode(next);
  }, [applyLoopMode]);

  const setLoopModeExplicit = useCallback(
    (mode: LoopMode) => {
      applyLoopMode(mode);
    },
    [applyLoopMode],
  );

  const rebuildPlaybackQueueForShuffle = useCallback(
    (next: ShuffleMode, trackId: string) => {
      const source = originalQueueRef.current;
      if (source.length === 0) return;

      const reordered = buildPlaybackQueue(
        source,
        next,
        favoriteIdsRef.current,
        trackId,
      );
      queueRef.current = reordered;
      setPlaybackQueue(reordered);
      playbackIndexRef.current = 0;
    },
    [],
  );

  const applyShuffleMode = useCallback(
    (next: ShuffleMode) => {
      shuffleModeRef.current = next;
      setShuffleMode(next);

      const trackId = currentTrack?.id;
      const source = originalQueueRef.current;
      if (!trackId || source.length === 0) return;

      const token = shuffleRebuildTokenRef.current + 1;
      shuffleRebuildTokenRef.current = token;

      runWhenIdle(() => {
        if (shuffleRebuildTokenRef.current !== token) return;
        rebuildPlaybackQueueForShuffle(next, trackId);
      });
    },
    [currentTrack?.id, rebuildPlaybackQueueForShuffle],
  );

  const cycleShuffleMode = useCallback(() => {
    const modes: ShuffleMode[] = ["OFF", "REGULAR_SHUFFLE", "SMART_SHUFFLE"];
    const next =
      modes[(modes.indexOf(shuffleModeRef.current) + 1) % modes.length];
    applyShuffleMode(next);
  }, [applyShuffleMode]);

  const setShuffleModeExplicit = useCallback(
    (mode: ShuffleMode) => {
      applyShuffleMode(mode);
    },
    [applyShuffleMode],
  );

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
      setLoopMode: setLoopModeExplicit,
      cycleShuffleMode,
      setShuffleMode: setShuffleModeExplicit,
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
      setLoopModeExplicit,
      cycleShuffleMode,
      setShuffleModeExplicit,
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
