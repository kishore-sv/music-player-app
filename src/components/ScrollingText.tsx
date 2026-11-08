import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { TOKENS } from "@/theme/tokens";

interface ScrollingTextProps {
  text: string;
  style?: object;
  /** When false, skips the looping animation (saves battery). */
  animate?: boolean;
}

export function ScrollingText({
  text,
  style,
  animate = true,
}: ScrollingTextProps) {
  const translateX = useSharedValue(0);
  const textWidth = useSharedValue(0);
  const containerWidth = useSharedValue(0);

  useEffect(() => {
    const overflows =
      textWidth.value > containerWidth.value && containerWidth.value > 0;
    if (animate && overflows) {
      const overflow = textWidth.value - containerWidth.value + 24;
      translateX.value = withRepeat(
        withTiming(-overflow, { duration: 8000 }),
        -1,
        true,
      );
    } else {
      translateX.value = withTiming(0, { duration: 0 });
    }
  }, [animate, text, translateX, textWidth, containerWidth]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        containerWidth.value = e.nativeEvent.layout.width;
      }}
    >
      <Animated.Text
        style={[styles.text, style, animatedStyle]}
        numberOfLines={1}
        onLayout={(e) => {
          textWidth.value = e.nativeEvent.layout.width;
        }}
      >
        {text}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
  },
  text: {
    color: TOKENS.colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
});
