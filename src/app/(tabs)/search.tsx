import { Ionicons } from "@expo/vector-icons";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { SongListItem } from "@/components/SongListItem";
import { useAudio } from "@/context/AudioContext";
import { useLibrary } from "@/context/LibraryContext";
import { usePlaylists } from "@/context/PlaylistContext";
import { useTabScreenInsets } from "@/hooks/useTabScreenInsets";
import { TOKENS } from "@/theme/tokens";
import type { Track } from "@/types";

function matchTrack(track: Track, query: string): boolean {
  const haystack = `${track.title} ${track.artist} ${track.album}`.toLowerCase();
  return haystack.includes(query);
}

export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState("");
  const { tracks } = useLibrary();
  const { playTrack, currentTrack } = useAudio();
  const { isFavorite, toggleFavorite } = usePlaylists();
  const { listPaddingBottom } = useTabScreenInsets();

  useEffect(() => {
    if (typeof q === "string" && q.trim().length > 0) {
      setQuery(q);
    }
  }, [q]);

  const results = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return tracks.filter((track) => matchTrack(track, trimmed));
  }, [query, tracks]);

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={TOKENS.colors.textSecondary} />
        <TextInput
          style={styles.input}
          placeholder="Artists, songs, albums"
          placeholderTextColor={TOKENS.colors.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
        />
      </View>

      {query.trim().length === 0 ? (
        <View style={styles.hint}>
          <Text style={styles.hintTitle}>Search your library</Text>
          <Text style={styles.hintText}>
            Find songs, artists, and albums stored on your device.
          </Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.hint}>
          <Text style={styles.hintTitle}>No results</Text>
          <Text style={styles.hintText}>Try a different search term.</Text>
        </View>
      ) : (
        <FlashList
          data={results}
          keyExtractor={(item) => item.id}
          estimatedItemSize={68}
          contentContainerStyle={{ paddingBottom: listPaddingBottom }}
          renderItem={({ item }) => (
            <SongListItem
              track={item}
              isPlaying={currentTrack?.id === item.id}
              isFavorite={isFavorite(item.id)}
              onPress={() => void playTrack(item, results)}
              onToggleFavorite={() => void toggleFavorite(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 12,
    backgroundColor: TOKENS.colors.surfaceLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
  },
  hint: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 8,
  },
  hintTitle: {
    color: TOKENS.colors.textPrimary,
    fontSize: 20,
    fontWeight: "700",
  },
  hintText: {
    color: TOKENS.colors.textSecondary,
    fontSize: 15,
    textAlign: "center",
  },
});
