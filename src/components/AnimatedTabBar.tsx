import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { TOKENS } from "@/theme/tokens";

type TabConfig = {
  name: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconFocused: keyof typeof Ionicons.glyphMap;
};

type TabRoute = {
  key: string;
  name: string;
  params?: object;
};

export type TabBarProps = {
  state: {
    index: number;
    routes: TabRoute[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
      };
    }
  >;
  navigation: {
    emit: (event: {
      type: string;
      target: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
  };
};

const TAB_CONFIG: TabConfig[] = [
  { name: "index", label: "Songs", icon: "musical-notes-outline", iconFocused: "musical-notes" },
  { name: "playlists", label: "Playlists", icon: "list-outline", iconFocused: "list" },
  { name: "search", label: "Search", icon: "search-outline", iconFocused: "search" },
  { name: "albums", label: "Albums", icon: "albums-outline", iconFocused: "albums" },
];

function TabButton({
  label,
  icon,
  iconFocused,
  isFocused,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconFocused: keyof typeof Ionicons.glyphMap;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        scale.value = withSpring(0.92, TOKENS.springs.appleBouncy);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, TOKENS.springs.appleBouncy);
      }}
      style={styles.tabButton}
      android_ripple={null}
    >
      <Animated.View style={[styles.tabInner, animatedStyle]}>
        <Ionicons
          name={isFocused ? iconFocused : icon}
          size={24}
          color={
            isFocused ? TOKENS.colors.primaryRose : TOKENS.colors.textSecondary
          }
        />
        <Text
          style={[styles.tabLabel, isFocused && styles.tabLabelFocused]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function AnimatedTabBar(props: {
  state: TabBarProps["state"];
  descriptors: TabBarProps["descriptors"];
  navigation: TabBarProps["navigation"];
}) {
  const { state, descriptors, navigation } = props;
  return (
    <View style={styles.container}>
      {state.routes.map((route, index) => {
        const config = TAB_CONFIG.find((t) => t.name === route.name);
        if (!config) return null;

        const isFocused = state.index === index;
        const { options } = descriptors[route.key];

        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({ type: "tabLongPress", target: route.key });
        };

        return (
          <TabButton
            key={route.key}
            label={options.title ?? config.label}
            icon={config.icon}
            iconFocused={config.iconFocused}
            isFocused={isFocused}
            onPress={onPress}
            onLongPress={onLongPress}
          />
        );
      })}
    </View>
  );
}

/** Icon + label + vertical padding in the custom tab bar. */
export const TAB_BAR_CONTENT_HEIGHT = 52;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    backgroundColor: TOKENS.colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: TOKENS.colors.border,
    paddingBottom: 4,
    paddingTop: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
  },
  tabInner: {
    alignItems: "center",
    gap: 4,
  },
  tabLabel: {
    fontSize: 11,
    color: TOKENS.colors.textSecondary,
    fontWeight: "500",
  },
  tabLabelFocused: {
    color: TOKENS.colors.primaryRose,
  },
});
