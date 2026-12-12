import React from 'react';
import { formatDuration } from '../data/catalog';
import { Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface LikedSongsViewProps {
  likedTracks: Track[];
  currentTrackId: string;
  isPlaying: boolean;
  onPlayTrack: (track: Track, playlistId: string) => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (track: Track) => void;
  onBrowsePlaylists: () => void;
}

export const LikedSongsView: React.FC<LikedSongsViewProps> = ({
  likedTracks,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onToggleLike,
  onAddToQueue,
  onBrowsePlaylists,
}) => {
  return (
    <main className="flex-1 min-h-0 overflow-y-auto px-4 md:px-8 py-4 md:py-8">
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-6 md:gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-surface">Liked Songs</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {likedTracks.length} {likedTracks.length === 1 ? 'saved track' : 'saved tracks'} · Synced to your library
            </p>
          </div>

          {likedTracks.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayTrack(likedTracks[0], likedTracks[0].playlistId)}
              className="inline-flex items-center justify-center gap-2 px-6 py-2 rounded-full bg-primary text-on-primary hover:bg-primary-hover active:scale-95 transition-colors transition-transform duration-state-change cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                play_arrow
              </span>
              <span className="font-label text-label-lg">Play Liked</span>
            </button>
          )}
        </div>

        {likedTracks.length === 0 ? (
          <section className="rounded-md bg-surface-container border border-outline-variant p-8 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-md bg-surface-container-high border border-outline-variant flex items-center justify-center text-outline">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                favorite
              </span>
            </div>
            <h2 className="font-headline text-headline-md text-on-surface">No liked songs yet</h2>
            <p className="font-body text-body-md text-on-surface-variant max-w-md">
              Tap the heart icon on any track in Now Playing or Search to save it to your Liked Songs library.
            </p>
            <button
              type="button"
              onClick={onBrowsePlaylists}
              className="mt-2 px-6 py-2 rounded-full bg-oxford-blue text-on-oxford-blue hover:bg-secondary-container transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg">Browse Playlists</span>
            </button>
          </section>
        ) : (
          <section
            aria-label="Saved liked songs"
            className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant"
          >
            {likedTracks.map((track, idx) => {
              const isCurrent = track.id === currentTrackId;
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
                    <span
                      className={`font-mono text-mono-sm tabular-nums w-6 shrink-0 ${
                        isCurrent ? 'text-primary' : 'text-outline'
                      }`}
                    >
                      {isCurrent && isPlaying ? '▶' : String(idx + 1).padStart(2, '0')}
                    </span>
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
                      aria-label={`Remove ${track.title} from Liked Songs`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full text-primary hover:bg-surface-container transition-colors duration-state-change cursor-pointer"
                    >
                      <span
                        className="material-symbols-outlined text-title-lg"
                        style={{ fontVariationSettings: "'FILL' 1" }}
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
          </section>
        )}
      </div>
    </main>
  );
};
