import { Ionicons } from "@expo/vector-icons";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AlbumArt } from "@/components/AlbumArt";
import { useLibrary } from "@/context/LibraryContext";
import { useTabScreenInsets } from "@/hooks/useTabScreenInsets";
import { TOKENS } from "@/theme/tokens";
import type { AlbumGroup } from "@/types";

function matchAlbum(album: AlbumGroup, query: string): boolean {
  const haystack = `${album.title} ${album.artist}`.toLowerCase();
  return haystack.includes(query);
}

export default function AlbumsScreen() {
  const router = useRouter();
  const { albums } = useLibrary();
  const { listPaddingBottom } = useTabScreenInsets();
  const [query, setQuery] = useState("");

  const filteredAlbums = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return albums;
    return albums.filter((album) => matchAlbum(album, trimmed));
  }, [albums, query]);

  const listEmpty = useMemo(() => {
    if (albums.length === 0) {
      return (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No albums yet</Text>
          <Text style={styles.emptyText}>
            Albums are grouped from your local music files.
          </Text>
        </View>
      );
    }
    if (query.trim().length > 0) {
      return (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No results</Text>
          <Text style={styles.emptyText}>
            Try a different album or artist name.
          </Text>
        </View>
      );
    }
    return null;
  }, [albums.length, query]);

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={TOKENS.colors.textSecondary} />
        <TextInput
          style={styles.input}
          placeholder="Search albums, artists"
          placeholderTextColor={TOKENS.colors.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
        />
      </View>
      <FlashList
        data={filteredAlbums}
        keyExtractor={(item) => item.id}
        estimatedItemSize={88}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() =>
              router.push({
                pathname: "/album/[id]",
                params: { id: item.id },
              })
            }
            android_ripple={null}
          >
            <AlbumArt
              track={item.tracks[0] ?? null}
              artworkUri={item.artworkUri}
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
        ListEmptyComponent={listEmpty}
        contentContainerStyle={{ paddingBottom: listPaddingBottom }}
      />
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
    marginBottom: 4,
    marginTop: 4,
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
