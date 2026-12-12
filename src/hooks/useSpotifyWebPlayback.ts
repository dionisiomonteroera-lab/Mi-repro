import { useCallback, useEffect, useRef, useState } from 'react';
import { RepeatMode, Track } from '../types/music';

interface SpotifySDKPlayerState {
  paused: boolean;
  position: number;
  duration: number;
  shuffle: boolean;
  repeat_mode: 0 | 1 | 2;
  track_window: {
    current_track?: {
      id: string | null;
      uri: string;
      name: string;
      duration_ms: number;
      artists: Array<{ name: string }>;
      album: {
        name: string;
        images: Array<{ url: string }>;
      };
    };
  };
}

interface SpotifySDKPlayerInstance {
  connect(): Promise<boolean>;
  disconnect(): void;
  activateElement(): Promise<void>;
  togglePlay(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seek(positionMs: number): Promise<void>;
  previousTrack(): Promise<void>;
  nextTrack(): Promise<void>;
  setVolume(volume: number): Promise<void>;
  addListener(event: 'ready' | 'not_ready', cb: (data: { device_id: string }) => void): void;
  addListener(
    event: 'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error',
    cb: (data: { message: string }) => void,
  ): void;
  addListener(
    event: 'player_state_changed',
    cb: (state: SpotifySDKPlayerState | null) => void,
  ): void;
}

declare global {
  interface Window {
    Spotify?: {
      Player: new (options: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifySDKPlayerInstance;
    };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

export interface UseSpotifyWebPlaybackOptions {
  enabled: boolean;
  initialVolume: number;
  onReady: (deviceId: string) => void;
  onStateChange: (state: {
    isPlaying: boolean;
    progressSec: number;
    shuffle: boolean;
    repeat: RepeatMode;
    track: Track | null;
  }) => void;
}

export function useSpotifyWebPlayback({
  enabled,
  initialVolume,
  onReady,
  onStateChange,
}: UseSpotifyWebPlaybackOptions) {
  const [sdkDeviceId, setSdkDeviceId] = useState<string | null>(null);
  const [sdkNeedsReconnect, setSdkNeedsReconnect] = useState<boolean>(false);
  const [sdkPremiumRequired, setSdkPremiumRequired] = useState<boolean>(false);
  const [sdkError, setSdkError] = useState<string | null>(null);

  const playerRef = useRef<SpotifySDKPlayerInstance | null>(null);
  const initialVolumeRef = useRef(initialVolume);
  const onReadyRef = useRef(onReady);
  const onStateChangeRef = useRef(onStateChange);

  useEffect(() => {
    initialVolumeRef.current = initialVolume;
  }, [initialVolume]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  }, [onStateChange]);

  useEffect(() => {
    if (!enabled) {
      if (playerRef.current) {
        playerRef.current.disconnect();
        playerRef.current = null;
      }
      setSdkDeviceId(null);
      setSdkNeedsReconnect(false);
      setSdkPremiumRequired(false);
      setSdkError(null);
      return;
    }

    let cancelled = false;

    const initPlayer = () => {
      if (cancelled || !window.Spotify || playerRef.current) return;

      const player = new window.Spotify.Player({
        name: 'Vespera Audio (This Browser)',
        volume: Math.max(0, Math.min(1, initialVolumeRef.current / 100)),
        getOAuthToken: async (cb) => {
          try {
            const res = await fetch('/api/spotify/sdk-token', {
              method: 'POST',
              credentials: 'include',
            });
            if (!res.ok) return;
            const data = (await res.json()) as { accessToken?: string };
            if (data.accessToken) cb(data.accessToken);
          } catch {
            // Ignore transient SDK token refresh errors
          }
        },
      });

      player.addListener('ready', ({ device_id }) => {
        if (cancelled) return;
        setSdkDeviceId(device_id);
        setSdkNeedsReconnect(false);
        setSdkError(null);
        onReadyRef.current(device_id);
      });

      player.addListener('not_ready', () => {
        if (cancelled) return;
        setSdkDeviceId(null);
      });

      player.addListener('authentication_error', () => {
        if (cancelled) return;
        setSdkNeedsReconnect(true);
        setSdkError(
          'Reconnect your Spotify account once so Vespera Audio can stream audio directly in this browser.',
        );
      });

      player.addListener('account_error', () => {
        if (cancelled) return;
        setSdkPremiumRequired(true);
        setSdkError(
          'Full-track Web Playback SDK streaming requires Spotify Premium. Using in-app Spotify Embed / Preview fallback.',
        );
      });

      player.addListener('initialization_error', ({ message }) => {
        if (cancelled) return;
        setSdkError(message || 'Browser audio playback initialization failed.');
      });

      player.addListener('playback_error', ({ message }) => {
        if (cancelled) return;
        if (message) setSdkError(message);
      });

      player.addListener('player_state_changed', (state) => {
        if (cancelled || !state) return;
        const ct = state.track_window.current_track;
        const mappedTrack: Track | null =
          ct && ct.id
            ? {
                id: ct.id,
                uri: ct.uri,
                title: ct.name,
                artist: ct.artists.map((a) => a.name).join(', ') || 'Unknown Artist',
                album: ct.album.name,
                durationSec: Math.max(1, Math.round((state.duration || ct.duration_ms) / 1000)),
                art: ct.album.images[0]?.url || '',
                playlistId: 'spotify-library',
                mood: 'ambient',
                bpm: 80,
                baseFreq: 164.81,
              }
            : null;

        const repeat: RepeatMode =
          state.repeat_mode === 2 ? 'one' : state.repeat_mode === 1 ? 'all' : 'off';

        onStateChangeRef.current({
          isPlaying: !state.paused,
          progressSec: Math.floor(state.position / 1000),
          shuffle: state.shuffle,
          repeat,
          track: mappedTrack,
        });
      });

      playerRef.current = player;
      player.connect();
    };

    if (window.Spotify) {
      initPlayer();
    } else {
      window.onSpotifyWebPlaybackSDKReady = initPlayer;
      if (!document.querySelector('script[data-spotify-sdk="1"]')) {
        const script = document.createElement('script');
        script.src = 'https://sdk.scdn.co/spotify-player.js';
        script.async = true;
        script.dataset['spotifySdk'] = '1';
        document.body.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (playerRef.current) {
        playerRef.current.disconnect();
        playerRef.current = null;
      }
    };
  }, [enabled]);

  const activateElement = useCallback(async () => {
    try {
      await playerRef.current?.activateElement();
    } catch {
      // Ignore if not supported
    }
  }, []);

  const setSdkVolume = useCallback(async (volumePercent: number) => {
    try {
      await playerRef.current?.setVolume(Math.max(0, Math.min(1, volumePercent / 100)));
    } catch {
      // Ignore
    }
  }, []);

  return {
    playerRef,
    sdkDeviceId,
    sdkReady: Boolean(sdkDeviceId),
    sdkNeedsReconnect,
    sdkPremiumRequired,
    sdkError,
    activateElement,
    setSdkVolume,
  };
}
