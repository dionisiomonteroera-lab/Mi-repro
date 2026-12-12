import React, { useState } from 'react';
import { formatDuration } from '../data/catalog';
import { Playlist, PlaylistFilter, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface MyPlaylistsViewProps {
  playlists: Playlist[];
  featuredPlaylistId: string;
  currentTrackId: string;
  isPlaying: boolean;
  isLoadingTracks?: boolean;
  tracksError?: string | null;
  onRetryTracks?: () => void;
  onSelectFeaturedPlaylist: (playlistId: string) => void;
  onPlayPlaylist: (playlistId: string) => void;
  onPlayTrack: (track: Track, playlistId: string) => void;
  onAddToQueue: (track: Track) => void;
}

const FILTER_OPTIONS: { id: PlaylistFilter; label: string }[] = [
  { id: 'all', label: 'All Playlists' },
  { id: 'recent', label: 'Recently Played' },
  { id: 'created', label: 'Created by You' },
];

export const MyPlaylistsView: React.FC<MyPlaylistsViewProps> = ({
  playlists,
  featuredPlaylistId,
  currentTrackId,
  isPlaying,
  isLoadingTracks = false,
  tracksError = null,
  onRetryTracks,
  onSelectFeaturedPlaylist,
  onPlayPlaylist,
  onPlayTrack,
  onAddToQueue,
}) => {
  const [filter, setFilter] = useState<PlaylistFilter>('all');

  if (playlists.length === 0) {
    return (
      <main className="flex-1 min-h-0 overflow-y-auto px-4 md:px-8 py-4 md:py-8">
        <div className="w-full max-w-6xl mx-auto flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">My Playlists</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            No playlists found in this Spotify account yet.
          </p>
        </div>
      </main>
    );
  }

  const featuredPlaylist =
    playlists.find((p) => p.id === featuredPlaylistId) || playlists[0];

  const totalTracks = playlists.reduce((sum, p) => sum + p.trackCount, 0);

  const gridPlaylists = playlists.filter((playlist) => {
    if (filter === 'recent') return playlist.isRecent;
    if (filter === 'created') return playlist.isCreatedByUser;
    return playlists.length > 1 ? playlist.id !== featuredPlaylist.id : true;
  });

  return (
    <main className="flex-1 min-h-0 overflow-y-auto px-4 md:px-8 py-4 md:py-8">
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-6 md:gap-8">
        {/* Page Title & Filter Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-surface">My Playlists</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {playlists.length} synced collections · {totalTracks} total tracks
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`px-4 py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-oxford-blue text-on-oxford-blue'
                      : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Featured / Active Playlist Spotlight Card */}
        <section
          aria-labelledby="featured-playlist-title"
          className="rounded-md bg-surface-container border border-outline-variant p-4 md:p-6 grid grid-cols-1 md:grid-cols-[176px_1fr] lg:grid-cols-[200px_1fr] gap-4 md:gap-8 items-center"
        >
          <ArtworkImage
            src={featuredPlaylist.cover}
            alt={`${featuredPlaylist.title} cover`}
            className="w-40 h-40 md:w-44 md:h-44 lg:w-48 lg:h-48 mx-auto md:mx-0 rounded-md object-cover border border-outline-variant shrink-0"
            style={{ boxShadow: '0 20px 44px -12px rgba(0, 0, 0, 0.75)' }}
          />

          <div className="flex flex-col gap-4 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <span className="font-label text-label-sm uppercase tracking-wider text-secondary">
                  Active Playlist
                </span>
                <h2
                  id="featured-playlist-title"
                  className="font-headline text-headline-md text-on-surface truncate"
                >
                  {featuredPlaylist.title}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {featuredPlaylist.description} · {featuredPlaylist.trackCount} tracks
                  {featuredPlaylist.durationLabel &&
                  !featuredPlaylist.durationLabel.includes('tracks')
                    ? ` · ${featuredPlaylist.durationLabel}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onPlayPlaylist(featuredPlaylist.id)}
                className="inline-flex items-center justify-center gap-2 px-6 py-2 rounded-full bg-primary text-on-primary hover:bg-primary-hover active:scale-95 transition-colors transition-transform duration-state-change shrink-0 cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-title-lg"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  play_arrow
                </span>
                <span className="font-label text-label-lg whitespace-nowrap">Play Playlist</span>
              </button>
            </div>

            {/* Compact 3-Track Preview List */}
            <div className="flex flex-col divide-y divide-outline-variant border-t border-outline-variant pt-2">
              {featuredPlaylist.tracks.length === 0 ? (
                isLoadingTracks ? (
                  <div className="py-3 font-body text-body-sm text-on-surface-variant">
                    Loading playlist tracks...
                  </div>
                ) : tracksError ? (
                  <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {tracksError}
                    </span>
                    {onRetryTracks && (
                      <button
                        type="button"
                        onClick={onRetryTracks}
                        className="px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant font-label text-label-sm text-on-surface hover:border-secondary cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="py-3 font-body text-body-sm text-on-surface-variant">
                    No playable tracks found in this playlist.
                  </div>
                )
              ) : (
                featuredPlaylist.tracks.slice(0, 3).map((track, idx) => {
                  const isCurrent = track.id === currentTrackId;
                  const numLabel = `0${idx + 1}`;
                  return (
                    <div
                      key={track.id}
                      className="py-2 flex items-center justify-between gap-3 group rounded-sm px-1 -mx-1 hover:bg-surface-container-high transition-colors duration-state-change"
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track, featuredPlaylist.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={`font-mono text-mono-sm tabular-nums w-5 shrink-0 ${
                            isCurrent ? 'text-on-primary-container' : 'text-outline'
                          }`}
                        >
                          {isCurrent && isPlaying ? '▶' : numLabel}
                        </span>
                        <span
                          className={`font-label text-label-lg truncate ${
                            isCurrent ? 'text-on-primary-container' : 'text-on-surface'
                          }`}
                        >
                          {track.title}
                        </span>
                        <span className="hidden sm:inline font-body text-body-sm text-on-surface-variant truncate">
                          {track.artist}
                        </span>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAddToQueue(track)}
                          aria-label={`Add ${track.title} to queue`}
                          title="Add to queue"
                          className="opacity-70 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 inline-flex items-center justify-center w-7 h-7 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-opacity duration-state-change cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            add_to_queue
                          </span>
                        </button>
                        <span className="font-mono text-mono-sm text-outline tabular-nums">
                          {formatDuration(track.durationSec)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* Responsive Playlist Collection Grid */}
        <section aria-label="More playlists" className="flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-on-surface">
            {filter === 'all'
              ? 'Synced Collections'
              : filter === 'recent'
              ? 'Recently Played Collections'
              : 'Collections Created by You'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4 items-stretch">
            {gridPlaylists.map((playlist) => (
              <button
                key={playlist.id}
                type="button"
                onClick={() => onSelectFeaturedPlaylist(playlist.id)}
                className={`h-full text-left rounded-md bg-surface-container border p-4 flex flex-col gap-3 hover:bg-surface-container-high hover:border-secondary transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer ${
                  playlist.id === featuredPlaylist.id
                    ? 'border-secondary bg-surface-container-high'
                    : 'border-outline-variant'
                }`}
              >
                <ArtworkImage
                  src={playlist.cover}
                  alt={`${playlist.title} cover`}
                  className="w-full aspect-square rounded-sm object-cover border border-outline-variant"
                />
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="font-title text-title-md text-on-surface truncate">
                    {playlist.title}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant line-clamp-2">
                    {playlist.description}
                  </span>
                  <span className="font-mono text-mono-sm text-outline tabular-nums mt-1">
                    {playlist.shortMeta}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};
