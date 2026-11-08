import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useRef } from "react";
import {
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AlbumArt } from "@/components/AlbumArt";
import { PlayerOverflowMenu } from "@/components/PlayerOverflowMenu";
import { PlayerIconButton } from "@/components/PlayerIconButton";
import { PlayerScrubber } from "@/components/PlayerScrubber";
import { useAudio } from "@/context/AudioContext";
import { usePlaylists } from "@/context/PlaylistContext";
import { getTrackAccentColor } from "@/lib/colorUtils";
import { TOKENS } from "@/theme/tokens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SWIPE_COMMIT_DISTANCE = SCREEN_WIDTH * 0.22;
const SWIPE_COMMIT_VELOCITY = 720;
const TRACK_EXIT_MS = 280;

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
  const slideX = useSharedValue(0);
  const isTrackTransitioning = useSharedValue(false);
  const transitionLock = useRef(false);

  const dismiss = () => router.back();

  const finishTransition = useCallback(() => {
    transitionLock.current = false;
    isTrackTransitioning.value = false;
  }, [isTrackTransitioning]);

  const runSkip = useCallback(
    (direction: "next" | "previous") => {
      if (transitionLock.current || !currentTrack) return;
      transitionLock.current = true;
      isTrackTransitioning.value = true;

      const exitX = direction === "next" ? -SCREEN_WIDTH : SCREEN_WIDTH;
      const enterX = direction === "next" ? SCREEN_WIDTH : -SCREEN_WIDTH;
      const skipFn = direction === "next" ? skipNext : skipPrevious;

      slideX.value = withTiming(
        exitX,
        {
          duration: TRACK_EXIT_MS,
          easing: Easing.out(Easing.cubic),
        },
        (finished) => {
          if (!finished) {
            runOnJS(finishTransition)();
            return;
          }
          runOnJS(skipFn)();
          slideX.value = enterX;
          slideX.value = withSpring(
            0,
            TOKENS.springs.appleStandard,
            (done) => {
              if (done) {
                runOnJS(finishTransition)();
              }
            },
          );
        },
      );
    },
    [currentTrack, finishTransition, isTrackTransitioning, skipNext, skipPrevious],
  );

  const verticalDismissGesture = Gesture.Pan()
    .activeOffsetY([12, 1200])
    .failOffsetX([-32, 32])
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

  const horizontalSkipGesture = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-22, 22])
    .onUpdate((e) => {
      if (isTrackTransitioning.value) return;
      const maxDrag = SCREEN_WIDTH * 0.42;
      const clamped = Math.max(-maxDrag, Math.min(maxDrag, e.translationX));
      slideX.value = clamped;
    })
    .onEnd((e) => {
      if (isTrackTransitioning.value) return;

      const goNext =
        e.translationX <= -SWIPE_COMMIT_DISTANCE ||
        e.velocityX < -SWIPE_COMMIT_VELOCITY;
      const goPrev =
        e.translationX >= SWIPE_COMMIT_DISTANCE ||
        e.velocityX > SWIPE_COMMIT_VELOCITY;

      if (goNext) {
        runOnJS(runSkip)("next");
        return;
      }
      if (goPrev) {
        runOnJS(runSkip)("previous");
        return;
      }
      slideX.value = withSpring(0, TOKENS.springs.appleStandard);
    });

  const dismissStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: interpolate(translateY.value, [0, 200], [1, 0.6]),
  }));

  const trackSlideStyle = useAnimatedStyle(() => {
    const progress = Math.abs(slideX.value) / SCREEN_WIDTH;
    return {
      transform: [{ translateX: slideX.value }],
      opacity: interpolate(
        progress,
        [0, 0.35, 1],
        [1, 0.88, 0.45],
        Extrapolation.CLAMP,
      ),
    };
  });

  const trackDepthStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(
          slideX.value,
          [-SCREEN_WIDTH * 0.4, 0, SCREEN_WIDTH * 0.4],
          [0.9, 1, 0.9],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const accent = useMemo(
    () => getTrackAccentColor(currentTrack),
    [currentTrack],
  );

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
    <Animated.View style={[styles.container, dismissStyle]}>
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
          <View style={styles.headerActions}>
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
            <PlayerOverflowMenu track={currentTrack} />
          </View>
        </View>

        <GestureDetector gesture={verticalDismissGesture}>
          <View>
            <GestureDetector gesture={horizontalSkipGesture}>
              <Animated.View style={[styles.trackStage, trackSlideStyle]}>
                <Animated.View style={[styles.trackInner, trackDepthStyle]}>
                  <View style={styles.artContainer}>
                    <AlbumArt track={currentTrack} size={SCREEN_WIDTH - 64} borderRadius={12} />
                  </View>

                  <View style={styles.trackInfo}>
                    <Text style={styles.title} numberOfLines={2}>
                      {currentTrack.title}
                    </Text>
                    <Text style={styles.artist} numberOfLines={1}>
                      {currentTrack.artist}
                    </Text>
                  </View>
                </Animated.View>
              </Animated.View>
            </GestureDetector>
          </View>
        </GestureDetector>

        <View style={styles.scrubberBlock}>
          <PlayerScrubber
            position={position}
            duration={duration}
            seekTo={seekTo}
          />
        </View>

        <View style={styles.controlsRow}>
            <PlayerIconButton onPress={cycleShuffleMode}>
              <Ionicons
                name={shuffleMode === "SMART_SHUFFLE" ? "sparkles" : "shuffle"}
                size={22}
                color={shuffleActive ? TOKENS.colors.primaryRose : TOKENS.colors.textSecondary}
              />
            </PlayerIconButton>
            <PlayerIconButton onPress={() => runSkip("previous")}>
              <Ionicons name="play-skip-back" size={32} color={TOKENS.colors.textPrimary} />
            </PlayerIconButton>
            <PlayerIconButton
              style={styles.playButton}
              onPress={() => void togglePlayPause()}
            >
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={36}
                color={TOKENS.colors.background}
              />
            </PlayerIconButton>
            <PlayerIconButton onPress={() => runSkip("next")}>
              <Ionicons name="play-skip-forward" size={32} color={TOKENS.colors.textPrimary} />
            </PlayerIconButton>
            <PlayerIconButton onPress={cycleLoopMode}>
              <View style={styles.loopIconWrap}>
                <Ionicons
                  name="repeat"
                  size={22}
                  color={loopActive ? TOKENS.colors.primaryRose : TOKENS.colors.textSecondary}
                />
                {loopMode === "ONE" ? (
                  <Text
                    style={[
                      styles.loopOneBadge,
                      { color: TOKENS.colors.primaryRose },
                    ]}
                  >
                    1
                  </Text>
                ) : null}
              </View>
            </PlayerIconButton>
          </View>

          <View style={styles.loopLegend}>
            <Text style={styles.loopLegendText}>
              {loopMode === "OFF"
                ? "Repeat off"
                : loopMode === "ALL"
                  ? "Repeat queue"
                  : "Repeat one song"}
            </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  backdropOverlay: {
    ...StyleSheet.absoluteFillObject,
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
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 72,
    justifyContent: "flex-end",
  },
  headerLabel: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  trackStage: {
    overflow: "hidden",
  },
  trackInner: {
    width: "100%",
  },
  artContainer: {
    alignItems: "center",
    marginBottom: 32,
  },
  trackInfo: {
    gap: 6,
    marginBottom: 8,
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
  loopIconWrap: {
    width: 28,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  loopOneBadge: {
    position: "absolute",
    right: -2,
    bottom: -4,
    fontSize: 10,
    fontWeight: "800",
  },
  loopLegend: {
    marginTop: 16,
    alignItems: "center",
  },
  loopLegendText: {
    color: TOKENS.colors.textSecondary,
    fontSize: 12,
    fontWeight: "500",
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
