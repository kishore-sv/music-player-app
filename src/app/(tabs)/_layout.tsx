import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedTabBar, type TabBarProps } from "@/components/AnimatedTabBar";
import { MiniPlayer } from "@/components/MiniPlayer";
import { TOKENS } from "@/theme/tokens";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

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
