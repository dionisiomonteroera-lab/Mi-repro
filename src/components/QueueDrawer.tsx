import React from 'react';
import { formatDuration } from '../data/catalog';
import { Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface QueueDrawerProps {
  open: boolean;
  currentTrack: Track;
  isPlaying: boolean;
  manualQueue: Track[];
  upNextTracks: Track[];
  playlistTitle: string;
  onClose: () => void;
  onPlayTrack: (track: Track, playlistId: string) => void;
  onRemoveQueued: (index: number) => void;
  onClearManualQueue: () => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  open,
  currentTrack,
  isPlaying,
  manualQueue,
  upNextTracks,
  playlistTitle,
  onClose,
  onPlayTrack,
  onRemoveQueued,
  onClearManualQueue,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-surface/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Playback Queue"
        className="relative z-10 h-dvh w-full max-w-sm bg-surface-container border-l border-outline-variant flex flex-col shadow-2xl"
      >
        <header className="px-lg py-lg border-b border-outline-variant flex items-center justify-between shrink-0">
          <div className="flex items-center gap-sm">
            <span className="material-symbols-outlined text-title-lg text-secondary" aria-hidden="true">
              queue_music
            </span>
            <h2 className="font-title text-title-lg text-on-surface">Queue</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close queue"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto p-lg flex flex-col gap-xl">
          {/* Now Playing Section */}
          <section className="flex flex-col gap-sm">
            <span className="font-label text-label-sm uppercase tracking-wider text-outline">
              Now Playing
            </span>
            <div className="flex items-center gap-md p-sm rounded-md bg-surface-container-high border border-outline-variant">
              <ArtworkImage
                src={currentTrack.art}
                alt={`${currentTrack.title} cover`}
                className="w-11 h-11 rounded-sm object-cover shrink-0"
              />
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-label text-label-lg text-on-primary-container truncate">
                  {currentTrack.title}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant truncate">
                  {currentTrack.artist}
                </span>
              </div>
              <span className="font-mono text-mono-sm text-primary shrink-0">
                {isPlaying ? 'PLAYING' : 'PAUSED'}
              </span>
            </div>
          </section>

          {/* Manual Queue */}
          {manualQueue.length > 0 && (
            <section className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm uppercase tracking-wider text-outline">
                  Next in Queue
                </span>
                <button
                  type="button"
                  onClick={onClearManualQueue}
                  className="font-label text-label-sm text-secondary hover:text-on-surface transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-col gap-xs">
                {manualQueue.map((track, idx) => (
                  <div
                    key={`${track.id}-${idx}`}
                    className="flex items-center justify-between gap-sm p-sm rounded-md hover:bg-surface-container-high transition-colors duration-state-change group"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveQueued(idx);
                        onPlayTrack(track, track.playlistId);
                      }}
                      className="flex items-center gap-md min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <ArtworkImage
                        src={track.art}
                        alt={`${track.title} cover`}
                        className="w-9 h-9 rounded-sm object-cover shrink-0"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-md text-on-surface truncate">
                          {track.title}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant truncate">
                          {track.artist}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveQueued(idx)}
                      aria-label={`Remove ${track.title} from queue`}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full text-outline hover:text-error hover:bg-surface-container transition-colors cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Up Next from Playlist */}
          <section className="flex flex-col gap-sm">
            <span className="font-label text-label-sm uppercase tracking-wider text-outline">
              Next from {playlistTitle}
            </span>
            {upNextTracks.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                End of playlist reached. Enable Repeat to loop playback.
              </p>
            ) : (
              <div className="flex flex-col gap-xs">
                {upNextTracks.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onPlayTrack(track, track.playlistId)}
                    className="flex items-center justify-between gap-md p-sm rounded-md hover:bg-surface-container-high transition-colors duration-state-change text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-md min-w-0 flex-1">
                      <ArtworkImage
                        src={track.art}
                        alt={`${track.title} cover`}
                        className="w-9 h-9 rounded-sm object-cover shrink-0"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-md text-on-surface truncate">
                          {track.title}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant truncate">
                          {track.artist}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-mono-sm text-outline tabular-nums shrink-0">
                      {formatDuration(track.durationSec)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
};
