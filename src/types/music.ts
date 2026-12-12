export type AuthMode = 'unauthenticated' | 'connected' | 'demo';

export type NavSection = 'now-playing' | 'my-playlists' | 'liked-songs' | 'search';

export type PlaylistFilter = 'all' | 'recent' | 'created';

export type RepeatMode = 'off' | 'all' | 'one';

export type PlaybackDeviceId = string;

export type SoundMood = 'ambient' | 'vinyl' | 'bass' | 'nordic' | 'soul';

export interface Track {
  id: string;
  uri?: string;
  previewUrl?: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  art: string;
  playlistId: string;
  mood: SoundMood;
  bpm: number;
  baseFreq: number;
}

export interface Playlist {
  id: string;
  uri?: string;
  title: string;
  description: string;
  trackCount: number;
  durationLabel: string;
  shortMeta: string;
  cover: string;
  isRecent: boolean;
  isCreatedByUser: boolean;
  tracks: Track[];
}

export interface PlaybackDevice {
  id: PlaybackDeviceId;
  label: string;
  type?: 'computer' | 'smartphone' | 'speaker';
  isActive?: boolean;
  volumePercent?: number;
}

export interface SpotifyUserProfile {
  id: string;
  displayName: string;
  email: string;
  product: string;
  avatar: string;
}
