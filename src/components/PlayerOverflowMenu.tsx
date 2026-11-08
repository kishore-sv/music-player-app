import { Ionicons } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAudio } from "@/context/AudioContext";
import { useSongActions } from "@/context/SongActionsContext";
import { TOKENS } from "@/theme/tokens";
import type { LoopMode, ShuffleMode, Track } from "@/types";

const LOOP_OPTIONS: { mode: LoopMode; label: string }[] = [
  { mode: "OFF", label: "Loop off" },
  { mode: "ALL", label: "Loop album / playlist" },
  { mode: "ONE", label: "Loop current song" },
];

const SHUFFLE_OPTIONS: { mode: ShuffleMode; label: string }[] = [
  { mode: "OFF", label: "Shuffle off" },
  { mode: "REGULAR_SHUFFLE", label: "Shuffle" },
  { mode: "SMART_SHUFFLE", label: "Smart shuffle" },
];

interface PlayerOverflowMenuProps {
  track: Track;
}

export function PlayerOverflowMenu({ track }: PlayerOverflowMenuProps) {
  const insets = useSafeAreaInsets();
  const { openSongActions } = useSongActions();
  const { loopMode, shuffleMode, setLoopMode, setShuffleMode } = useAudio();
  const [visible, setVisible] = useState(false);

  const close = useCallback(() => setVisible(false), []);

  return (
    <>
      <Pressable
        onPress={() => setVisible(true)}
        hitSlop={12}
        android_ripple={null}
      >
        <Ionicons
          name="ellipsis-horizontal"
          size={24}
          color={TOKENS.colors.textPrimary}
        />
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <Pressable style={styles.backdrop} onPress={close} android_ripple={null}>
          <Pressable
            style={[styles.sheet, { marginBottom: insets.bottom + 12 }]}
            onPress={(e) => e.stopPropagation()}
            android_ripple={null}
          >
            <Text style={styles.sectionTitle}>Repeat</Text>
            {LOOP_OPTIONS.map((option) => (
              <Pressable
                key={option.mode}
                style={({ pressed }) => [
                  styles.row,
                  pressed && styles.rowPressed,
                ]}
                onPress={() => {
                  setLoopMode(option.mode);
                }}
                android_ripple={null}
              >
                <Text style={styles.rowLabel}>{option.label}</Text>
                {loopMode === option.mode ? (
                  <Ionicons
                    name="checkmark"
                    size={20}
                    color={TOKENS.colors.primaryRose}
                  />
                ) : null}
              </Pressable>
            ))}

            <Text style={[styles.sectionTitle, styles.sectionGap]}>
              Shuffle
            </Text>
            {SHUFFLE_OPTIONS.map((option) => (
              <Pressable
                key={option.mode}
                style={({ pressed }) => [
                  styles.row,
                  pressed && styles.rowPressed,
                ]}
                onPress={() => {
                  setShuffleMode(option.mode);
                }}
                android_ripple={null}
              >
                <Text style={styles.rowLabel}>{option.label}</Text>
                {shuffleMode === option.mode ? (
                  <Ionicons
                    name="checkmark"
                    size={20}
                    color={TOKENS.colors.primaryRose}
                  />
                ) : null}
              </Pressable>
            ))}

            <Pressable
              style={({ pressed }) => [
                styles.row,
                styles.sectionGap,
                pressed && styles.rowPressed,
              ]}
              onPress={() => {
                close();
                openSongActions(track);
              }}
              android_ripple={null}
            >
              <Text style={styles.rowLabel}>Add to playlist…</Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={TOKENS.colors.textSecondary}
              />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: TOKENS.colors.surfaceLight,
  },
  sectionTitle: {
    color: TOKENS.colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  sectionGap: {
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: TOKENS.colors.surfaceLight,
    paddingTop: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowPressed: {
    backgroundColor: TOKENS.colors.surfaceLight,
  },
  rowLabel: {
    color: TOKENS.colors.textPrimary,
    fontSize: 16,
    fontWeight: "500",
  },
});
