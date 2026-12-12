import React, { useEffect, useMemo, useState } from 'react';
import { formatDuration } from '../data/catalog';
import { AuthMode, Playlist, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface SearchViewProps {
  authMode: AuthMode;
  playlists: Playlist[];
  allTracks: Track[];
  currentTrackId: string;
  isPlaying: boolean;
  likedTrackIds: string[];
  onPlayTrack: (track: Track, playlistId: string) => void;
  onSelectPlaylist: (playlistId: string) => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (track: Track) => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  authMode,
  playlists,
  allTracks,
  currentTrackId,
  isPlaying,
  likedTrackIds,
  onPlayTrack,
  onSelectPlaylist,
  onToggleLike,
  onAddToQueue,
}) => {
  const [query, setQuery] = useState('');
  const [remoteTracks, setRemoteTracks] = useState<Track[]>([]);
  const [remotePlaylists, setRemotePlaylists] = useState<Playlist[]>([]);
  const [searching, setSearching] = useState(false);

  const normalized = query.trim().toLowerCase();

  useEffect(() => {
    if (authMode !== 'connected' || !normalized) {
      setRemoteTracks([]);
      setRemotePlaylists([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/spotify/search?q=${encodeURIComponent(query.trim())}`,
          { credentials: 'include' }
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          tracks?: Track[];
          playlists?: Playlist[];
        };
        if (!cancelled) {
          setRemoteTracks(data.tracks || []);
          setRemotePlaylists(data.playlists || []);
        }
      } catch {
        // Fallback to local filter on transient error
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [authMode, normalized, query]);

  const matchingPlaylists = useMemo(() => {
    if (!normalized) return playlists;
    if (authMode === 'connected' && remotePlaylists.length > 0) {
      return remotePlaylists;
    }
    return playlists.filter(
      (p) =>
        p.title.toLowerCase().includes(normalized) ||
        p.description.toLowerCase().includes(normalized)
    );
  }, [authMode, playlists, remotePlaylists, normalized]);

  const matchingTracks = useMemo(() => {
    if (!normalized) return allTracks;
    if (authMode === 'connected' && remoteTracks.length > 0) {
      return remoteTracks;
    }
    return allTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(normalized) ||
        t.artist.toLowerCase().includes(normalized) ||
        t.album.toLowerCase().includes(normalized)
    );
  }, [authMode, allTracks, remoteTracks, normalized]);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto px-4 md:px-8 py-4 md:py-8">
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-6 md:gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-surface">Search</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {authMode === 'connected'
                ? 'Search across Spotify catalog and your synced collections'
                : 'Find tracks, artists, albums, and synced collections'}
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <span
              className="material-symbols-outlined text-title-lg text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tracks, artists, playlists..."
              aria-label="Search library"
              className="w-full rounded-full bg-surface-container border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md py-2 pl-10 pr-4 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary"
            />
          </div>
        </div>

        {searching && (
          <p className="font-body text-body-sm text-secondary">Searching Spotify...</p>
        )}

        {!searching && matchingPlaylists.length === 0 && matchingTracks.length === 0 ? (
          <section className="rounded-md bg-surface-container border border-outline-variant p-8 flex flex-col items-center text-center gap-3">
            <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
              search_off
            </span>
            <h2 className="font-headline text-headline-md text-on-surface">No matches found</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              No tracks or collections matched &ldquo;{query}&rdquo;. Try another artist or title.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-4 py-1.5 rounded-full bg-surface-container-high border border-outline-variant text-on-surface hover:bg-oxford-blue transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-md">Clear Search</span>
            </button>
          </section>
        ) : (
          <>
            {matchingPlaylists.length > 0 && (
              <section aria-label="Matching collections" className="flex flex-col gap-3">
                <h2 className="font-title text-title-lg text-on-surface">Collections</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {matchingPlaylists.slice(0, 10).map((playlist) => (
                    <button
                      key={playlist.id}
                      type="button"
                      onClick={() => onSelectPlaylist(playlist.id)}
                      className="text-left rounded-md bg-surface-container border border-outline-variant p-3 flex flex-col gap-2 hover:bg-surface-container-high hover:border-secondary transition-colors duration-state-change cursor-pointer"
                    >
                      <ArtworkImage
                        src={playlist.cover}
                        alt={`${playlist.title} cover`}
                        className="w-full aspect-square rounded-sm object-cover border border-outline-variant"
                      />
                      <span className="font-title text-title-md text-on-surface truncate">
                        {playlist.title}
                      </span>
                      <span className="font-mono text-mono-sm text-outline tabular-nums">
                        {playlist.trackCount} TRACKS
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {matchingTracks.length > 0 && (
              <section aria-label="Matching tracks" className="flex flex-col gap-3">
                <h2 className="font-title text-title-lg text-on-surface">Tracks</h2>
                <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
                  {matchingTracks.map((track) => {
                    const isCurrent = track.id === currentTrackId;
                    const isLiked = likedTrackIds.includes(track.id);
                    return (
                      <div
                        key={track.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-surface-container-high transition-colors duration-state-change"
                      >
                        <button
                          type="button"
                          onClick={() => onPlayTrack(track, track.playlistId)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <ArtworkImage
                            src={track.art}
                            alt={`${track.title} cover`}
                            className="w-10 h-10 rounded-sm object-cover border border-outline-variant shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`font-label text-label-lg truncate ${
                                isCurrent ? 'text-on-primary-container' : 'text-on-surface'
                              }`}
                            >
                              {isCurrent && isPlaying ? '▶ ' : ''}
                              {track.title}
                            </span>
                            <span className="font-body text-body-sm text-on-surface-variant truncate">
                              {track.artist} · {track.album}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onAddToQueue(track)}
                            aria-label={`Add ${track.title} to queue`}
                            title="Add to queue"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors duration-state-change cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                              add_to_queue
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleLike(track.id)}
                            aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-surface-container transition-colors duration-state-change cursor-pointer ${
                              isLiked ? 'text-primary' : 'text-outline hover:text-on-surface'
                            }`}
                          >
                            <span
                              className="material-symbols-outlined text-title-lg"
                              style={isLiked ? { fontVariationSettings: "'FILL' 1" } : undefined}
                              aria-hidden="true"
                            >
                              favorite
                            </span>
                          </button>
                          <span className="font-mono text-mono-sm text-outline tabular-nums w-11 text-right">
                            {formatDuration(track.durationSec)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
};
