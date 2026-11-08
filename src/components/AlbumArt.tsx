import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  displayableArtworkUri,
  resolveTrackArtwork,
} from "@/lib/artworkUri";
import { getInitials, getTrackAccentColor } from "@/lib/colorUtils";
import { TOKENS } from "@/theme/tokens";
import type { Track } from "@/types";

interface AlbumArtProps {
  track: Track | null;
  size: number;
  borderRadius?: number;
  artworkUri?: string;
}

export function AlbumArt({
  track,
  size,
  borderRadius = 8,
  artworkUri,
}: AlbumArtProps) {
  const accent = getTrackAccentColor(track);
  const [resolvedUri, setResolvedUri] = useState<string | undefined>(() =>
    displayableArtworkUri(artworkUri ?? track?.artworkUri),
  );
  const [failedUri, setFailedUri] = useState<string | null>(null);

  const imageUri =
    displayableArtworkUri(artworkUri) ??
    displayableArtworkUri(track?.artworkUri) ??
    resolvedUri;

  useEffect(() => {
    setFailedUri(null);
    const direct =
      displayableArtworkUri(artworkUri) ??
      displayableArtworkUri(track?.artworkUri);
    if (direct) {
      setResolvedUri(direct);
      return;
    }
    if (!track) {
      setResolvedUri(undefined);
      return;
    }

    let cancelled = false;
    setResolvedUri(undefined);
    void resolveTrackArtwork(track).then((uri) => {
      if (!cancelled) setResolvedUri(uri);
    });
    return () => {
      cancelled = true;
    };
  }, [
    track?.id,
    track?.uri,
    track?.artworkUri,
    track?.mediaLibraryId,
    track?.albumMediaId,
    artworkUri,
  ]);

  if (imageUri && failedUri !== imageUri) {
    return (
      <Image
        source={{ uri: imageUri }}
        style={{ width: size, height: size, borderRadius }}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={imageUri}
        onError={() => setFailedUri(imageUri)}
      />
    );
  }

  return (
    <View
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: accent,
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize: size * 0.32 }]}>
        {getInitials(track?.title ?? "?")}
      </Text>
    </View>
  );
}

interface PressableIconProps {
  name: keyof typeof Ionicons.glyphMap;
  size?: number;
  color?: string;
  onPress?: () => void;
}

export function PlayerIcon({
  name,
  size = 24,
  color = TOKENS.colors.textPrimary,
}: Omit<PressableIconProps, "onPress">) {
  return <Ionicons name={name} size={size} color={color} />;
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    color: TOKENS.colors.textPrimary,
    fontWeight: "700",
  },
});
