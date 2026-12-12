import React from 'react';
import { PlaybackDevice, PlaybackDeviceId } from '../types/music';

interface BottomUtilityBarProps {
  devices: PlaybackDevice[];
  selectedDevice: PlaybackDeviceId;
  onSelectDevice: (device: PlaybackDeviceId) => void;
  onRefreshDevices?: () => void;
  volume: number;
  isMuted: boolean;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  queueOpen: boolean;
  queueCount: number;
  onToggleQueue: () => void;
}

export const BottomUtilityBar: React.FC<BottomUtilityBarProps> = ({
  devices,
  selectedDevice,
  onSelectDevice,
  onRefreshDevices,
  volume,
  isMuted,
  onChangeVolume,
  onToggleMute,
  queueOpen,
  queueCount,
  onToggleQueue,
}) => {
  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <footer className="px-4 md:px-8 py-2 md:py-3 border-t border-outline-variant bg-surface-container flex items-center justify-between gap-2 md:gap-4 shrink-0">
      {/* Active Playback Device Selector */}
      <div className="flex items-center gap-2 md:gap-3 min-w-0">
        <span className="material-symbols-outlined text-title-lg text-secondary shrink-0" aria-hidden="true">
          speaker_group
        </span>
        <label htmlFor="device-selector" className="sr-only">
          Active playback device
        </label>
        <select
          id="device-selector"
          value={selectedDevice}
          onChange={(e) => onSelectDevice(e.target.value)}
          disabled={devices.length === 0}
          className="max-w-[140px] sm:max-w-[230px] truncate rounded-full bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-md py-1 pl-3 pr-6 focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary cursor-pointer disabled:opacity-60"
        >
          {devices.length === 0 ? (
            <option value="">No active device</option>
          ) : (
            devices.map((device) => {
              const baseName = device.label.replace(' (Active)', '');
              const label =
                device.id === selectedDevice || device.isActive
                  ? `${baseName} (Active)`
                  : baseName;
              return (
                <option key={device.id} value={device.id}>
                  {label}
                </option>
              );
            })
          )}
        </select>
        {onRefreshDevices && (
          <button
            type="button"
            onClick={onRefreshDevices}
            aria-label="Refresh Spotify devices"
            title="Refresh Spotify devices"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              refresh
            </span>
          </button>
        )}
      </div>

      {/* Volume Slider & Queue Toggle */}
      <div className="flex items-center gap-2 sm:gap-3 md:gap-6 shrink-0">
        <div className="flex items-center gap-1 sm:gap-2 w-24 sm:w-40 md:w-48">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={effectiveVolume === 0 ? 'Unmute volume' : 'Mute volume'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {effectiveVolume === 0 ? 'volume_off' : 'volume_up'}
            </span>
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={effectiveVolume}
            onChange={(e) => onChangeVolume(parseInt(e.target.value, 10))}
            aria-label="Volume level"
            className="vespera-range w-full min-w-0"
          />
          <span className="hidden sm:inline font-mono text-mono-sm text-on-surface-variant tabular-nums w-9 text-right shrink-0">
            {effectiveVolume}%
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleQueue}
          aria-label="Toggle playback queue"
          aria-expanded={queueOpen}
          className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full border transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer shrink-0 ${
            queueOpen
              ? 'bg-oxford-blue border-secondary text-on-oxford-blue'
              : 'bg-surface-container-high border-outline-variant text-on-surface hover:bg-oxford-blue hover:text-on-oxford-blue'
          }`}
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            queue_music
          </span>
          <span className="hidden sm:inline font-label text-label-md">Queue</span>
          {queueCount > 0 && (
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              {queueCount}
            </span>
          )}
        </button>
      </div>
    </footer>
  );
};
