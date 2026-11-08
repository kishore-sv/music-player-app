import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TAB_BAR_CONTENT_HEIGHT } from "@/components/AnimatedTabBar";
import { MINI_PLAYER_HEIGHT } from "@/components/MiniPlayer";
import { useAudio } from "@/context/AudioContext";

/** Scroll padding so the last row clears the mini player + tab bar. */
export function useTabScreenInsets(): { listPaddingBottom: number } {
  const insets = useSafeAreaInsets();
  const { currentTrack } = useAudio();
  const miniPlayer = currentTrack ? MINI_PLAYER_HEIGHT : 0;

  return {
    listPaddingBottom:
      miniPlayer + TAB_BAR_CONTENT_HEIGHT + insets.bottom + 16,
  };
}
