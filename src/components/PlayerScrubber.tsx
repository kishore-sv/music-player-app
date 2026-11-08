import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { formatDuration } from "@/lib/colorUtils";
import { TOKENS } from "@/theme/tokens";

const THUMB_SIZE = 12;
const BAR_HEIGHT_IDLE = 4;
const BAR_HEIGHT_ACTIVE = 6;
const HIT_HEIGHT = 36;

interface PlayerScrubberProps {
  position: number;
  duration: number;
  seekTo: (positionMs: number) => Promise<void>;
}

export function PlayerScrubber({
  position,
  duration,
  seekTo,
}: PlayerScrubberProps) {
  const trackWidth = useSharedValue(1);
  const scrubRatio = useSharedValue(0);
  const isScrubbing = useSharedValue(false);
  const barHeight = useSharedValue(BAR_HEIGHT_IDLE);
  const isScrubbingRef = useRef(false);

  const [displayPosition, setDisplayPosition] = useState(position);
  const lastSeekAt = useRef(0);

  useEffect(() => {
    if (duration <= 0 || isScrubbingRef.current) return;
    scrubRatio.value = position / duration;
    setDisplayPosition(position);
  }, [position, duration, scrubRatio]);

  const applySeek = useCallback(
    (ratio: number, isFinal: boolean) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      const ms = clamped * duration;
      setDisplayPosition(ms);

      const now = Date.now();
      if (isFinal || now - lastSeekAt.current >= 100) {
        lastSeekAt.current = now;
        void seekTo(ms);
      }
    },
    [duration, seekTo],
  );

  const setScrubbing = useCallback((active: boolean) => {
    isScrubbingRef.current = active;
  }, []);

  const applySeekFromWorklet = useCallback(
    (ratio: number, isFinal: boolean) => {
      applySeek(ratio, isFinal);
    },
    [applySeek],
  );

  const pan = Gesture.Pan()
    .hitSlop({ top: 20, bottom: 20, left: 4, right: 4 })
    .minDistance(0)
    .onBegin((e) => {
      isScrubbing.value = true;
      barHeight.value = withSpring(BAR_HEIGHT_ACTIVE, TOKENS.springs.appleStandard);
      runOnJS(setScrubbing)(true);
      const ratio = Math.max(0, Math.min(1, e.x / trackWidth.value));
      scrubRatio.value = ratio;
      runOnJS(applySeekFromWorklet)(ratio, false);
    })
    .onUpdate((e) => {
      const ratio = Math.max(0, Math.min(1, e.x / trackWidth.value));
      scrubRatio.value = ratio;
      runOnJS(applySeekFromWorklet)(ratio, false);
    })
    .onEnd((e) => {
      isScrubbing.value = false;
      barHeight.value = withSpring(BAR_HEIGHT_IDLE, TOKENS.springs.appleStandard);
      runOnJS(setScrubbing)(false);
      const ratio = Math.max(0, Math.min(1, e.x / trackWidth.value));
      scrubRatio.value = ratio;
      runOnJS(applySeekFromWorklet)(ratio, true);
    })
    .onFinalize(() => {
      isScrubbing.value = false;
      barHeight.value = withSpring(BAR_HEIGHT_IDLE, TOKENS.springs.appleStandard);
      runOnJS(setScrubbing)(false);
    });

  const fillStyle = useAnimatedStyle(() => {
    const h = barHeight.value;
    return {
      width: scrubRatio.value * trackWidth.value,
      height: h,
      top: (HIT_HEIGHT - h) / 2,
    };
  });

  const trackBgStyle = useAnimatedStyle(() => {
    const h = barHeight.value;
    return {
      height: h,
      marginTop: (HIT_HEIGHT - h) / 2,
    };
  });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: scrubRatio.value * trackWidth.value - THUMB_SIZE / 2,
      },
      {
        scale: withSpring(
          isScrubbing.value ? 1.2 : 1,
          TOKENS.springs.appleBouncy,
        ),
      },
    ],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    trackWidth.value = e.nativeEvent.layout.width;
  };

  return (
    <View style={styles.block}>
      <GestureDetector gesture={pan}>
        <View style={styles.hitArea} onLayout={onLayout}>
          <View style={styles.trackRail}>
            <Animated.View style={[styles.trackBg, trackBgStyle]} />
            <Animated.View style={[styles.trackFill, fillStyle]} />
          </View>
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </View>
      </GestureDetector>
      <View style={styles.timeRow}>
        <Text style={styles.time}>{formatDuration(displayPosition)}</Text>
        <Text style={styles.time}>{formatDuration(duration)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: 8,
  },
  hitArea: {
    height: HIT_HEIGHT,
    justifyContent: "center",
  },
  trackRail: {
    width: "100%",
    height: HIT_HEIGHT,
  },
  trackBg: {
    width: "100%",
    borderRadius: 3,
    backgroundColor: TOKENS.colors.surfaceLight,
  },
  trackFill: {
    position: "absolute",
    left: 0,
    borderRadius: 3,
    backgroundColor: TOKENS.colors.textPrimary,
  },
  thumb: {
    position: "absolute",
    top: (HIT_HEIGHT - THUMB_SIZE) / 2,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: TOKENS.colors.textPrimary,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 2,
    elevation: 3,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  time: {
    color: TOKENS.colors.textSecondary,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
});
