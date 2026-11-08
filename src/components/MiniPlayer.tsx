import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { AlbumArt } from "@/components/AlbumArt";
import { ScrollingText } from "@/components/ScrollingText";
import { useAudio } from "@/context/AudioContext";
import { TOKENS } from "@/theme/tokens";

const MINI_PLAYER_HEIGHT = 64;

export function MiniPlayer() {
  const router = useRouter();
  const {
    currentTrack,
    isPlaying,
    togglePlayPause,
    skipNext,
  } = useAudio();

  const scale = useSharedValue(1);
  const translateY = useSharedValue(0);

  const openPlayer = () => {
    router.push("/player/modal");
  };

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY < 0) {
        translateY.value = e.translationY;
      }
    })
    .onEnd((e) => {
      if (e.translationY < -60 || e.velocityY < -500) {
        runOnJS(openPlayer)();
      }
      translateY.value = withSpring(0, TOKENS.springs.appleStandard);
    });

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const playScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!currentTrack) return null;

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.container, containerStyle]}>
        <Pressable
          style={styles.tapArea}
          onPress={openPlayer}
          android_ripple={null}
        >
          <AlbumArt track={currentTrack} size={44} borderRadius={6} />
          <View style={styles.textBlock}>
            <ScrollingText text={currentTrack.title} animate={isPlaying} />
            <ScrollingText
              text={`${currentTrack.artist} · ${currentTrack.album}`}
              style={styles.subtitle}
              animate={isPlaying}
            />
          </View>
        </Pressable>

        <View style={styles.controls}>
          <Pressable
            onPress={() => void togglePlayPause()}
            android_ripple={null}
            onPressIn={() => {
              scale.value = withSpring(0.92, TOKENS.springs.appleBouncy);
            }}
            onPressOut={() => {
              scale.value = withSpring(1, TOKENS.springs.appleBouncy);
            }}
          >
            <Animated.View style={playScaleStyle}>
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={28}
                color={TOKENS.colors.textPrimary}
              />
            </Animated.View>
          </Pressable>
          <Pressable
            onPress={() => void skipNext()}
            hitSlop={8}
            android_ripple={null}
          >
            <Ionicons
              name="play-skip-forward"
              size={24}
              color={TOKENS.colors.textPrimary}
            />
          </Pressable>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export { MINI_PLAYER_HEIGHT };

const styles = StyleSheet.create({
  container: {
    height: MINI_PLAYER_HEIGHT,
    backgroundColor: TOKENS.colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: TOKENS.colors.border,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  tapArea: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  subtitle: {
    color: TOKENS.colors.textSecondary,
    fontSize: 12,
    fontWeight: "400",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingLeft: 8,
  },
});
