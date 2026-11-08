import { Ionicons } from "@expo/vector-icons";
import { FlashList } from "@shopify/flash-list";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useRouter } from "expo-router";

import { AlbumArt } from "@/components/AlbumArt";
import { useLibrary } from "@/context/LibraryContext";
import { usePlaylists } from "@/context/PlaylistContext";
import { useTabScreenInsets } from "@/hooks/useTabScreenInsets";
import { getFavoritesId } from "@/lib/storage";
import { TOKENS } from "@/theme/tokens";
import type { Playlist, PlaylistSortField } from "@/types";

const SORT_OPTIONS: { field: PlaylistSortField; label: string }[] = [
  { field: "name", label: "Name" },
  { field: "dateAdded", label: "Date Added" },
  { field: "songCount", label: "Song Count" },
];

export default function PlaylistsScreen() {
  const router = useRouter();
  const { getTrackById } = useLibrary();
  const {
    sortedPlaylists,
    sortField,
    setSortField,
    createPlaylist,
    deletePlaylist,
  } = usePlaylists();
  const { listPaddingBottom } = useTabScreenInsets();

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filterOpen, setFilterOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");

  const toggleScale = useSharedValue(1);
  const toggleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: toggleScale.value }],
  }));

  const data = useMemo(() => sortedPlaylists, [sortedPlaylists]);

  const renderGridItem = ({ item }: { item: Playlist }) => {
    const firstTrack = item.trackIds[0]
      ? getTrackById(item.trackIds[0])
      : undefined;

    return (
      <Pressable
        style={styles.gridItem}
        android_ripple={null}
        onPress={() =>
          router.push({
            pathname: "/playlist/[id]",
            params: { id: item.id },
          })
        }
        onLongPress={() => {
          if (!item.isSystem) void deletePlaylist(item.id);
        }}
      >
        {item.coverUri ? (
          <AlbumArt
            track={
              firstTrack ?? {
                id: item.id,
                mediaLibraryId: item.id,
                title: item.name,
                artist: "",
                album: "",
                duration: 0,
                uri: item.coverUri,
                artworkUri: item.coverUri,
              }
            }
            size={160}
            borderRadius={8}
          />
        ) : (
          <AlbumArt
            track={firstTrack ?? null}
            artworkUri={firstTrack?.artworkUri}
            size={160}
            borderRadius={8}
          />
        )}
        <Text style={styles.playlistName} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.playlistCount}>{item.trackIds.length} songs</Text>
      </Pressable>
    );
  };

  const renderListItem = ({ item }: { item: Playlist }) => {
    const firstTrack = item.trackIds[0]
      ? getTrackById(item.trackIds[0])
      : undefined;

    return (
      <Pressable
        style={styles.listItem}
        android_ripple={null}
        onPress={() =>
          router.push({
            pathname: "/playlist/[id]",
            params: { id: item.id },
          })
        }
        onLongPress={() => {
          if (!item.isSystem) void deletePlaylist(item.id);
        }}
      >
        <AlbumArt
          track={firstTrack ?? null}
          artworkUri={firstTrack?.artworkUri}
          size={56}
          borderRadius={6}
        />
        <View style={styles.listMeta}>
          <Text style={styles.playlistName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.playlistCount}>{item.trackIds.length} songs</Text>
        </View>
        {item.id === getFavoritesId() ? (
          <Ionicons name="heart" size={18} color={TOKENS.colors.primaryRose} />
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Pressable
          style={styles.filterButton}
          onPress={() => setFilterOpen(true)}
          android_ripple={null}
        >
          <Ionicons name="funnel-outline" size={16} color={TOKENS.colors.textPrimary} />
          <Text style={styles.filterText}>
            {SORT_OPTIONS.find((o) => o.field === sortField)?.label}
          </Text>
          <Ionicons name="chevron-down" size={14} color={TOKENS.colors.textSecondary} />
        </Pressable>

        <View style={styles.toolbarRight}>
          <Pressable
            onPress={() => setCreateOpen(true)}
            android_ripple={null}
          >
            <Ionicons name="add-circle-outline" size={26} color={TOKENS.colors.primaryRose} />
          </Pressable>
          <Pressable
            onPress={() => setViewMode((m) => (m === "grid" ? "list" : "grid"))}
            onPressIn={() => {
              toggleScale.value = withSpring(0.92, TOKENS.springs.appleBouncy);
            }}
            onPressOut={() => {
              toggleScale.value = withSpring(1, TOKENS.springs.appleBouncy);
            }}
            android_ripple={null}
          >
            <Animated.View style={toggleStyle}>
              <Ionicons
                name={viewMode === "grid" ? "list-outline" : "grid-outline"}
                size={24}
                color={TOKENS.colors.textPrimary}
              />
            </Animated.View>
          </Pressable>
        </View>
      </View>

      <FlashList
        data={data}
        numColumns={viewMode === "grid" ? 2 : 1}
        key={viewMode}
        renderItem={viewMode === "grid" ? renderGridItem : renderListItem}
        keyExtractor={(item) => item.id}
        estimatedItemSize={viewMode === "grid" ? 180 : 72}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: listPaddingBottom },
        ]}
      />

      <Modal visible={filterOpen} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setFilterOpen(false)}>
          <View style={styles.dropdown}>
            {SORT_OPTIONS.map((option) => (
              <Pressable
                key={option.field}
                style={styles.dropdownItem}
                onPress={() => {
                  setSortField(option.field);
                  setFilterOpen(false);
                }}
                android_ripple={null}
              >
                <Text
                  style={[
                    styles.dropdownText,
                    sortField === option.field && styles.dropdownTextActive,
                  ]}
                >
                  {option.label}
                </Text>
                {sortField === option.field ? (
                  <Ionicons name="checkmark" size={18} color={TOKENS.colors.primaryRose} />
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={createOpen} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setCreateOpen(false)}>
          <Pressable style={styles.createModal} onPress={() => {}} android_ripple={null}>
            <Text style={styles.createTitle}>New Playlist</Text>
            <TextInput
              style={styles.input}
              placeholder="Playlist name"
              placeholderTextColor={TOKENS.colors.textSecondary}
              value={newName}
              onChangeText={setNewName}
              autoFocus
            />
            <Pressable
              style={styles.createButton}
              onPress={() => {
                if (newName.trim()) {
                  void createPlaylist(newName.trim());
                  setNewName("");
                  setCreateOpen(false);
                }
              }}
              android_ripple={null}
            >
              <Text style={styles.createButtonText}>Create</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: TOKENS.colors.surfaceLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  filterText: {
    color: TOKENS.colors.textPrimary,
    fontSize: 14,
    fontWeight: "500",
  },
  toolbarRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
  gridItem: {
    flex: 1,
    margin: 6,
    gap: 8,
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  listMeta: {
    flex: 1,
    gap: 2,
  },
  playlistName: {
    color: TOKENS.colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  playlistCount: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-start",
    paddingTop: 120,
    paddingHorizontal: 16,
  },
  dropdown: {
    backgroundColor: TOKENS.colors.surfaceLight,
    borderRadius: 14,
    overflow: "hidden",
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: TOKENS.colors.border,
  },
  dropdownText: {
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
  },
  dropdownTextActive: {
    color: TOKENS.colors.primaryRose,
    fontWeight: "600",
  },
  createModal: {
    backgroundColor: TOKENS.colors.surface,
    borderRadius: 16,
    padding: 20,
    gap: 16,
    marginTop: 80,
  },
  createTitle: {
    color: TOKENS.colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  input: {
    backgroundColor: TOKENS.colors.surfaceLight,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
  },
  createButton: {
    backgroundColor: TOKENS.colors.primaryRose,
    borderRadius: 24,
    paddingVertical: 12,
    alignItems: "center",
  },
  createButtonText: {
    color: TOKENS.colors.textPrimary,
    fontWeight: "700",
    fontSize: 16,
  },
});
