import React from 'react';
import { formatDuration } from '../data/catalog';
import { RepeatMode, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface NowPlayingViewProps {
  track: Track;
  currentSec: number;
  isPlaying: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  isLiked: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: (trackId: string) => void;
}

export const NowPlayingView: React.FC<NowPlayingViewProps> = ({
  track,
  currentSec,
  isPlaying,
  isShuffle,
  repeatMode,
  isLiked,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
}) => {
  return (
    <main className="flex-1 min-h-0 overflow-y-auto flex flex-col px-lg md:px-2xl py-lg md:py-xl">
      <div className="my-auto mx-auto w-full max-w-xl flex flex-col items-center gap-lg md:gap-2xl">
        {/* Album Artwork with Subtle Ambient Drop Shadow */}
        <div className="relative shrink-0">
          <ArtworkImage
            src={track.art}
            alt={`${track.title} album cover`}
            className="w-[min(62vw,34dvh,280px)] h-[min(62vw,34dvh,280px)] sm:w-[min(44vw,38dvh,320px)] sm:h-[min(44vw,38dvh,320px)] rounded-md object-cover border border-outline-variant"
            style={{
              boxShadow:
                '0 28px 64px -16px rgba(0, 0, 0, 0.85), 0 12px 32px -12px rgba(158, 42, 54, 0.28)',
            }}
          />
        </div>

        {/* Track Info & Progress */}
        <div className="w-full flex flex-col items-center gap-lg md:gap-xl">
          <div className="w-full flex flex-col items-center text-center gap-xs relative px-10">
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-on-surface text-balance max-w-full truncate">
              {track.title}
            </h1>
            <p className="font-title text-title-md text-on-surface-variant max-w-full truncate">
              {track.artist}
            </p>
            <p className="font-body text-body-sm text-outline max-w-full truncate">
              {track.album}
            </p>

            <button
              type="button"
              onClick={() => onToggleLike(track.id)}
              aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              aria-pressed={isLiked}
              className={`absolute right-0 top-1 inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer ${
                isLiked
                  ? 'text-primary hover:bg-surface-container-high'
                  : 'text-outline hover:text-on-surface hover:bg-surface-container-high'
              }`}
              title={isLiked ? 'Liked' : 'Save to Liked Songs'}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={isLiked ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                favorite
              </span>
            </button>
          </div>

          {/* Interactive Progress Bar */}
          <div className="w-full flex flex-col gap-sm">
            <input
              type="range"
              min={0}
              max={track.durationSec}
              value={Math.min(currentSec, track.durationSec)}
              onChange={(e) => onSeek(parseInt(e.target.value, 10))}
              aria-label="Track playback progress"
              className="vespera-range w-full"
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {formatDuration(currentSec)}
              </span>
              <span className="font-mono text-mono-sm text-outline tabular-nums">
                {formatDuration(track.durationSec)}
              </span>
            </div>
          </div>

          {/* Centered Playback Controls Bar */}
          <div className="flex items-center justify-center gap-md sm:gap-xl">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={isShuffle}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-surface-container-high transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer ${
                isShuffle ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                shuffle
              </span>
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full text-on-surface hover:bg-surface-container-high transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-headline-md"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                skip_previous
              </span>
            </button>

            {/* Prominent Circular Play/Pause Button */}
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause playback' : 'Play'}
              className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary text-on-primary hover:bg-primary-hover active:scale-95 transition-colors transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-headline-lg"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full text-on-surface hover:bg-surface-container-high transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-headline-md"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                skip_next
              </span>
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              aria-pressed={repeatMode !== 'off'}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-surface-container-high transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              title={`Repeat: ${repeatMode}`}
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {repeatMode === 'one' ? 'repeat_one' : 'repeat'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
