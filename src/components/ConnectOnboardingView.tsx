import React, { useState } from 'react';
import { useSpotifyOAuth } from '../lib/oauthOrigin';

interface ConnectOnboardingViewProps {
  spotifyConfigured?: boolean;
  initialRedirectUri?: string;
  serverError?: string | null;
  onSpotifyConnected: () => void;
  onContinueDemo: () => void;
}

export const ConnectOnboardingView: React.FC<ConnectOnboardingViewProps> = ({
  spotifyConfigured,
  initialRedirectUri,
  serverError,
  onSpotifyConnected,
  onContinueDemo,
}) => {
  const [copied, setCopied] = useState(false);
  const {
    connecting,
    error,
    fallbackUrl,
    redirectUri,
    startOAuth,
  } = useSpotifyOAuth({
    onSuccess: onSpotifyConnected,
    initialRedirectUri,
  });

  const displayError = error || serverError || null;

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
    <div className="min-h-dvh w-full flex flex-col md:flex-row bg-surface relative">
      {/* Compact Mobile Header */}
      <header className="md:hidden px-4 py-3 bg-surface-container border-b border-outline-variant flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-md text-outline" aria-hidden="true">
              person
            </span>
          </div>
          <span className="font-title text-title-md text-on-surface">Vespera Audio</span>
        </div>
        <span className="font-label text-label-sm text-outline">Not Connected</span>
      </header>

      {/* Left Sidebar (260px) — Unauthenticated State */}
      <aside className="hidden md:flex w-sidebar-width shrink-0 bg-surface-container border-r border-outline-variant flex-col justify-between">
        <div className="flex flex-col gap-6 p-4">
          <div className="flex items-center gap-3 pb-4 border-b border-outline-variant">
            <div className="w-10 h-10 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg text-outline" aria-hidden="true">
                person
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface truncate">Guest Listener</span>
              <span className="font-label text-label-sm text-outline">Not Connected</span>
            </div>
          </div>

          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            <span className="flex items-center gap-3 px-3 py-2 rounded-md bg-surface-container-high text-on-surface-variant">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                graphic_eq
              </span>
              <span className="font-label text-label-lg">Now Playing</span>
            </span>
            <span className="flex items-center gap-3 px-3 py-2 rounded-md text-on-surface-variant">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                library_music
              </span>
              <span className="font-label text-label-lg">My Playlists</span>
            </span>
            <span className="flex items-center gap-3 px-3 py-2 rounded-md text-on-surface-variant">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                favorite
              </span>
              <span className="font-label text-label-lg">Liked Songs</span>
            </span>
            <span className="flex items-center gap-3 px-3 py-2 rounded-md text-on-surface-variant">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                search
              </span>
              <span className="font-label text-label-lg">Search</span>
            </span>
          </nav>
        </div>

        <div className="px-4 py-3 border-t border-outline-variant">
          <span className="font-label text-label-md text-outline">Web API v1</span>
        </div>
      </aside>

      {/* Main Central Stage with Onboarding Card */}
      <main className="flex-1 flex items-center justify-center p-4 md:p-6 bg-surface overflow-y-auto">
        <section
          aria-labelledby="onboarding-title"
          aria-describedby="onboarding-desc"
          className="rounded-md bg-surface-container border border-outline-variant p-5 sm:p-6 max-w-md w-full flex flex-col gap-4 my-auto"
          style={{ boxShadow: '0 28px 64px -16px rgba(0, 0, 0, 0.85)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-md bg-primary-deep text-on-primary-deep flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                podcasts
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm uppercase tracking-wider text-secondary">
                Spotify Web API
              </span>
              <h1 id="onboarding-title" className="font-headline text-headline-md text-on-surface">
                Connect with Spotify
              </h1>
            </div>
          </div>

          <p id="onboarding-desc" className="font-body text-body-md text-on-surface-variant text-pretty">
            Sign in with your Spotify account to stream playback metadata, switch active listening devices, and manage your queue.
          </p>

          <div className="flex flex-col gap-2.5 py-3 border-y border-outline-variant">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-title-lg text-success shrink-0" aria-hidden="true">
                check_circle
              </span>
              <span className="font-body text-body-sm text-on-surface">
                Sync active playback &amp; high-res album artwork
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-title-lg text-success shrink-0" aria-hidden="true">
                check_circle
              </span>
              <span className="font-body text-body-sm text-on-surface">
                Switch between Desktop PC, Phone &amp; Speakers
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-title-lg text-success shrink-0" aria-hidden="true">
                check_circle
              </span>
              <span className="font-body text-body-sm text-on-surface">
                Load your personal playlists and liked tracks
              </span>
            </div>
          </div>

          {(displayError || spotifyConfigured === false) && (
            <div
              role="alert"
              className="rounded-md bg-surface-container-high border border-outline-variant p-3 flex flex-col gap-2"
            >
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-title-lg text-error shrink-0" aria-hidden="true">
                  {displayError ? 'error' : 'info'}
                </span>
                <p className="font-body text-body-sm text-on-surface">
                  {displayError ||
                    'Configure SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in your environment variables (AI Studio Secrets or Vercel Environment Variables) to connect a live Spotify account.'}
                </p>
              </div>

              <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant">
                <span className="font-label text-label-sm text-secondary">
                  Exact Redirect URI for Spotify Developer Dashboard:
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

          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={startOAuth}
              disabled={connecting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-hover active:scale-95 disabled:opacity-60 transition-colors transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                login
              </span>
              <span className="font-label text-label-lg">
                {connecting ? 'Waiting for Spotify...' : 'Connect with Spotify'}
              </span>
            </button>

            <button
              type="button"
              onClick={onContinueDemo}
              className="w-full inline-flex items-center justify-center px-6 py-2 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
            >
              <span className="font-label text-label-md">Continue in Demo Mode</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
