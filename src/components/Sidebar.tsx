import React from 'react';
import { USER_PROFILE } from '../data/catalog';
import { AuthMode, NavSection, Playlist, SpotifyUserProfile } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface SidebarProps {
  authMode: AuthMode;
  spotifyUser: SpotifyUserProfile | null;
  activeNav: NavSection;
  playlists: Playlist[];
  activePlaylistId: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectNav: (nav: NavSection) => void;
  onSelectPlaylist: (playlistId: string) => void;
  onOpenConnectModal: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: string }[] = [
  { id: 'now-playing', label: 'Now Playing', icon: 'graphic_eq' },
  { id: 'my-playlists', label: 'My Playlists', icon: 'library_music' },
  { id: 'liked-songs', label: 'Liked Songs', icon: 'favorite' },
  { id: 'search', label: 'Search', icon: 'search' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  authMode,
  spotifyUser,
  activeNav,
  playlists,
  activePlaylistId,
  mobileOpen,
  onCloseMobile,
  onSelectNav,
  onSelectPlaylist,
  onOpenConnectModal,
}) => {
  const isConnected = authMode === 'connected';
  const displayName = isConnected
    ? spotifyUser?.displayName || USER_PROFILE.name
    : 'Demo Listener';
  const displayAvatar = isConnected
    ? spotifyUser?.avatar || USER_PROFILE.avatar
    : '';

  const sidebarContent = (
    <aside className="w-sidebar-width h-full min-h-0 shrink-0 bg-surface-container border-r border-outline-variant flex flex-col justify-between">
      <div className="flex flex-col gap-lg p-lg min-h-0 flex-1 overflow-hidden">
        {/* User Profile Header */}
        <div className="flex items-center justify-between gap-sm pb-md border-b border-outline-variant shrink-0">
          <div className="flex items-center gap-md min-w-0">
            {isConnected ? (
              <ArtworkImage
                src={displayAvatar}
                alt={displayName}
                fallbackIcon="person"
                className="w-10 h-10 rounded-full object-cover border border-outline-variant shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-lg text-secondary" aria-hidden="true">
                  person
                </span>
              </div>
            )}

            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface truncate">
                {displayName}
              </span>
              <button
                type="button"
                onClick={onOpenConnectModal}
                className="inline-flex items-center gap-xs mt-xs text-left group focus-visible:outline-none cursor-pointer"
                title="Manage Spotify connection"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isConnected ? 'bg-success' : 'bg-secondary'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={`font-label text-label-sm group-hover:underline ${
                    isConnected ? 'text-success' : 'text-secondary'
                  }`}
                >
                  {isConnected ? 'Spotify Connected' : 'Demo Session'}
                </span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Main navigation" className="flex flex-col gap-xs shrink-0">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectNav(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-md px-md py-sm rounded-md text-left transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer ${
                  isActive
                    ? 'bg-oxford-blue text-on-oxford-blue'
                    : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                <span
                  className="material-symbols-outlined text-title-lg"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="font-label text-label-lg whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Scrollable Playlists List */}
        <div className="flex flex-col gap-md pt-md border-t border-outline-variant flex-1 min-h-0">
          <div className="flex items-center justify-between px-xs shrink-0">
            <span className="font-label text-label-sm uppercase tracking-wider text-outline">
              Your Playlists
            </span>
            <span className="inline-flex items-center justify-center px-sm py-xs rounded-full bg-oxford-blue text-on-oxford-blue">
              <span className="font-label text-label-sm tabular-nums">{playlists.length}</span>
            </span>
          </div>

          <ul className="flex flex-col gap-xs flex-1 min-h-0 overflow-y-auto pr-xs" aria-label="User playlists">
            {playlists.map((playlist) => {
              const isSelected = playlist.id === activePlaylistId;
              return (
                <li key={playlist.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPlaylist(playlist.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-md p-sm rounded-md text-left transition-colors duration-state-change cursor-pointer ${
                      isSelected
                        ? 'bg-surface-container-high border border-outline-variant'
                        : 'hover:bg-surface-container-high border border-transparent'
                    }`}
                  >
                    <ArtworkImage
                      src={playlist.cover}
                      alt={`${playlist.title} cover`}
                      className="w-10 h-10 rounded-sm object-cover shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg text-on-surface truncate">
                        {playlist.title}
                      </span>
                      <span className="font-label text-label-md text-on-surface-variant">
                        {playlist.trackCount} tracks
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Subtle Web API Footer in Sidebar */}
      <div className="px-lg py-md border-t border-outline-variant flex items-center justify-between shrink-0">
        <span className="font-label text-label-md text-outline">Web API v1</span>
        <button
          type="button"
          onClick={onOpenConnectModal}
          className="text-label-md font-label text-secondary hover:text-on-oxford-blue transition-colors duration-state-change cursor-pointer"
        >
          <span>Switch Account</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:flex shrink-0">{sidebarContent}</div>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-surface/80 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
