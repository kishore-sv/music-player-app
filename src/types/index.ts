export interface Track {
  id: string;
  mediaLibraryId: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  uri: string;
  artworkUri?: string;
}

export interface AlbumGroup {
  id: string;
  title: string;
  artist: string;
  artworkUri?: string;
  tracks: Track[];
}

export type LoopMode = "OFF" | "ALL" | "ONE";
export type ShuffleMode = "OFF" | "REGULAR_SHUFFLE" | "SMART_SHUFFLE";

export interface PlaybackState {
  isPlaying: boolean;
  position: number;
  duration: number;
  isLoading: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  coverUri?: string;
  createdAt: number;
  isSystem?: boolean;
}

export type PlaylistSortField = "name" | "dateAdded" | "songCount";

export interface PlaylistSortOption {
  field: PlaylistSortField;
  label: string;
}
