import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StyleSheet } from "react-native";

import { AudioProvider } from "@/context/AudioContext";
import { LibraryProvider } from "@/context/LibraryContext";
import { PlaylistProvider } from "@/context/PlaylistContext";
import { SongActionsProvider } from "@/context/SongActionsContext";
import "@/lib/backgroundAudio";
import { TOKENS } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: TOKENS.colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="album/[id]" />
      <Stack.Screen name="playlist/[id]" />
      <Stack.Screen
        name="player/modal"
        options={{
          presentation: "transparentModal",
          animation: "fade_from_bottom",
        }}
      />
    </Stack>
  );
}

function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <LibraryProvider>
      <PlaylistProvider>
        <SongActionsProvider>
          <AudioProvider>{children}</AudioProvider>
        </SongActionsProvider>
      </PlaylistProvider>
    </LibraryProvider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <AppProviders>
        <RootNavigator />
      </AppProviders>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
});
