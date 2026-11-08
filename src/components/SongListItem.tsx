import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useSongActions } from "@/context/SongActionsContext";
import { formatDuration } from "@/lib/colorUtils";
import { TOKENS } from "@/theme/tokens";
import type { Track } from "@/types";

import { AlbumArt } from "./AlbumArt";

interface SongListItemProps {
  track: Track;
  isPlaying?: boolean;
  isFavorite?: boolean;
  sourcePlaylistId?: string;
  onPress: () => void;
  onToggleFavorite?: () => void;
}

export function SongListItem({
  track,
  isPlaying = false,
  isFavorite = false,
  sourcePlaylistId,
  onPress,
  onToggleFavorite,
}: SongListItemProps) {
  const { openSongActions } = useSongActions();

  const openMenu = () => {
    openSongActions(track, { sourcePlaylistId });
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
      onLongPress={openMenu}
      delayLongPress={280}
      android_ripple={null}
    >
      <AlbumArt track={track} size={48} borderRadius={6} />
      <View style={styles.meta}>
        <Text
          style={[styles.title, isPlaying && styles.titleActive]}
          numberOfLines={1}
        >
          {track.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {track.artist} · {track.album}
        </Text>
      </View>
      <Text style={styles.duration}>{formatDuration(track.duration * 1000)}</Text>
      {onToggleFavorite ? (
        <Pressable
          onPress={onToggleFavorite}
          hitSlop={12}
          android_ripple={null}
        >
          <Ionicons
            name={isFavorite ? "heart" : "heart-outline"}
            size={20}
            color={isFavorite ? TOKENS.colors.primaryRose : TOKENS.colors.textSecondary}
          />
        </Pressable>
      ) : null}
      <Pressable onPress={openMenu} hitSlop={12} android_ripple={null}>
        <Ionicons
          name="ellipsis-vertical"
          size={20}
          color={TOKENS.colors.textSecondary}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  rowPressed: {
    backgroundColor: TOKENS.colors.surface,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
    fontWeight: "500",
  },
  titleActive: {
    color: TOKENS.colors.primaryRose,
  },
  subtitle: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
  },
  duration: {
    color: TOKENS.colors.textSecondary,
    fontSize: 13,
    marginRight: 4,
  },
});
