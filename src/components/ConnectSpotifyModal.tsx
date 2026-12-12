import React, { useEffect, useRef, useState } from 'react';
import { useSpotifyOAuth } from '../lib/oauthOrigin';
import { AuthMode, SpotifyUserProfile } from '../types/music';

interface ConnectSpotifyModalProps {
  open: boolean;
  authMode: AuthMode;
  spotifyUser: SpotifyUserProfile | null;
  onClose: () => void;
  onSpotifyConnected: () => void;
  onSwitchDemo: () => void;
  onDisconnect: () => void;
}

export const ConnectSpotifyModal: React.FC<ConnectSpotifyModalProps> = ({
  open,
  authMode,
  spotifyUser,
  onClose,
  onSpotifyConnected,
  onSwitchDemo,
  onDisconnect,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [copied, setCopied] = useState(false);

  const { connecting, error, needsSetup, redirectUri, startOAuth, clearFeedback } =
    useSpotifyOAuth({
      onSuccess: () => {
        onSpotifyConnected();
      },
    });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      clearFeedback();
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, clearFeedback]);

  const handleCopyUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="connect-modal-title"
      aria-describedby="connect-modal-desc"
      className="m-auto rounded-md bg-surface-container border border-outline-variant p-lg sm:p-2xl max-w-md w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto text-on-surface backdrop:bg-surface/80"
    >
      <header className="flex items-start justify-between gap-md mb-lg">
        <div className="flex items-center gap-md">
          <div className="w-10 h-10 rounded-md bg-primary-deep text-on-primary-deep flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              podcasts
            </span>
          </div>
          <div>
            <h2 id="connect-modal-title" className="font-headline text-headline-md text-on-surface">
              Connect with Spotify
            </h2>
            <p id="connect-modal-desc" className="font-body text-body-sm text-on-surface-variant mt-xs">
              {authMode === 'connected' && spotifyUser
                ? `Signed in as ${spotifyUser.displayName} via Spotify Web API.`
                : 'Authorize Vespera Audio via Spotify Web API.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            close
          </span>
        </button>
      </header>

      <div className="flex flex-col gap-md py-md border-y border-outline-variant mb-xl">
        <div className="flex items-center gap-sm">
          <span className="material-symbols-outlined text-title-lg text-success" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm text-on-surface">
            Read currently playing track and queue
          </span>
        </div>
        <div className="flex items-center gap-sm">
          <span className="material-symbols-outlined text-title-lg text-success" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm text-on-surface">
            Control playback across active devices
          </span>
        </div>
        <div className="flex items-center gap-sm">
          <span className="material-symbols-outlined text-title-lg text-success" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm text-on-surface">
            Access your saved playlists and liked tracks
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-lg rounded-md bg-surface-container-high border border-outline-variant p-md flex flex-col gap-sm"
        >
          <div className="flex items-start gap-sm">
            <span className="material-symbols-outlined text-title-lg text-error shrink-0" aria-hidden="true">
              error
            </span>
            <p className="font-body text-body-sm text-on-surface">{error}</p>
          </div>
          {needsSetup && (
            <div className="flex flex-col gap-xs pt-xs border-t border-outline-variant">
              <span className="font-label text-label-sm text-secondary">
                Redirect URI for Spotify Developer Dashboard:
              </span>
              <div className="flex items-center gap-xs">
                <code className="flex-1 font-mono text-mono-sm text-on-surface bg-surface px-sm py-xs rounded-sm border border-outline-variant truncate">
                  {redirectUri}
                </code>
                <button
                  type="button"
                  onClick={handleCopyUri}
                  className="px-sm py-xs rounded-sm bg-oxford-blue text-on-oxford-blue font-label text-label-sm shrink-0 cursor-pointer"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-sm">
        <div className="flex items-center gap-xs">
          <button
            type="button"
            onClick={onDisconnect}
            className="px-md py-sm rounded-full text-error hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-md">Sign Out</span>
          </button>
          {authMode === 'connected' && (
            <button
              type="button"
              onClick={onSwitchDemo}
              className="px-md py-sm rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-md">Demo Mode</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-md">
          <button
            type="button"
            onClick={onClose}
            className="px-lg py-sm rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">Cancel</span>
          </button>
          <button
            type="button"
            onClick={startOAuth}
            disabled={connecting}
            className="px-xl py-sm rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">
              {connecting
                ? 'Connecting...'
                : authMode === 'connected'
                ? 'Reconnect'
                : 'Connect with Spotify'}
            </span>
          </button>
        </div>
      </footer>
    </dialog>
  );
};
