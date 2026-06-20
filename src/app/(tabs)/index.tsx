import { FlashList } from "@shopify/flash-list";
import { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { SongListItem } from "@/components/SongListItem";
import { useAudio } from "@/context/AudioContext";
import { useLibrary } from "@/context/LibraryContext";
import { usePlaylists } from "@/context/PlaylistContext";
import { TOKENS } from "@/theme/tokens";
import type { Track } from "@/types";

export default function SongsScreen() {
  const { tracks, isLoading, permissionDenied, refreshLibrary } = useLibrary();
  const { playTrack, currentTrack } = useAudio();
  const { isFavorite, toggleFavorite } = usePlaylists();

  const handlePress = useCallback(
    (track: Track) => {
      void playTrack(track, tracks);
    },
    [playTrack, tracks],
  );

  const renderItem = useCallback(
    ({ item }: { item: Track }) => (
      <SongListItem
        track={item}
        isPlaying={currentTrack?.id === item.id}
        isFavorite={isFavorite(item.id)}
        onPress={() => handlePress(item)}
        onToggleFavorite={() => void toggleFavorite(item.id)}
      />
    ),
    [currentTrack?.id, handlePress, isFavorite, toggleFavorite],
  );

  const listEmpty = useMemo(() => {
    if (isLoading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={TOKENS.colors.primaryRose} size="large" />
          <Text style={styles.emptyText}>Scanning your library…</Text>
        </View>
      );
    }

    if (permissionDenied) {
      return (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No access to music</Text>
          <Text style={styles.emptyText}>
            Grant media library permission to browse local songs.
          </Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => void refreshLibrary()}
            android_ripple={null}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>No songs found</Text>
        <Text style={styles.emptyText}>
          Download music to your device and it will appear here automatically.
        </Text>
      </View>
    );
  }, [isLoading, permissionDenied, refreshLibrary]);

  return (
    <View style={styles.container}>
      <FlashList
        data={tracks}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={listEmpty}
        contentContainerStyle={tracks.length === 0 ? styles.emptyList : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 8,
    minHeight: 300,
  },
  emptyList: {
    flexGrow: 1,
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
    lineHeight: 22,
  },
  retryButton: {
    marginTop: 12,
    backgroundColor: TOKENS.colors.primaryRose,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryText: {
    color: TOKENS.colors.textPrimary,
    fontWeight: "600",
  },
});
