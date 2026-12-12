import React from 'react';

interface TopContextBarProps {
  playlistTitle: string;
  onOpenMobileMenu: () => void;
}

export const TopContextBar: React.FC<TopContextBarProps> = ({
  playlistTitle,
  onOpenMobileMenu,
}) => {
  return (
    <header className="px-md md:px-2xl py-md flex items-center justify-between gap-md border-b border-outline-variant bg-surface-container-low shrink-0">
      <div className="flex items-center gap-sm min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            menu
          </span>
        </button>
        <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline font-label text-label-md text-on-surface-variant whitespace-nowrap">
          Playing from playlist
        </span>
        <span className="font-label text-label-lg text-on-surface truncate">
          {playlistTitle}
        </span>
      </div>
      <div className="hidden sm:flex items-center gap-md shrink-0">
        <span className="font-mono text-mono-sm text-outline whitespace-nowrap">
          LOSSLESS · 24-BIT
        </span>
      </div>
    </header>
  );
};
