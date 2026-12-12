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
  showSpotifyEmbed?: boolean;
  embedType?: 'track' | 'playlist';
  embedId?: string;
  sdkNeedsReconnect?: boolean;
  onReconnectClick?: () => void;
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
  showSpotifyEmbed = false,
  embedType = 'track',
  embedId,
  sdkNeedsReconnect = false,
  onReconnectClick,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
}) => {
  const validSpotifyId = Boolean(embedId && /^[a-zA-Z0-9]{10,40}$/.test(embedId));
  return (
    <main className="flex-1 min-h-0 overflow-y-auto flex flex-col px-4 md:px-8 py-4 md:py-6">
      <div className="my-auto mx-auto w-full max-w-xl flex flex-col items-center gap-6 md:gap-8">
        {/* Album Artwork with Subtle Ambient Drop Shadow */}
        <div className="relative shrink-0">
          <ArtworkImage
            src={track.art}
            alt={`${track.title} album cover`}
            className={`${
              showSpotifyEmbed && validSpotifyId
                ? 'w-[min(46vw,24dvh,220px)] h-[min(46vw,24dvh,220px)] sm:w-[min(36vw,26dvh,240px)] sm:h-[min(36vw,26dvh,240px)]'
                : 'w-[min(62vw,34dvh,280px)] h-[min(62vw,34dvh,280px)] sm:w-[min(44vw,38dvh,320px)] sm:h-[min(44vw,38dvh,320px)]'
            } rounded-md object-cover border border-outline-variant`}
            style={{
              boxShadow:
                '0 28px 64px -16px rgba(0, 0, 0, 0.85), 0 12px 32px -12px rgba(158, 42, 54, 0.28)',
            }}
          />
        </div>

        {/* Track Info & Progress */}
        <div className="w-full flex flex-col items-center gap-4 md:gap-6">
          <div className="w-full flex flex-col items-center text-center gap-1 relative px-10">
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
          <div className="w-full flex flex-col gap-2">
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
          <div className="flex items-center justify-center gap-3 sm:gap-6">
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

        {showSpotifyEmbed && validSpotifyId && (
          <div className="w-full flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-secondary">
                In-App Spotify Player
              </span>
              {sdkNeedsReconnect && onReconnectClick && (
                <button
                  type="button"
                  onClick={onReconnectClick}
                  className="font-label text-label-sm text-on-oxford-blue bg-oxford-blue px-3 py-1 rounded-full hover:bg-secondary-container transition-colors cursor-pointer"
                >
                  Enable Full Premium Browser Audio
                </button>
              )}
            </div>
            <iframe
              title={`Spotify player for ${track.title}`}
              src={`https://open.spotify.com/embed/${embedType}/${encodeURIComponent(embedId!)}?utm_source=generator&theme=0`}
              width="100%"
              height="152"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-md border border-outline-variant bg-surface-container"
            />
          </div>
        )}
      </div>
    </main>
  );
};
