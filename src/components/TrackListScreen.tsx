import { FlashList } from "@shopify/flash-list";
import { useCallback } from "react";
import { StyleSheet, View } from "react-native";

import { SongListItem } from "@/components/SongListItem";
import { useAudio } from "@/context/AudioContext";
import { usePlaylists } from "@/context/PlaylistContext";
import { useTabScreenInsets } from "@/hooks/useTabScreenInsets";
import { TOKENS } from "@/theme/tokens";
import type { Track } from "@/types";

interface TrackListScreenProps {
  tracks: Track[];
  sourcePlaylistId?: string;
}

export function TrackListScreen({
  tracks,
  sourcePlaylistId,
}: TrackListScreenProps) {
  const { playTrack, currentTrack } = useAudio();
  const { isFavorite, toggleFavorite } = usePlaylists();
  const { listPaddingBottom } = useTabScreenInsets();

  const handlePress = useCallback(
    (track: Track) => {
      void playTrack(track, tracks);
    },
    [playTrack, tracks],
  );

  return (
    <View style={styles.container}>
      <FlashList
        data={tracks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: listPaddingBottom }}
        renderItem={({ item }) => (
          <SongListItem
            track={item}
            sourcePlaylistId={sourcePlaylistId}
            isPlaying={currentTrack?.id === item.id}
            isFavorite={isFavorite(item.id)}
            onPress={() => handlePress(item)}
            onToggleFavorite={() => void toggleFavorite(item.id)}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TOKENS.colors.background,
  },
});
