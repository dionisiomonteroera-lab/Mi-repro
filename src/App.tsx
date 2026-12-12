import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { vesperaAudio } from './audio/vesperaSynth';
import { useSpotifyWebPlayback } from './hooks/useSpotifyWebPlayback';
import { BottomUtilityBar } from './components/BottomUtilityBar';
import { ConnectOnboardingView } from './components/ConnectOnboardingView';
import { ConnectSpotifyModal } from './components/ConnectSpotifyModal';
import { LikedSongsView } from './components/LikedSongsView';
import { MyPlaylistsView } from './components/MyPlaylistsView';
import { NowPlayingView } from './components/NowPlayingView';
import { QueueDrawer } from './components/QueueDrawer';
import { SearchView } from './components/SearchView';
import { Sidebar } from './components/Sidebar';
import { TopContextBar } from './components/TopContextBar';
import {
  ALL_TRACKS,
  INITIAL_LIKED_IDS,
  PLAYBACK_DEVICES,
  PLAYLISTS,
} from './data/catalog';
import {
  AuthMode,
  NavSection,
  PlaybackDevice,
  PlaybackDeviceId,
  Playlist,
  RepeatMode,
  SpotifyUserProfile,
  Track,
} from './types/music';

const STORAGE_KEYS = {
  demoMode: 'vespera_demo_mode',
  likedIds: 'vespera_liked_ids',
  volume: 'vespera_volume',
  device: 'vespera_device',
};

interface SpotifyOverviewPayload {
  playlists: Playlist[];
  likedTracks: Track[];
  devices: PlaybackDevice[];
  playback: {
    isPlaying: boolean;
    progressSec: number;
    shuffle: boolean;
    repeat: RepeatMode;
    deviceId: string;
    volumePercent: number;
    track: Track | null;
  } | null;
}

export default function App() {
  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    return localStorage.getItem(STORAGE_KEYS.demoMode) === '1'
      ? 'demo'
      : 'unauthenticated';
  });
  const [spotifyUser, setSpotifyUser] = useState<SpotifyUserProfile | null>(null);
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<Playlist[]>([]);
  const [spotifyLikedTracks, setSpotifyLikedTracks] = useState<Track[]>([]);
  const [spotifyDevices, setSpotifyDevices] = useState<PlaybackDevice[]>([]);
  const [spotifyCurrentTrack, setSpotifyCurrentTrack] = useState<Track | null>(null);
  const [spotifyConfigured, setSpotifyConfigured] = useState<boolean | undefined>(undefined);
  const [spotifyRedirectUri, setSpotifyRedirectUri] = useState<string | undefined>(undefined);
  const [authServerError, setAuthServerError] = useState<string | null>(null);
  const [spotifyNotice, setSpotifyNotice] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('now-playing');
  const [activePlaylistId, setActivePlaylistId] = useState<string>('late-night');
  const [featuredPlaylistId, setFeaturedPlaylistId] = useState<string>('late-night');
  const [currentTrackId, setCurrentTrackId] = useState<string>('midnight-resonance');
  const [currentSec, setCurrentSec] = useState<number>(102);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');

  const [volume, setVolume] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.volume);
    const parsed = saved ? parseInt(saved, 10) : 72;
    return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 72;
  });
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [selectedDevice, setSelectedDevice] = useState<PlaybackDeviceId>(() => {
    return localStorage.getItem(STORAGE_KEYS.device) || 'desktop';
  });

  const [likedTrackIds, setLikedTrackIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.likedIds);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback
    }
    return INITIAL_LIKED_IDS;
  });

  const [manualQueue, setManualQueue] = useState<Track[]>([]);
  const [queueOpen, setQueueOpen] = useState<boolean>(false);
  const [connectModalOpen, setConnectModalOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [loadingPlaylistIds, setLoadingPlaylistIds] = useState<Record<string, boolean>>({});
  const [playlistErrors, setPlaylistErrors] = useState<Record<string, string>>({});
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);

  const loadPlaylistTracks = useCallback(async (playlistId: string): Promise<Track[] | null> => {
    setLoadingPlaylistIds((prev) => ({ ...prev, [playlistId]: true }));
    setPlaylistErrors((prev) => {
      if (!prev[playlistId]) return prev;
      const next = { ...prev };
      delete next[playlistId];
      return next;
    });
    try {
      const res = await fetch(
        `/api/spotify/playlist/${encodeURIComponent(playlistId)}/tracks`,
        { credentials: 'include' }
      );
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setPlaylistErrors((prev) => ({
          ...prev,
          [playlistId]: errData.error || `Failed to load playlist tracks (HTTP ${res.status}).`,
        }));
        return null;
      }
      const data = (await res.json()) as { tracks?: Track[]; total?: number };
      if (!data.tracks) return null;
      setSpotifyPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const nextCount =
            typeof data.total === 'number' && data.total > 0 ? data.total : data.tracks!.length;
          return {
            ...pl,
            trackCount: pl.trackCount > 0 ? pl.trackCount : nextCount,
            durationLabel: `${pl.trackCount > 0 ? pl.trackCount : nextCount} tracks`,
            shortMeta: `${pl.trackCount > 0 ? pl.trackCount : nextCount} TRACKS`,
            tracks: data.tracks!,
          };
        })
      );
      return data.tracks;
    } catch {
      setPlaylistErrors((prev) => ({
        ...prev,
        [playlistId]: 'Network error while loading playlist tracks.',
      }));
      return null;
    } finally {
      setLoadingPlaylistIds((prev) => ({ ...prev, [playlistId]: false }));
    }
  }, []);

  const loadSpotifyOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/spotify/overview', { credentials: 'include' });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401) {
          setAuthMode('unauthenticated');
          setSpotifyUser(null);
        }
        setSpotifyNotice(
          errData.error || `Could not load Spotify library data (HTTP ${res.status}).`
        );
        return;
      }
      const data = (await res.json()) as SpotifyOverviewPayload;

      let firstTracksPromise: Promise<Track[] | null> | null = null;
      if (data.playlists.length > 0) {
        setSpotifyPlaylists(data.playlists);
        const preferred =
          data.playlists.find((p) => p.isCreatedByUser && p.trackCount > 0) ||
          data.playlists.find((p) => p.isCreatedByUser) ||
          data.playlists.find((p) => p.trackCount > 0) ||
          data.playlists[0];
        setActivePlaylistId(preferred.id);
        setFeaturedPlaylistId(preferred.id);
        firstTracksPromise = loadPlaylistTracks(preferred.id);
      }

      setSpotifyLikedTracks(data.likedTracks);
      setLikedTrackIds(data.likedTracks.map((t) => t.id));
      setSpotifyDevices(data.devices);

      const activeDev = data.devices.find((d) => d.isActive) || data.devices[0];
      if (activeDev) {
        setSelectedDevice(activeDev.id);
      } else {
        setSelectedDevice('');
      }

      if (data.playback) {
        setIsPlaying(data.playback.isPlaying);
        setCurrentSec(data.playback.progressSec);
        setIsShuffle(data.playback.shuffle);
        setRepeatMode(data.playback.repeat);
        setVolume(data.playback.volumePercent);
        if (data.playback.track) {
          setSpotifyCurrentTrack(data.playback.track);
          setCurrentTrackId(data.playback.track.id);
        }
      } else if (data.likedTracks.length > 0) {
        setSpotifyCurrentTrack(data.likedTracks[0]);
        setCurrentTrackId(data.likedTracks[0].id);
        setCurrentSec(0);
      } else if (firstTracksPromise) {
        const tracks = await firstTracksPromise;
        if (tracks && tracks.length > 0) {
          setSpotifyCurrentTrack(tracks[0]);
          setCurrentTrackId(tracks[0].id);
          setCurrentSec(0);
        }
      }
    } catch {
      setSpotifyNotice('Could not load Spotify library data.');
    }
  }, [loadPlaylistTracks]);

  const checkAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (!res.ok) {
        setAuthServerError(
          `Auth server returned HTTP ${res.status}. Verify serverless API deployment and environment variables.`
        );
        return;
      }
      setAuthServerError(null);
      const status = (await res.json()) as {
        connected: boolean;
        configured?: boolean;
        redirectUri?: string;
        apiError?: string;
        user?: SpotifyUserProfile;
      };
      if (typeof status.configured === 'boolean') {
        setSpotifyConfigured(status.configured);
      }
      if (status.redirectUri) {
        setSpotifyRedirectUri(status.redirectUri);
      }
      if (status.apiError) {
        setSpotifyNotice(status.apiError);
      }
      if (status.connected) {
        localStorage.removeItem(STORAGE_KEYS.demoMode);
        setAuthMode('connected');
        setSpotifyUser(status.user || null);
        await loadSpotifyOverview();
      }
    } catch {
      setAuthServerError('Unable to reach /api/auth/status.');
    }
  }, [loadSpotifyOverview]);

  // Check existing Spotify OAuth session cookie on mount
  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const refreshSpotifyPlayback = useCallback(async () => {
    try {
      const res = await fetch('/api/spotify/playback', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        playback: SpotifyOverviewPayload['playback'];
        devices: PlaybackDevice[];
      };
      setSpotifyDevices(data.devices);

      if (data.devices.length > 0) {
        setSelectedDevice((prev) => {
          if (prev && data.devices.some((d) => d.id === prev)) return prev;
          const nextDev = data.devices.find((d) => d.isActive) || data.devices[0];
          return nextDev ? nextDev.id : '';
        });
        setSpotifyNotice((prev) =>
          prev && /no active spotify device/i.test(prev) ? null : prev
        );
      } else {
        setSelectedDevice('');
      }

      if (data.playback) {
        setIsPlaying(data.playback.isPlaying);
        setCurrentSec(data.playback.progressSec);
        setIsShuffle(data.playback.shuffle);
        setRepeatMode(data.playback.repeat);
        if (data.playback.deviceId) {
          setSelectedDevice(data.playback.deviceId);
        }
        if (data.playback.track) {
          setSpotifyCurrentTrack(data.playback.track);
          setCurrentTrackId(data.playback.track.id);
        }
      }
    } catch {
      // Ignore transient poll errors
    }
  }, []);

  // Poll real Spotify playback every 5s while connected
  useEffect(() => {
    if (authMode !== 'connected') return;

    const timer = window.setInterval(refreshSpotifyPlayback, 5000);
    return () => window.clearInterval(timer);
  }, [authMode, refreshSpotifyPlayback]);

  const handleSdkReady = useCallback((deviceId: string) => {
    setSelectedDevice((prev) => prev || deviceId);
    setSpotifyNotice((prev) =>
      prev && /no active spotify device/i.test(prev) ? null : prev
    );
  }, []);

  const handleSdkStateChange = useCallback(
    (state: {
      isPlaying: boolean;
      progressSec: number;
      shuffle: boolean;
      repeat: RepeatMode;
      track: Track | null;
    }) => {
      setIsPlaying(state.isPlaying);
      setCurrentSec(state.progressSec);
      setIsShuffle(state.shuffle);
      setRepeatMode(state.repeat);
      if (state.track) {
        setSpotifyCurrentTrack(state.track);
        setCurrentTrackId(state.track.id);
      }
    },
    []
  );

  const sdkEnabled =
    authMode === 'connected' && (!spotifyUser || spotifyUser.product === 'premium');

  const {
    playerRef: sdkPlayerRef,
    sdkDeviceId,
    sdkReady,
    sdkNeedsReconnect,
    sdkError,
    activateElement: activateSdkElement,
    setSdkVolume,
  } = useSpotifyWebPlayback({
    enabled: sdkEnabled,
    initialVolume: volume,
    onReady: handleSdkReady,
    onStateChange: handleSdkStateChange,
  });

  useEffect(() => {
    if (sdkError && authMode === 'connected') {
      setSpotifyNotice(sdkError);
    }
  }, [sdkError, authMode]);

  const activePlaylistsList =
    authMode === 'connected' && spotifyPlaylists.length > 0 ? spotifyPlaylists : PLAYLISTS;

  const activeDevicesList = useMemo(() => {
    if (authMode !== 'connected') return PLAYBACK_DEVICES;
    if (sdkDeviceId && !spotifyDevices.some((d) => d.id === sdkDeviceId)) {
      return [
        {
          id: sdkDeviceId,
          label: 'Vespera Audio (This Browser)',
          isActive: selectedDevice === sdkDeviceId || spotifyDevices.length === 0,
          volumePercent: volume,
        },
        ...spotifyDevices,
      ];
    }
    return spotifyDevices;
  }, [authMode, sdkDeviceId, spotifyDevices, selectedDevice, volume]);

  const allLibraryTracks = useMemo(() => {
    if (authMode !== 'connected') return ALL_TRACKS;
    const map = new Map<string, Track>();
    spotifyPlaylists.forEach((pl) => pl.tracks.forEach((t) => map.set(t.id, t)));
    spotifyLikedTracks.forEach((t) => map.set(t.id, t));
    if (spotifyCurrentTrack) map.set(spotifyCurrentTrack.id, spotifyCurrentTrack);
    return map.size > 0 ? Array.from(map.values()) : ALL_TRACKS;
  }, [authMode, spotifyPlaylists, spotifyLikedTracks, spotifyCurrentTrack]);

  const activePlaylist = useMemo(
    () =>
      activePlaylistsList.find((p) => p.id === activePlaylistId) ||
      activePlaylistsList[0] ||
      PLAYLISTS[0],
    [activePlaylistsList, activePlaylistId]
  );

  const currentTrack = useMemo(() => {
    if (authMode === 'connected' && spotifyCurrentTrack) {
      return spotifyCurrentTrack;
    }
    return (
      allLibraryTracks.find((t) => t.id === currentTrackId) ||
      activePlaylist.tracks[0] ||
      ALL_TRACKS[0]
    );
  }, [authMode, spotifyCurrentTrack, allLibraryTracks, currentTrackId, activePlaylist]);

  const likedTracks = useMemo(() => {
    if (authMode === 'connected') {
      return spotifyLikedTracks.filter((t) => likedTrackIds.includes(t.id));
    }
    return ALL_TRACKS.filter((t) => likedTrackIds.includes(t.id));
  }, [authMode, spotifyLikedTracks, likedTrackIds]);

  const upNextTracks = useMemo(() => {
    const idx = activePlaylist.tracks.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return activePlaylist.tracks;
    return activePlaylist.tracks.slice(idx + 1);
  }, [activePlaylist, currentTrack]);

  // Persist local demo preferences
  useEffect(() => {
    if (authMode === 'demo') {
      localStorage.setItem(STORAGE_KEYS.demoMode, '1');
      localStorage.setItem(STORAGE_KEYS.likedIds, JSON.stringify(likedTrackIds));
    }
  }, [authMode, likedTrackIds]);

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
    }
    setIsPreviewPlaying(false);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.volume, String(volume));
    vesperaAudio.setVolume(volume, isMuted);
    setSdkVolume(isMuted ? 0 : volume);
    if (previewAudioRef.current) {
      previewAudioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume, isMuted, setSdkVolume]);

  useEffect(() => {
    if (selectedDevice) {
      localStorage.setItem(STORAGE_KEYS.device, selectedDevice);
    }
  }, [selectedDevice]);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    };
  }, []);

  // Web Audio synth only runs in Demo Mode (Spotify mode uses SDK, preview, or user's Spotify device)
  useEffect(() => {
    if (authMode === 'demo' && isPlaying) {
      vesperaAudio.start(currentTrack);
    } else {
      vesperaAudio.pause();
    }
    if (authMode !== 'connected') {
      stopPreviewAudio();
    }
  }, [authMode, isPlaying, currentTrack, stopPreviewAudio]);

  const sendSpotifyCommand = useCallback(
    async (endpoint: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) => {
      try {
        const res = await fetch(endpoint, {
          method,
          credentials: 'include',
          headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setSpotifyNotice(
            data.error ||
              'Open Spotify on a device (Desktop, Phone, or Web Player) to control playback.'
          );
          return false;
        }
        setSpotifyNotice(null);
        return true;
      } catch {
        setSpotifyNotice('Failed to send playback command to Spotify.');
        return false;
      }
    },
    []
  );

  const playPreviewUrl = useCallback(
    async (track: Track) => {
      if (!track.previewUrl) return false;
      try {
        if (!previewAudioRef.current) {
          previewAudioRef.current = new Audio();
        }
        const audio = previewAudioRef.current;
        audio.src = track.previewUrl;
        audio.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume / 100));
        audio.ontimeupdate = () => {
          setCurrentSec(Math.floor(audio.currentTime));
        };
        audio.onended = () => {
          setIsPlaying(false);
          setIsPreviewPlaying(false);
        };
        await audio.play();
        setIsPlaying(true);
        setIsPreviewPlaying(true);
        return true;
      } catch {
        return false;
      }
    },
    [isMuted, volume]
  );

  const startTrack = useCallback(
    async (track: Track, playlistId: string, startSec = 0) => {
      setActivePlaylistId(playlistId);
      setFeaturedPlaylistId(playlistId);
      setCurrentTrackId(track.id);
      setCurrentSec(startSec);

      if (authMode === 'connected') {
        await activateSdkElement();
        stopPreviewAudio();
        setSpotifyCurrentTrack(track);

        const targetDeviceId = selectedDevice || sdkDeviceId || undefined;
        if (targetDeviceId) {
          const ok = await sendSpotifyCommand('/api/spotify/play', 'POST', {
            uris: track.uri ? [track.uri] : undefined,
            deviceId: targetDeviceId,
          });
          if (ok) {
            setIsPlaying(true);
            return;
          }
        }

        if (track.previewUrl && (await playPreviewUrl(track))) {
          setSpotifyNotice(null);
          return;
        }

        setActiveNav('now-playing');
        setIsPlaying(false);
        if (!targetDeviceId) {
          setSpotifyNotice(
            sdkNeedsReconnect
              ? 'Click Reconnect to stream full tracks in this browser, or press play in the In-App Spotify Player below.'
              : 'Use the In-App Spotify Player below to listen directly in Vespera Audio.'
          );
        }
      } else {
        vesperaAudio.resumeIfNeeded();
        setIsPlaying(true);
      }
    },
    [
      authMode,
      activateSdkElement,
      stopPreviewAudio,
      selectedDevice,
      sdkDeviceId,
      sendSpotifyCommand,
      playPreviewUrl,
      sdkNeedsReconnect,
    ]
  );

  const handleNext = useCallback(
    async (fromAutoAdvance = false) => {
      if (authMode === 'connected' && !fromAutoAdvance) {
        if (sdkReady && selectedDevice === sdkDeviceId && sdkPlayerRef.current) {
          try {
            await sdkPlayerRef.current.nextTrack();
            return;
          } catch {
            // Fall through
          }
        }
        if (selectedDevice || sdkDeviceId) {
          const ok = await sendSpotifyCommand('/api/spotify/next', 'POST');
          if (ok) {
            setTimeout(() => {
              fetch('/api/spotify/playback', { credentials: 'include' })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => {
                  if (data?.playback?.track) {
                    setSpotifyCurrentTrack(data.playback.track);
                    setCurrentTrackId(data.playback.track.id);
                    setCurrentSec(data.playback.progressSec || 0);
                  }
                })
                .catch(() => {});
            }, 350);
          }
          return;
        }
      }

      if (manualQueue.length > 0) {
        const [nextTrack, ...rest] = manualQueue;
        setManualQueue(rest);
        startTrack(nextTrack, nextTrack.playlistId, 0);
        return;
      }

      const list = activePlaylist.tracks;
      if (list.length === 0) return;
      const idx = list.findIndex((t) => t.id === currentTrack.id);

      if (isShuffle && list.length > 1) {
        let randomIdx = Math.floor(Math.random() * list.length);
        if (randomIdx === idx) randomIdx = (idx + 1) % list.length;
        startTrack(list[randomIdx], activePlaylist.id, 0);
        return;
      }

      if (idx < list.length - 1) {
        startTrack(list[idx + 1], activePlaylist.id, 0);
      } else if (repeatMode === 'all' || !fromAutoAdvance) {
        startTrack(list[0], activePlaylist.id, 0);
      } else {
        setIsPlaying(false);
        setCurrentSec(currentTrack.durationSec);
      }
    },
    [
      authMode,
      sdkReady,
      selectedDevice,
      sdkDeviceId,
      sdkPlayerRef,
      sendSpotifyCommand,
      manualQueue,
      activePlaylist,
      currentTrack,
      isShuffle,
      repeatMode,
      startTrack,
    ]
  );

  const handlePrev = useCallback(async () => {
    if (authMode === 'connected') {
      if (sdkReady && selectedDevice === sdkDeviceId && sdkPlayerRef.current) {
        try {
          await sdkPlayerRef.current.previousTrack();
          return;
        } catch {
          // Fall through
        }
      }
      if (selectedDevice || sdkDeviceId) {
        const ok = await sendSpotifyCommand('/api/spotify/previous', 'POST');
        if (ok) {
          setTimeout(() => {
            fetch('/api/spotify/playback', { credentials: 'include' })
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => {
                if (data?.playback?.track) {
                  setSpotifyCurrentTrack(data.playback.track);
                  setCurrentTrackId(data.playback.track.id);
                  setCurrentSec(data.playback.progressSec || 0);
                }
              })
              .catch(() => {});
          }, 350);
        }
        return;
      }
    }

    if (currentSec > 3) {
      setCurrentSec(0);
      return;
    }
    const list = activePlaylist.tracks;
    if (list.length === 0) return;
    const idx = list.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = (idx - 1 + list.length) % list.length;
    startTrack(list[prevIdx], activePlaylist.id, 0);
  }, [
    authMode,
    sdkReady,
    selectedDevice,
    sdkDeviceId,
    sdkPlayerRef,
    sendSpotifyCommand,
    currentSec,
    activePlaylist,
    currentTrack,
    startTrack,
  ]);

  // Playback progress ticker
  useEffect(() => {
    if (authMode === 'unauthenticated' || !isPlaying) return;

    const timer = window.setInterval(() => {
      setCurrentSec((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          if (authMode === 'connected') return currentTrack.durationSec;
          if (repeatMode === 'one') return 0;
          handleNext(true);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [authMode, isPlaying, currentTrack.durationSec, repeatMode, handleNext]);

  const handleSpotifyConnected = useCallback(async () => {
    vesperaAudio.pause();
    localStorage.removeItem(STORAGE_KEYS.demoMode);
    setConnectModalOpen(false);
    setSpotifyNotice(null);
    await checkAuthStatus();
  }, [checkAuthStatus]);

  const handleContinueDemo = () => {
    stopPreviewAudio();
    vesperaAudio.resumeIfNeeded();
    localStorage.setItem(STORAGE_KEYS.demoMode, '1');
    setAuthMode('demo');
    setSpotifyUser(null);
    setSpotifyNotice(null);
    setActivePlaylistId('late-night');
    setFeaturedPlaylistId('late-night');
    setCurrentTrackId('midnight-resonance');
    setCurrentSec(102);
    setSelectedDevice('desktop');
    setLikedTrackIds(INITIAL_LIKED_IDS);
    setConnectModalOpen(false);
    setIsPlaying(true);
  };

  const handleDisconnect = async () => {
    setIsPlaying(false);
    stopPreviewAudio();
    vesperaAudio.pause();
    localStorage.removeItem(STORAGE_KEYS.demoMode);
    if (authMode === 'connected') {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(
        () => {}
      );
    }
    setSpotifyUser(null);
    setSpotifyPlaylists([]);
    setSpotifyLikedTracks([]);
    setSpotifyDevices([]);
    setSpotifyCurrentTrack(null);
    setSpotifyNotice(null);
    setConnectModalOpen(false);
    setQueueOpen(false);
    setAuthMode('unauthenticated');
  };

  const handleTogglePlay = async () => {
    if (authMode === 'connected') {
      await activateSdkElement();
      if (isPreviewPlaying && previewAudioRef.current) {
        if (isPlaying) {
          previewAudioRef.current.pause();
          setIsPlaying(false);
        } else {
          await previewAudioRef.current.play().catch(() => {});
          setIsPlaying(true);
        }
        return;
      }

      if (sdkReady && selectedDevice === sdkDeviceId && sdkPlayerRef.current) {
        try {
          await sdkPlayerRef.current.togglePlay();
          return;
        } catch {
          // Fallback to Web API play/pause
        }
      }

      const targetDeviceId = selectedDevice || sdkDeviceId || undefined;
      if (targetDeviceId) {
        const next = !isPlaying;
        const ok = await sendSpotifyCommand(
          next ? '/api/spotify/play' : '/api/spotify/pause',
          'POST',
          next
            ? {
                deviceId: targetDeviceId,
                uris: !isPlaying && currentTrack.uri ? [currentTrack.uri] : undefined,
              }
            : undefined
        );
        if (ok) {
          setIsPlaying(next);
          return;
        }
      }

      if (!isPlaying && currentTrack.previewUrl && (await playPreviewUrl(currentTrack))) {
        setSpotifyNotice(null);
        return;
      }

      setSpotifyNotice(
        sdkNeedsReconnect
          ? 'Click Reconnect to enable full in-browser audio, or press play in the In-App Spotify Player below.'
          : 'Press play in the In-App Spotify Player below to listen directly in Vespera Audio.'
      );
      return;
    }
    vesperaAudio.resumeIfNeeded();
    setIsPlaying((prev) => !prev);
  };

  const handleSeek = async (sec: number) => {
    setCurrentSec(sec);
    if (authMode === 'connected') {
      if (isPreviewPlaying && previewAudioRef.current) {
        previewAudioRef.current.currentTime = sec;
        return;
      }
      if (sdkReady && selectedDevice === sdkDeviceId && sdkPlayerRef.current) {
        await sdkPlayerRef.current.seek(sec * 1000).catch(() => {});
        return;
      }
      await sendSpotifyCommand('/api/spotify/seek', 'PUT', { positionMs: sec * 1000 });
    }
  };

  const handleToggleShuffle = async () => {
    const next = !isShuffle;
    setIsShuffle(next);
    if (authMode === 'connected') {
      await sendSpotifyCommand('/api/spotify/shuffle', 'PUT', { state: next });
    }
  };

  const handleCycleRepeat = async () => {
    const next: RepeatMode =
      repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';
    setRepeatMode(next);
    if (authMode === 'connected') {
      await sendSpotifyCommand('/api/spotify/repeat', 'PUT', { mode: next });
    }
  };

  const handleToggleLike = async (trackId: string) => {
    const currentlyLiked = likedTrackIds.includes(trackId);
    setLikedTrackIds((prev) =>
      currentlyLiked ? prev.filter((id) => id !== trackId) : [...prev, trackId]
    );

    if (authMode === 'connected') {
      await sendSpotifyCommand(
        '/api/spotify/library/like',
        currentlyLiked ? 'DELETE' : 'PUT',
        { trackId }
      );
    }
  };

  const handleAddToQueue = async (track: Track) => {
    setManualQueue((prev) => [...prev, track]);
    if (authMode === 'connected' && track.uri) {
      await sendSpotifyCommand('/api/spotify/queue', 'POST', { uri: track.uri });
    }
  };

  const handleSelectFeaturedPlaylist = (playlistId: string) => {
    setFeaturedPlaylistId(playlistId);
    if (authMode === 'connected') {
      const target = spotifyPlaylists.find((p) => p.id === playlistId);
      if (target && target.tracks.length === 0) {
        loadPlaylistTracks(playlistId);
      }
    }
  };

  const handlePlayPlaylist = async (playlistId: string) => {
    const playlist = activePlaylistsList.find((p) => p.id === playlistId);
    if (!playlist) return;

    if (authMode === 'connected') {
      await activateSdkElement();
      stopPreviewAudio();
      setActivePlaylistId(playlistId);
      setFeaturedPlaylistId(playlistId);
      const targetDeviceId = selectedDevice || sdkDeviceId || undefined;
      if (targetDeviceId) {
        const ok = await sendSpotifyCommand('/api/spotify/play', 'POST', {
          contextUri: playlist.uri,
          deviceId: targetDeviceId,
        });
        if (ok) {
          setIsPlaying(true);
          setActiveNav('now-playing');
          return;
        }
      }
      if (playlist.tracks.length > 0) {
        setSpotifyCurrentTrack(playlist.tracks[0]);
        setCurrentTrackId(playlist.tracks[0].id);
        setCurrentSec(0);
      }
      setActiveNav('now-playing');
      setSpotifyNotice(
        sdkNeedsReconnect
          ? 'Click Reconnect to enable full in-browser audio, or press play in the In-App Spotify Player below.'
          : 'Use the In-App Spotify Player below to listen directly in Vespera Audio.'
      );
      return;
    }

    if (playlist.tracks.length === 0) return;
    startTrack(playlist.tracks[0], playlist.id, 0);
    setActiveNav('now-playing');
  };

  const handleSelectPlaylistFromSidebar = (playlistId: string) => {
    handleSelectFeaturedPlaylist(playlistId);
    setActiveNav('my-playlists');
  };

  const handleSelectDevice = async (deviceId: string) => {
    setSelectedDevice(deviceId);
    if (authMode === 'connected' && deviceId) {
      await sendSpotifyCommand('/api/spotify/transfer', 'PUT', { deviceId });
    }
  };

  const handleChangeVolume = async (nextVol: number) => {
    setVolume(nextVol);
    setIsMuted(nextVol === 0);
    if (authMode === 'connected') {
      await sendSpotifyCommand('/api/spotify/volume', 'PUT', { volumePercent: nextVol });
    }
  };

  const handleToggleMute = async () => {
    const nextMuted = !(isMuted || volume === 0);
    const nextVol = nextMuted ? 0 : volume === 0 ? 72 : volume;
    if (!nextMuted && volume === 0) setVolume(72);
    setIsMuted(nextMuted);
    if (authMode === 'connected') {
      await sendSpotifyCommand('/api/spotify/volume', 'PUT', { volumePercent: nextVol });
    }
  };

  if (authMode === 'unauthenticated') {
    return (
      <ConnectOnboardingView
        spotifyConfigured={spotifyConfigured}
        initialRedirectUri={spotifyRedirectUri}
        serverError={authServerError}
        onSpotifyConnected={handleSpotifyConnected}
        onContinueDemo={handleContinueDemo}
      />
    );
  }

  return (
    <div className="h-dvh w-full flex bg-surface overflow-hidden relative">
      <Sidebar
        authMode={authMode}
        spotifyUser={spotifyUser}
        activeNav={activeNav}
        playlists={activePlaylistsList}
        activePlaylistId={
          activeNav === 'my-playlists' ? featuredPlaylistId : activePlaylistId
        }
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectNav={(nav) => setActiveNav(nav)}
        onSelectPlaylist={handleSelectPlaylistFromSidebar}
        onOpenConnectModal={() => setConnectModalOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full bg-surface">
        <TopContextBar
          playlistTitle={activePlaylist.title}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {spotifyNotice && (
          <div
            role="status"
            className="px-4 md:px-8 py-2 bg-surface-container-high border-b border-outline-variant flex flex-wrap items-center justify-between gap-2 shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="material-symbols-outlined text-title-md text-secondary shrink-0" aria-hidden="true">
                info
              </span>
              <span className="font-body text-body-sm text-on-surface">
                {spotifyNotice}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {authMode === 'connected' && sdkNeedsReconnect && (
                <button
                  type="button"
                  onClick={() => setConnectModalOpen(true)}
                  className="text-on-oxford-blue bg-oxford-blue px-3 py-1 rounded-full text-label-sm font-label hover:bg-secondary-container transition-colors shrink-0 cursor-pointer"
                >
                  Reconnect
                </button>
              )}
              {authMode === 'connected' && activeDevicesList.length === 0 && (
                <a
                  href="https://open.spotify.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-secondary hover:text-on-surface text-label-sm font-label underline shrink-0"
                >
                  Open Spotify Web
                </a>
              )}
              <button
                type="button"
                onClick={() => setSpotifyNotice(null)}
                aria-label="Dismiss message"
                className="text-on-surface-variant hover:text-on-surface text-label-sm font-label shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {activeNav === 'now-playing' && (
          <NowPlayingView
            track={currentTrack}
            currentSec={currentSec}
            isPlaying={isPlaying}
            isShuffle={isShuffle}
            repeatMode={repeatMode}
            isLiked={likedTrackIds.includes(currentTrack.id)}
            showSpotifyEmbed={
              authMode === 'connected' && !sdkReady && activeDevicesList.length === 0 && !isPreviewPlaying
            }
            embedType={spotifyCurrentTrack ? 'track' : 'playlist'}
            embedId={spotifyCurrentTrack ? spotifyCurrentTrack.id : activePlaylist.id}
            sdkNeedsReconnect={sdkNeedsReconnect}
            onReconnectClick={() => setConnectModalOpen(true)}
            onTogglePlay={handleTogglePlay}
            onNext={() => handleNext(false)}
            onPrev={handlePrev}
            onSeek={handleSeek}
            onToggleShuffle={handleToggleShuffle}
            onCycleRepeat={handleCycleRepeat}
            onToggleLike={handleToggleLike}
          />
        )}

        {activeNav === 'my-playlists' && (
          <MyPlaylistsView
            playlists={activePlaylistsList}
            featuredPlaylistId={featuredPlaylistId}
            currentTrackId={currentTrack.id}
            isPlaying={isPlaying}
            isLoadingTracks={Boolean(loadingPlaylistIds[featuredPlaylistId])}
            tracksError={playlistErrors[featuredPlaylistId] || null}
            onRetryTracks={() => loadPlaylistTracks(featuredPlaylistId)}
            onSelectFeaturedPlaylist={handleSelectFeaturedPlaylist}
            onPlayPlaylist={handlePlayPlaylist}
            onPlayTrack={(track, pid) => startTrack(track, pid, 0)}
            onAddToQueue={handleAddToQueue}
          />
        )}

        {activeNav === 'liked-songs' && (
          <LikedSongsView
            likedTracks={likedTracks}
            currentTrackId={currentTrack.id}
            isPlaying={isPlaying}
            onPlayTrack={(track, pid) => startTrack(track, pid, 0)}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onBrowsePlaylists={() => setActiveNav('my-playlists')}
          />
        )}

        {activeNav === 'search' && (
          <SearchView
            authMode={authMode}
            playlists={activePlaylistsList}
            allTracks={allLibraryTracks}
            currentTrackId={currentTrack.id}
            isPlaying={isPlaying}
            likedTrackIds={likedTrackIds}
            onPlayTrack={(track, pid) => startTrack(track, pid, 0)}
            onSelectPlaylist={(id) => {
              handleSelectFeaturedPlaylist(id);
              setActiveNav('my-playlists');
            }}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
          />
        )}

        <BottomUtilityBar
          devices={activeDevicesList}
          selectedDevice={selectedDevice}
          onSelectDevice={handleSelectDevice}
          onRefreshDevices={authMode === 'connected' ? refreshSpotifyPlayback : undefined}
          volume={volume}
          isMuted={isMuted}
          onChangeVolume={handleChangeVolume}
          onToggleMute={handleToggleMute}
          queueOpen={queueOpen}
          queueCount={manualQueue.length + upNextTracks.length}
          onToggleQueue={() => setQueueOpen((prev) => !prev)}
        />
      </div>

      <QueueDrawer
        open={queueOpen}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        manualQueue={manualQueue}
        upNextTracks={upNextTracks}
        playlistTitle={activePlaylist.title}
        onClose={() => setQueueOpen(false)}
        onPlayTrack={(track, pid) => startTrack(track, pid, 0)}
        onRemoveQueued={(idx) =>
          setManualQueue((prev) => prev.filter((_, i) => i !== idx))
        }
        onClearManualQueue={() => setManualQueue([])}
      />

      <ConnectSpotifyModal
        open={connectModalOpen}
        authMode={authMode}
        spotifyUser={spotifyUser}
        initialRedirectUri={spotifyRedirectUri}
        onClose={() => setConnectModalOpen(false)}
        onSpotifyConnected={handleSpotifyConnected}
        onSwitchDemo={handleContinueDemo}
        onDisconnect={handleDisconnect}
      />
    </div>
  );
}
