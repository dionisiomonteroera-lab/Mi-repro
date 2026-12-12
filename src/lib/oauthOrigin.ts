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
  const receivedOutcomeRef = useRef<boolean>(false);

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
        receivedOutcomeRef.current = true;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        setNeedsSetup(false);
        setFallbackUrl(null);
        onSuccess();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        receivedOutcomeRef.current = true;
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
    receivedOutcomeRef.current = false;

    const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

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
            `Authentication endpoint returned HTTP ${response.status}. Check environment variables (SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET) and deployment logs.`
        );
        return;
      }

      if (!popup || popup.closed) {
        setConnecting(false);
        if (!isInIframe) {
          setFallbackUrl(data.url);
        }
        setError(
          isInIframe
            ? 'Popup was blocked by your browser. Allow popups for this site or open the standalone app URL in a new tab.'
            : 'Popup was blocked by your browser. Allow popups or use the direct Spotify link below.'
        );
        return;
      }

      popup.location.replace(data.url);
      popupRef.current = popup;
      stopPolling();

      const authUrl = data.url;
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);

        if (receivedOutcomeRef.current) return;

        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as { connected?: boolean; apiError?: string };
            if (status.connected) {
              setError(null);
              setNeedsSetup(false);
              setFallbackUrl(null);
              onSuccess();
              return;
            }
          }
          if (!isInIframe) {
            setFallbackUrl(authUrl);
          }
          setError(
            isInIframe
              ? 'Spotify sign-in did not complete inside the preview frame. If using Brave or strict cookie blocking, allow third-party cookies for this preview or open the app in its own tab, and verify the Redirect URI below.'
              : 'Spotify sign-in closed before completing. Check that the Redirect URI below matches your Spotify Developer Dashboard (and that your email is in User Management if in Development Mode), or try the direct login link below.'
          );
        } catch {
          setError('Could not verify Spotify login status after closing the popup.');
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
