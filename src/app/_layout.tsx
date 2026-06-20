import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StyleSheet } from "react-native";

import { AudioProvider } from "@/context/AudioContext";
import { LibraryProvider, useLibrary } from "@/context/LibraryContext";
import { PlaylistProvider } from "@/context/PlaylistContext";
import "@/lib/backgroundAudio";
import { TOKENS } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { isReady } = useLibrary();

  useEffect(() => {
    if (isReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: TOKENS.colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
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
        <AudioProvider>{children}</AudioProvider>
      </PlaylistProvider>
    </LibraryProvider>
  );
}

export default function RootLayout() {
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
