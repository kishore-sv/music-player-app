import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePlaylists } from "@/context/PlaylistContext";
import { TOKENS } from "@/theme/tokens";
import type { Playlist, Track } from "@/types";

type MenuView = "main" | "playlists" | "newPlaylist";

interface SongActionsMenuProps {
  track: Track | null;
  sourcePlaylistId?: string;
  onClose: () => void;
}

function MenuRow({
  label,
  icon,
  onPress,
  showChevron,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  showChevron?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
      onPress={onPress}
      android_ripple={null}
    >
      {icon ? (
        <Ionicons name={icon} size={20} color={TOKENS.colors.textSecondary} />
      ) : null}
      <Text style={styles.menuLabel}>{label}</Text>
      {showChevron ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={TOKENS.colors.textSecondary}
          style={styles.rowEndIcon}
        />
      ) : null}
    </Pressable>
  );
}

export function SongActionsMenu({
  track,
  sourcePlaylistId,
  onClose,
}: SongActionsMenuProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    playlists,
    addTrackToPlaylist,
    createPlaylist,
    isFavorite,
    toggleFavorite,
  } = usePlaylists();

  const [view, setView] = useState<MenuView>("main");
  const [newPlaylistName, setNewPlaylistName] = useState("");

  const visible = track != null;

  useEffect(() => {
    if (track) {
      setView("main");
      setNewPlaylistName("");
    }
  }, [track?.id]);

  const closeAll = useCallback(() => {
    setView("main");
    setNewPlaylistName("");
    onClose();
  }, [onClose]);

  const sourcePlaylist = useMemo(
    () => playlists.find((p) => p.id === sourcePlaylistId),
    [playlists, sourcePlaylistId],
  );

  const playlistChoices = useMemo(() => {
    const userLists = [...playlists].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    if (!sourcePlaylist) return userLists;
    return userLists.filter((p) => p.id !== sourcePlaylist.id);
  }, [playlists, sourcePlaylist]);

  const pickPlaylist = useCallback(
    async (playlist: Playlist) => {
      if (!track) return;
      await addTrackToPlaylist(playlist.id, track.id);
      closeAll();
    },
    [addTrackToPlaylist, closeAll, track],
  );

  const handleCreatePlaylist = useCallback(async () => {
    const name = newPlaylistName.trim();
    if (!name || !track) return;
    const playlistId = await createPlaylist(name);
    await addTrackToPlaylist(playlistId, track.id);
    closeAll();
  }, [addTrackToPlaylist, closeAll, createPlaylist, newPlaylistName, track]);

  const handleShare = useCallback(async () => {
    if (!track) return;
    try {
      await Share.share({
        message: `${track.title} — ${track.artist}`,
      });
    } finally {
      closeAll();
    }
  }, [closeAll, track]);

  const handleArtistInfo = useCallback(() => {
    if (!track) return;
    closeAll();
    router.push({
      pathname: "/search",
      params: { q: track.artist },
    });
  }, [closeAll, router, track]);

  const handleViewAlbum = useCallback(() => {
    if (!track?.album) return;
    closeAll();
    const albumId = `${track.album}::${track.artist}`;
    router.push(`/album/${encodeURIComponent(albumId)}`);
  }, [closeAll, router, track]);

  if (!track) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={closeAll}
    >
      <Pressable style={styles.backdrop} onPress={closeAll} android_ripple={null}>
        <Pressable
          style={[styles.sheet, { marginBottom: insets.bottom + 12 }]}
          onPress={(e) => e.stopPropagation()}
          android_ripple={null}
        >
          {view === "main" ? (
            <>
              <Text style={styles.sheetTitle} numberOfLines={1}>
                {track.title}
              </Text>
              <MenuRow
                label="Add to playlist"
                icon="add-circle-outline"
                showChevron
                onPress={() => setView("playlists")}
              />
              <MenuRow
                label="Show artist info"
                icon="person-outline"
                onPress={handleArtistInfo}
              />
              {track.album ? (
                <MenuRow
                  label="Go to album"
                  icon="albums-outline"
                  onPress={handleViewAlbum}
                />
              ) : null}
              <MenuRow
                label={
                  isFavorite(track.id)
                    ? "Remove from Favorites"
                    : "Add to Favorites"
                }
                icon={isFavorite(track.id) ? "heart" : "heart-outline"}
                onPress={() => {
                  void toggleFavorite(track.id);
                  closeAll();
                }}
              />
              <MenuRow
                label="Share"
                icon="share-outline"
                onPress={() => void handleShare()}
              />
            </>
          ) : null}

          {view === "playlists" ? (
            <>
              <Pressable
                style={styles.subHeader}
                onPress={() => setView("main")}
                android_ripple={null}
              >
                <Ionicons
                  name="chevron-back"
                  size={22}
                  color={TOKENS.colors.textPrimary}
                />
                <Text style={styles.subHeaderTitle}>Add to playlist</Text>
              </Pressable>
              <ScrollView
                style={styles.playlistScroll}
                keyboardShouldPersistTaps="handled"
              >
                {sourcePlaylist ? (
                  <MenuRow
                    label={`Current playlist · ${sourcePlaylist.name}`}
                    onPress={() => void pickPlaylist(sourcePlaylist)}
                  />
                ) : null}
                <MenuRow
                  label="New playlist"
                  icon="add"
                  onPress={() => setView("newPlaylist")}
                />
                {playlistChoices.map((playlist) => {
                  const contains = playlist.trackIds.includes(track.id);
                  return (
                    <Pressable
                      key={playlist.id}
                      style={({ pressed }) => [
                        styles.menuRow,
                        pressed && styles.menuRowPressed,
                      ]}
                      onPress={() => void pickPlaylist(playlist)}
                      android_ripple={null}
                    >
                      <Text style={styles.menuLabel}>{playlist.name}</Text>
                      {contains ? (
                        <Ionicons
                          name="checkmark"
                          size={20}
                          color={TOKENS.colors.primaryRose}
                          style={styles.rowEndIcon}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          {view === "newPlaylist" ? (
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
              <Pressable
                style={styles.subHeader}
                onPress={() => setView("playlists")}
                android_ripple={null}
              >
                <Ionicons
                  name="chevron-back"
                  size={22}
                  color={TOKENS.colors.textPrimary}
                />
                <Text style={styles.subHeaderTitle}>New playlist</Text>
              </Pressable>
              <TextInput
                style={styles.nameInput}
                placeholder="Playlist name"
                placeholderTextColor={TOKENS.colors.textSecondary}
                value={newPlaylistName}
                onChangeText={setNewPlaylistName}
                autoFocus
              />
              <Pressable
                style={[
                  styles.createButton,
                  !newPlaylistName.trim() && styles.createButtonDisabled,
                ]}
                disabled={!newPlaylistName.trim()}
                onPress={() => void handleCreatePlaylist()}
                android_ripple={null}
              >
                <Text style={styles.createButtonText}>Create and add song</Text>
              </Pressable>
            </KeyboardAvoidingView>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
    paddingHorizontal: 16,
  },
  sheet: {
    backgroundColor: TOKENS.colors.surface,
    borderRadius: 14,
    paddingVertical: 8,
    maxHeight: "70%",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: TOKENS.colors.surfaceLight,
  },
  sheetTitle: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: TOKENS.colors.surfaceLight,
    marginBottom: 4,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuRowPressed: {
    backgroundColor: TOKENS.colors.surfaceLight,
  },
  menuLabel: {
    flex: 1,
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
    fontWeight: "500",
  },
  rowEndIcon: {
    marginLeft: "auto",
  },
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: TOKENS.colors.surfaceLight,
  },
  subHeaderTitle: {
    color: TOKENS.colors.textPrimary,
    fontSize: 17,
    fontWeight: "600",
  },
  playlistScroll: {
    maxHeight: 360,
  },
  nameInput: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: TOKENS.colors.background,
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
  },
  createButton: {
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: TOKENS.colors.primaryRose,
    alignItems: "center",
  },
  createButtonDisabled: {
    opacity: 0.45,
  },
  createButtonText: {
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
  },
});
