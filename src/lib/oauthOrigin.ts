import { useCallback, useEffect, useRef, useState } from 'react';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export interface UseSpotifyOAuthOptions {
  onSuccess: () => void;
}

export function useSpotifyOAuth({ onSuccess }: UseSpotifyOAuthOptions) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [redirectUri, setRedirectUri] = useState<string>(
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : ''
  );

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        setNeedsSetup(false);
        onSuccess();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(event.data.error || 'Spotify authentication failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onSuccess, stopPolling]);

  const startOAuth = useCallback(async () => {
    setError(null);
    setNeedsSetup(false);
    setConnecting(true);

    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await response.json()) as {
        configured?: boolean;
        url?: string;
        redirectUri?: string;
        error?: string;
      };

      if (data.redirectUri) {
        setRedirectUri(data.redirectUri);
      }

      if (!response.ok || !data.url) {
        setConnecting(false);
        if (data.configured === false) {
          setNeedsSetup(true);
        }
        setError(data.error || 'Could not initialize Spotify authentication.');
        return;
      }

      const popup = window.open(data.url, 'spotify_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnecting(false);
        setError('Popups were blocked by your browser. Please allow popups and try again.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);

        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as { connected?: boolean };
            if (status.connected) {
              setError(null);
              setNeedsSetup(false);
              onSuccess();
            }
          }
        } catch {
          // Ignore transient status errors when popup closes manually
        }
      }, 500);
    } catch {
      setConnecting(false);
      setError('Unable to reach the authentication server.');
    }
  }, [onSuccess, stopPolling]);

  const clearFeedback = useCallback(() => {
    setError(null);
    setNeedsSetup(false);
  }, []);

  return {
    connecting,
    error,
    needsSetup,
    redirectUri,
    startOAuth,
    clearFeedback,
  };
}
