import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import {
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AlbumArt } from "@/components/AlbumArt";
import { useAudio } from "@/context/AudioContext";
import { usePlaylists } from "@/context/PlaylistContext";
import { formatDuration, getTrackAccentColor } from "@/lib/colorUtils";
import { TOKENS } from "@/theme/tokens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ART_SIZE = SCREEN_WIDTH - 64;

export default function PlayerModal() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isFavorite, toggleFavorite } = usePlaylists();
  const {
    currentTrack,
    isPlaying,
    position,
    duration,
    togglePlayPause,
    skipNext,
    skipPrevious,
    seekTo,
    loopMode,
    shuffleMode,
    cycleLoopMode,
    cycleShuffleMode,
  } = useAudio();

  const translateY = useSharedValue(0);
  const dismiss = () => router.back();

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.value = e.translationY;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) {
        runOnJS(dismiss)();
      } else {
        translateY.value = withSpring(0, TOKENS.springs.appleStandard);
      }
    });

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: interpolate(translateY.value, [0, 200], [1, 0.6]),
  }));

  const accent = useMemo(
    () => getTrackAccentColor(currentTrack),
    [currentTrack],
  );

  const progress = duration > 0 ? position / duration : 0;

  if (!currentTrack) {
    return (
      <View style={styles.empty}>
        <Pressable onPress={dismiss} android_ripple={null}>
          <Text style={styles.emptyText}>No track playing</Text>
        </Pressable>
      </View>
    );
  }

  const shuffleActive = shuffleMode !== "OFF";
  const loopActive = loopMode !== "OFF";

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.container, containerStyle]}>
        <View style={[styles.backdrop, { backgroundColor: accent }]}>
          <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.backdropOverlay} />
        </View>

        <View style={[styles.content, { paddingTop: insets.top + 8 }]}>
          <View style={styles.header}>
            <Pressable onPress={dismiss} hitSlop={12} android_ripple={null}>
              <Ionicons name="chevron-down" size={28} color={TOKENS.colors.textPrimary} />
            </Pressable>
            <Text style={styles.headerLabel}>Now Playing</Text>
            <Pressable
              onPress={() => void toggleFavorite(currentTrack.id)}
              hitSlop={12}
              android_ripple={null}
            >
              <Ionicons
                name={isFavorite(currentTrack.id) ? "heart" : "heart-outline"}
                size={24}
                color={TOKENS.colors.primaryRose}
              />
            </Pressable>
          </View>

          <View style={styles.artContainer}>
            <AlbumArt track={currentTrack} size={ART_SIZE} borderRadius={12} />
          </View>

          <View style={styles.trackInfo}>
            <Text style={styles.title} numberOfLines={2}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>

          <View style={styles.scrubberBlock}>
            <Pressable
              style={styles.scrubberTrack}
              onPress={(e) => {
                const { locationX } = e.nativeEvent;
                const ratio = locationX / (SCREEN_WIDTH - 48);
                void seekTo(Math.max(0, Math.min(duration, ratio * duration)));
              }}
              android_ripple={null}
            >
              <View style={styles.scrubberBg} />
              <View style={[styles.scrubberFill, { width: `${progress * 100}%` }]} />
            </Pressable>
            <View style={styles.timeRow}>
              <Text style={styles.time}>{formatDuration(position)}</Text>
              <Text style={styles.time}>{formatDuration(duration)}</Text>
            </View>
          </View>

          <View style={styles.controlsRow}>
            <Pressable onPress={cycleShuffleMode} android_ripple={null}>
              <Ionicons
                name={shuffleMode === "SMART_SHUFFLE" ? "sparkles" : "shuffle"}
                size={22}
                color={shuffleActive ? TOKENS.colors.primaryRose : TOKENS.colors.textSecondary}
              />
            </Pressable>
            <Pressable onPress={() => void skipPrevious()} android_ripple={null}>
              <Ionicons name="play-skip-back" size={32} color={TOKENS.colors.textPrimary} />
            </Pressable>
            <Pressable
              style={styles.playButton}
              onPress={() => void togglePlayPause()}
              android_ripple={null}
            >
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={36}
                color={TOKENS.colors.background}
              />
            </Pressable>
            <Pressable onPress={() => void skipNext()} android_ripple={null}>
              <Ionicons name="play-skip-forward" size={32} color={TOKENS.colors.textPrimary} />
            </Pressable>
            <Pressable onPress={cycleLoopMode} android_ripple={null}>
              <Ionicons
                name={loopMode === "ONE" ? "repeat-outline" : "repeat"}
                size={22}
                color={loopActive ? TOKENS.colors.primaryRose : TOKENS.colors.textSecondary}
              />
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  backdropOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(18,18,18,0.55)",
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  headerLabel: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  artContainer: {
    alignItems: "center",
    marginBottom: 32,
  },
  trackInfo: {
    gap: 6,
    marginBottom: 24,
  },
  title: {
    color: TOKENS.colors.textPrimary,
    fontSize: 24,
    fontWeight: "700",
  },
  artist: {
    color: TOKENS.colors.textSecondary,
    fontSize: 18,
  },
  scrubberBlock: {
    gap: 8,
    marginBottom: 32,
  },
  scrubberTrack: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    justifyContent: "center",
  },
  scrubberBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: TOKENS.colors.surfaceLight,
  },
  scrubberFill: {
    height: 4,
    backgroundColor: TOKENS.colors.textPrimary,
    borderRadius: 2,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  time: {
    color: TOKENS.colors.textSecondary,
    fontSize: 12,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: TOKENS.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: TOKENS.colors.textSecondary,
    fontSize: 16,
  },
});
