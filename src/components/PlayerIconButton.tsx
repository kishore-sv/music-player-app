import type { ReactNode } from "react";
import { Pressable, StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { TOKENS } from "@/theme/tokens";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PlayerIconButtonProps {
  onPress: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number;
}

export function PlayerIconButton({
  onPress,
  children,
  style,
  hitSlop = 14,
}: PlayerIconButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      style={[style, animatedStyle]}
      hitSlop={hitSlop}
      android_ripple={null}
      onPress={onPress}
      onPressIn={() => {
        scale.value = withSpring(0.86, TOKENS.springs.appleBouncy);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, TOKENS.springs.appleBouncy);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}
