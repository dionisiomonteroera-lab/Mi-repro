import React, { useEffect, useRef, useState } from 'react';
import { useSpotifyOAuth } from '../lib/oauthOrigin';
import { AuthMode, SpotifyUserProfile } from '../types/music';

interface ConnectSpotifyModalProps {
  open: boolean;
  authMode: AuthMode;
  spotifyUser: SpotifyUserProfile | null;
  initialRedirectUri?: string;
  onClose: () => void;
  onSpotifyConnected: () => void;
  onSwitchDemo: () => void;
  onDisconnect: () => void;
}

export const ConnectSpotifyModal: React.FC<ConnectSpotifyModalProps> = ({
  open,
  authMode,
  spotifyUser,
  initialRedirectUri,
  onClose,
  onSpotifyConnected,
  onSwitchDemo,
  onDisconnect,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    connecting,
    error,
    needsSetup,
    fallbackUrl,
    redirectUri,
    startOAuth,
    clearFeedback,
  } = useSpotifyOAuth({
    onSuccess: () => {
      onSpotifyConnected();
    },
    initialRedirectUri,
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
      className="m-auto rounded-md bg-surface-container border border-outline-variant p-6 sm:p-8 max-w-md w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto text-on-surface backdrop:bg-surface/80"
    >
      <header className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-primary-deep text-on-primary-deep flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              podcasts
            </span>
          </div>
          <div>
            <h2 id="connect-modal-title" className="font-headline text-headline-md text-on-surface">
              Connect with Spotify
            </h2>
            <p id="connect-modal-desc" className="font-body text-body-sm text-on-surface-variant mt-1">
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
          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            close
          </span>
        </button>
      </header>

      <div className="flex flex-col gap-3 py-3 border-y border-outline-variant mb-6">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-title-lg text-success shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm text-on-surface">
            Read currently playing track and queue
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-title-lg text-success shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm text-on-surface">
            Control playback across active devices
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-title-lg text-success shrink-0" aria-hidden="true">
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
          className="mb-4 rounded-md bg-surface-container-high border border-outline-variant p-3 flex flex-col gap-2"
        >
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-title-lg text-error shrink-0" aria-hidden="true">
              error
            </span>
            <p className="font-body text-body-sm text-on-surface">{error}</p>
          </div>
          {needsSetup && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant">
              <span className="font-label text-label-sm text-secondary">
                Redirect URI for Spotify Developer Dashboard:
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 min-w-0 font-mono text-mono-sm text-on-surface bg-surface px-2 py-1 rounded-sm border border-outline-variant truncate">
                  {redirectUri}
                </code>
                <button
                  type="button"
                  onClick={handleCopyUri}
                  className="px-2.5 py-1 rounded-sm bg-oxford-blue text-on-oxford-blue font-label text-label-sm shrink-0 cursor-pointer"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}
          {fallbackUrl && (
            <a
              href={fallbackUrl}
              className="inline-flex items-center justify-center px-3 py-1.5 rounded-full bg-oxford-blue text-on-oxford-blue font-label text-label-md hover:bg-secondary-container transition-colors"
            >
              Open Spotify Login
            </a>
          )}
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDisconnect}
            className="px-3 py-2 rounded-full text-error hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-md">Sign Out</span>
          </button>
          {authMode === 'connected' && (
            <button
              type="button"
              onClick={onSwitchDemo}
              className="px-3 py-2 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-md">Demo Mode</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">Cancel</span>
          </button>
          <button
            type="button"
            onClick={startOAuth}
            disabled={connecting}
            className="px-6 py-2 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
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
