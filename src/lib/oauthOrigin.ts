import { useCallback, useEffect, useRef, useState } from 'react';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export interface UseSpotifyOAuthOptions {
  onSuccess: () => void;
  initialRedirectUri?: string;
}

export function useSpotifyOAuth({
  onSuccess,
  initialRedirectUri,
}: UseSpotifyOAuthOptions) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [redirectUri, setRedirectUri] = useState<string>(
    initialRedirectUri ||
      (typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '')
  );

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialRedirectUri) {
      setRedirectUri(initialRedirectUri);
    }
  }, [initialRedirectUri]);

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
        setFallbackUrl(null);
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
    setFallbackUrl(null);
    setConnecting(true);

    // Open popup synchronously on click so Brave / Safari do not block it after await
    const popup = window.open('', 'spotify_oauth_popup', 'width=600,height=720');
    if (popup) {
      try {
        popup.document.write(
          '<!doctype html><html><body style="background:#0E1015;color:#EFF0FD;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;"><p>Connecting to Spotify...</p></body></html>'
        );
      } catch {
        // Ignore document write restrictions
      }
    }

    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const rawText = await response.text();
      let data: {
        configured?: boolean;
        url?: string;
        redirectUri?: string;
        error?: string;
      } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        // Non-JSON response (e.g. serverless 500/404 page)
      }

      if (data.redirectUri) {
        setRedirectUri(data.redirectUri);
      }

      if (!response.ok || !data.url) {
        if (popup && !popup.closed) popup.close();
        setConnecting(false);
        if (data.configured === false) {
          setNeedsSetup(true);
        }
        setError(
          data.error ||
            `Authentication endpoint returned HTTP ${response.status}. Check Vercel environment variables and deployment logs.`
        );
        return;
      }

      if (!popup || popup.closed) {
        setConnecting(false);
        setFallbackUrl(data.url);
        setError('Popup was blocked by your browser. Allow popups or use the direct Spotify link below.');
        return;
      }

      popup.location.replace(data.url);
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
              setFallbackUrl(null);
              onSuccess();
            }
          }
        } catch {
          // Ignore transient status errors on manual close
        }
      }, 500);
    } catch {
      if (popup && !popup.closed) popup.close();
      setConnecting(false);
      setError('Unable to reach the authentication server (/api/auth/url).');
    }
  }, [onSuccess, stopPolling]);

  const clearFeedback = useCallback(() => {
    setError(null);
    setNeedsSetup(false);
    setFallbackUrl(null);
  }, []);

  return {
    connecting,
    error,
    needsSetup,
    fallbackUrl,
    redirectUri,
    startOAuth,
    clearFeedback,
  };
}
