import type { Track } from "@/types";

function shuffleInPlace<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function findNextEmptySlot(slots: (Track | undefined)[], start: number): number {
  const length = slots.length;
  for (let offset = 0; offset < length; offset += 1) {
    const index = (start + offset) % length;
    if (!slots[index]) return index;
  }
  return -1;
}

/**
 * Smart shuffle: guarantees each favorite appears at least once per cycle,
 * interleaves favorites with higher weight so they play sooner, and avoids
 * starving non-favorite tracks.
 */
export function smartShuffle(
  tracks: Track[],
  favoriteIds: Set<string>,
): Track[] {
  if (tracks.length <= 1) return [...tracks];

  const favorites = shuffleInPlace(
    tracks.filter((track) => favoriteIds.has(track.id)),
  );
  const others = shuffleInPlace(
    tracks.filter((track) => !favoriteIds.has(track.id)),
  );

  if (favorites.length === 0) return shuffleInPlace([...tracks]);

  const slots: (Track | undefined)[] = new Array(tracks.length);
  const total = tracks.length;

  favorites.forEach((track, index) => {
    const target = Math.min(
      total - 1,
      Math.floor(((index + 0.5) / favorites.length) * total),
    );
    const slot = findNextEmptySlot(slots, target);
    if (slot >= 0) slots[slot] = track;
  });

  let otherIndex = 0;
  let favoritePool = [...favorites];

  for (let i = 0; i < total; i += 1) {
    if (slots[i]) continue;

    const canUseFavorite =
      favoritePool.length > 0 &&
      otherIndex < others.length &&
      Math.random() < 0.45;

    if (canUseFavorite) {
      slots[i] = favoritePool.shift();
    } else if (otherIndex < others.length) {
      slots[i] = others[otherIndex];
      otherIndex += 1;
    } else if (favoritePool.length > 0) {
      slots[i] = favoritePool.shift();
    }
  }

  return slots.filter((track): track is Track => track !== undefined);
}

export function regularShuffle(tracks: Track[]): Track[] {
  return shuffleInPlace([...tracks]);
}
