import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { getInitials, getTrackAccentColor } from "@/lib/colorUtils";
import { TOKENS } from "@/theme/tokens";
import type { Track } from "@/types";

interface AlbumArtProps {
  track: Track | null;
  size: number;
  borderRadius?: number;
}

export function AlbumArt({ track, size, borderRadius = 8 }: AlbumArtProps) {
  const accent = getTrackAccentColor(track);

  if (track?.artworkUri) {
    return (
      <Image
        source={{ uri: track.artworkUri }}
        style={{ width: size, height: size, borderRadius }}
        contentFit="cover"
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
