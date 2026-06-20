import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedTabBar, type TabBarProps } from "@/components/AnimatedTabBar";
import { MINI_PLAYER_HEIGHT, MiniPlayer } from "@/components/MiniPlayer";
import { useAudio } from "@/context/AudioContext";
import { TOKENS } from "@/theme/tokens";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { currentTrack } = useAudio();
  const miniPlayerOffset = currentTrack ? MINI_PLAYER_HEIGHT : 0;

  return (
    <View style={styles.container}>
      <Tabs
        tabBar={(props) => (
          <View style={{ paddingBottom: insets.bottom }}>
            <MiniPlayer />
            {/* expo-router tab bar props are compatible at runtime */}
            <AnimatedTabBar
              state={props.state}
              descriptors={props.descriptors}
              navigation={props.navigation as TabBarProps["navigation"]}
            />
          </View>
        )}
        screenOptions={{
          headerStyle: { backgroundColor: TOKENS.colors.background },
          headerTintColor: TOKENS.colors.textPrimary,
          headerTitleStyle: { fontWeight: "700" },
          sceneStyle: {
            backgroundColor: TOKENS.colors.background,
            paddingBottom: miniPlayerOffset + 56 + insets.bottom,
          },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Songs" }} />
        <Tabs.Screen name="playlists" options={{ title: "Playlists" }} />
        <Tabs.Screen name="search" options={{ title: "Search" }} />
        <Tabs.Screen name="albums" options={{ title: "Albums" }} />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
});
