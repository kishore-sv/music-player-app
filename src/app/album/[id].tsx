import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TrackListScreen } from "@/components/TrackListScreen";
import { useLibrary } from "@/context/LibraryContext";
import { TOKENS } from "@/theme/tokens";

export default function AlbumDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { albums } = useLibrary();

  const album = albums.find((a) => a.id === id);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} android_ripple={null}>
          <Ionicons name="chevron-back" size={28} color={TOKENS.colors.textPrimary} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>
            {album?.title ?? "Album"}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {album ? `${album.artist} · ${album.tracks.length} songs` : ""}
          </Text>
        </View>
      </View>

      {album ? (
        <TrackListScreen tracks={album.tracks} />
      ) : (
        <View style={styles.missing}>
          <Text style={styles.subtitle}>Album not found</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: TOKENS.colors.border,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: TOKENS.colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  subtitle: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
  },
  missing: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
