import { FlashList } from "@shopify/flash-list";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AlbumArt } from "@/components/AlbumArt";
import { useAudio } from "@/context/AudioContext";
import { useLibrary } from "@/context/LibraryContext";
import { TOKENS } from "@/theme/tokens";
import type { AlbumGroup } from "@/types";

export default function AlbumsScreen() {
  const { albums } = useLibrary();
  const { playQueue } = useAudio();

  const handleAlbumPress = useCallback(
    (album: AlbumGroup) => {
      void playQueue(album.tracks, 0);
    },
    [playQueue],
  );

  return (
    <View style={styles.container}>
      <FlashList
        data={albums}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => handleAlbumPress(item)}
            android_ripple={null}
          >
            <AlbumArt
              track={item.tracks[0] ?? null}
              size={64}
              borderRadius={8}
            />
            <View style={styles.meta}>
              <Text style={styles.title} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {item.artist} · {item.tracks.length} songs
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No albums yet</Text>
            <Text style={styles.emptyText}>
              Albums are grouped from your local music files.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
  },
  subtitle: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: {
    color: TOKENS.colors.textPrimary,
    fontSize: 20,
    fontWeight: "700",
  },
  emptyText: {
    color: TOKENS.colors.textSecondary,
    fontSize: 15,
    textAlign: "center",
  },
});
