import cookieParser from 'cookie-parser';
import express from 'express';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  sealSessionCookie,
  unsealSessionCookie,
} from './oauthHelpers.ts';

const SPOTIFY_AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

const SPOTIFY_SCOPES = [
  'streaming',
  'user-read-private',
  'user-read-email',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read',
  'user-library-modify',
].join(' ');

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

function getSpotifyCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = (process.env['SPOTIFY_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['SPOTIFY_CLIENT_SECRET'] || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

function getBasicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`;
}

async function getValidAccessToken(
  req: express.Request,
  res: express.Response,
): Promise<string | null> {
  const rawCookie = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const entry = unsealSessionCookie(rawCookie);
  if (!entry) return null;

  if (Date.now() < entry.tokenExpiresAt - 60_000) {
    return entry.accessToken;
  }

  if (!entry.refreshToken) {
    return entry.accessToken;
  }

  const creds = getSpotifyCredentials();
  if (!creds) return entry.accessToken;

  try {
    const resp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: getBasicAuthHeader(creds.clientId, creds.clientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: entry.refreshToken,
      }),
    });

    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!resp.ok || !data.access_token) {
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      return null;
    }

    const sealed = sealSessionCookie(
      data.access_token,
      data.refresh_token || entry.refreshToken,
      data.expires_in || 3600,
    );
    res.cookie(SESSION_COOKIE_NAME, sealed, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return data.access_token;
  } catch {
    return entry.accessToken;
  }
}

async function spotifyFetch(
  accessToken: string,
  endpoint: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${SPOTIFY_API_BASE}${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });
}

function isValidSpotifyId(value: string): boolean {
  return /^[a-zA-Z0-9]{1,64}$/.test(value);
}

function isValidSpotifyUri(value: string): boolean {
  return /^spotify:(track|album|playlist|artist):[a-zA-Z0-9]{1,64}$/.test(value);
}

function mapSpotifyTrack(item: Record<string, unknown>, playlistId = 'spotify-library') {
  const album = (item['album'] as Record<string, unknown>) || {};
  const albumImages = (album['images'] as { url: string }[]) || [];
  const artists = (item['artists'] as { name: string }[]) || [];
  const durationMs = typeof item['duration_ms'] === 'number' ? item['duration_ms'] : 0;

  return {
    id: String(item['id'] || ''),
    uri: String(item['uri'] || ''),
    previewUrl: typeof item['preview_url'] === 'string' ? item['preview_url'] : undefined,
    title: String(item['name'] || 'Untitled Track'),
    artist: artists.map((a) => a.name).join(', ') || 'Unknown Artist',
    album: String(album['name'] || ''),
    durationSec: Math.max(1, Math.round(durationMs / 1000)),
    art: albumImages[0]?.url || '',
    playlistId,
    mood: 'ambient' as const,
    bpm: 80,
    baseFreq: 164.81,
  };
}

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(cookieParser());

  // 1. Return Spotify authorization URL and set browser-bound CSRF state nonce cookie
  app.get('/api/auth/url', (req, res) => {
    const creds = getSpotifyCredentials();
    const redirectUri = getRedirectUri('/auth/callback', req);
    if (!creds) {
      res.status(400).json({
        configured: false,
        redirectUri,
        error:
          'SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are not configured in environment variables.',
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: SPOTIFY_SCOPES,
      state,
      show_dialog: 'true',
    });

    res.json({
      configured: true,
      redirectUri,
      url: `${SPOTIFY_AUTHORIZE_URL}?${params.toString()}`,
    });
  });

  // 2. OAuth Callback handler (both with and without trailing slash)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      const reason = error
        ? `Spotify error: ${error}`
        : !code
        ? 'Missing authorization code from Spotify'
        : !stateNonce
        ? 'Missing OAuth state cookie (if using Brave inside an iframe, allow third-party cookies or open the app in a dedicated tab)'
        : 'Invalid or expired OAuth state';
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, reason));
      return;
    }

    const creds = getSpotifyCredentials();
    if (!creds) {
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Spotify credentials not configured'));
      return;
    }

    try {
      const tokenResp = await fetch(SPOTIFY_TOKEN_URL, {
        method: 'POST',
        headers: {
          Authorization: getBasicAuthHeader(creds.clientId, creds.clientSecret),
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: getRedirectUri('/auth/callback', req),
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error?: string;
        error_description?: string;
      };

      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      const sealed = sealSessionCookie(
        tokenData.access_token,
        tokenData.refresh_token,
        tokenData.expires_in || 3600,
      );

      res.cookie(SESSION_COOKIE_NAME, sealed, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Spotify OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Spotify token exchange failed'));
    }
  });

  // 3. Check auth status and current Spotify profile
  app.get('/api/auth/status', async (req, res) => {
    const configured = Boolean(getSpotifyCredentials());
    const redirectUri = getRedirectUri('/auth/callback', req);
    const token = await getValidAccessToken(req, res);

    if (!token) {
      res.json({ connected: false, configured, redirectUri });
      return;
    }

    try {
      const meResp = await spotifyFetch(token, '/me');
      if (!meResp.ok) {
        if (meResp.status === 401) {
          res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
          res.json({ connected: false, configured, redirectUri });
          return;
        }
        const apiError =
          meResp.status === 403
            ? 'Spotify returned 403 Forbidden. In Spotify Developer Dashboard (Development Mode), add your Spotify email under User Management.'
            : `Spotify profile request returned HTTP ${meResp.status}.`;
        res.json({ connected: true, configured, redirectUri, apiError });
        return;
      }

      const me = (await meResp.json()) as {
        id?: string;
        display_name?: string;
        email?: string;
        product?: string;
        images?: { url: string }[];
      };

      res.json({
        connected: true,
        configured,
        redirectUri,
        user: {
          id: me.id || '',
          displayName: me.display_name || 'Spotify Listener',
          email: me.email || '',
          product: me.product || 'free',
          avatar: me.images?.[0]?.url || '',
        },
      });
    } catch {
      res.json({ connected: true, configured, redirectUri });
    }
  });

  // 4. Logout (CSRF origin-checked)
  app.post('/api/auth/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, req)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // 4b. Provide short-lived access token to same-origin Spotify Web Playback SDK (Premium browser audio)
  app.post('/api/spotify/sdk-token', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, req)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const token = await getValidAccessToken(req, res);
    if (!token) {
      res.status(401).json({ error: 'Not authenticated with Spotify' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ accessToken: token });
  });

  // 5. Spotify Web API proxy routes
  app.get('/api/spotify/overview', async (req, res) => {
    const token = await getValidAccessToken(req, res);
    if (!token) {
      res.status(401).json({ error: 'Not authenticated with Spotify' });
      return;
    }

    try {
      const [meResp, playlistsResp, likedResp, devicesResp, playerResp] = await Promise.all([
        spotifyFetch(token, '/me'),
        spotifyFetch(token, '/me/playlists?limit=20'),
        spotifyFetch(token, '/me/tracks?limit=30'),
        spotifyFetch(token, '/me/player/devices'),
        spotifyFetch(token, '/me/player'),
      ]);

      if (playlistsResp.status === 401 || likedResp.status === 401) {
        res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
        res.status(401).json({ error: 'Spotify session expired. Please reconnect your account.' });
        return;
      }

      if (playlistsResp.status === 403 && likedResp.status === 403) {
        res.status(403).json({
          error:
            'Spotify denied library access (403). If your Spotify app is in Development Mode, add your Spotify email under User Management in Spotify Developer Dashboard.',
        });
        return;
      }

      const meJson = meResp.ok ? ((await meResp.json()) as { id?: string }) : {};
      const currentUserId = meJson.id || '';

      const playlistsJson = playlistsResp.ok
        ? ((await playlistsResp.json()) as {
            items?: Array<{
              id: string;
              name: string;
              description?: string;
              uri: string;
              owner?: { id?: string };
              images?: { url: string }[];
              tracks?: { total?: number };
              items?: { total?: number };
            }>;
          })
        : { items: [] };

      const likedJson = likedResp.ok
        ? ((await likedResp.json()) as {
            items?: Array<{ track?: Record<string, unknown>; item?: Record<string, unknown> }>;
          })
        : { items: [] };

      const devicesJson = devicesResp.ok
        ? ((await devicesResp.json()) as {
            devices?: Array<{
              id: string | null;
              name: string;
              type: string;
              is_active: boolean;
              volume_percent: number | null;
            }>;
          })
        : { devices: [] };

      let playback = null;
      if (playerResp.status === 200) {
        const p = (await playerResp.json()) as {
          is_playing?: boolean;
          progress_ms?: number;
          shuffle_state?: boolean;
          repeat_state?: 'off' | 'context' | 'track';
          device?: { id?: string | null; name?: string; volume_percent?: number | null };
          item?: Record<string, unknown> | null;
        };
        playback = {
          isPlaying: Boolean(p.is_playing),
          progressSec: Math.floor((p.progress_ms || 0) / 1000),
          shuffle: Boolean(p.shuffle_state),
          repeat: p.repeat_state === 'track' ? 'one' : p.repeat_state === 'context' ? 'all' : 'off',
          deviceId: p.device?.id || '',
          volumePercent: p.device?.volume_percent ?? 72,
          track: p.item && p.item['id'] ? mapSpotifyTrack(p.item) : null,
        };
      }

      const mappedPlaylists = (playlistsJson.items || []).map((pl) => {
        const total = pl.items?.total ?? pl.tracks?.total ?? 0;
        const owned = currentUserId ? pl.owner?.id === currentUserId : true;
        return {
          id: pl.id,
          uri: pl.uri,
          title: pl.name,
          description: pl.description || 'Synced Spotify playlist',
          trackCount: total,
          durationLabel: `${total} tracks`,
          shortMeta: `${total} TRACKS`,
          cover: pl.images?.[0]?.url || '',
          isRecent: true,
          isCreatedByUser: owned,
          tracks: [],
        };
      });

      const mappedLiked = (likedJson.items || [])
        .map((entry) => entry.item || entry.track)
        .filter((t): t is Record<string, unknown> => Boolean(t && t['id']))
        .map((t) => mapSpotifyTrack(t, 'liked-songs'));

      const mappedDevices = (devicesJson.devices || [])
        .filter((d) => Boolean(d.id))
        .map((d) => ({
          id: d.id as string,
          label: d.name,
          isActive: d.is_active,
          volumePercent: d.volume_percent ?? 72,
        }));

      res.json({
        playlists: mappedPlaylists,
        likedTracks: mappedLiked,
        devices: mappedDevices,
        playback,
      });
    } catch (err) {
      console.error('Spotify overview error:', err);
      res.status(500).json({ error: 'Failed to load Spotify library' });
    }
  });

  app.get('/api/spotify/playlist/:id/tracks', async (req, res) => {
    const token = await getValidAccessToken(req, res);
    if (!token) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const playlistId = req.params['id'];
    if (!playlistId || !isValidSpotifyId(playlistId)) {
      res.status(400).json({ error: 'Invalid playlist ID' });
      return;
    }

    try {
      let resp = await spotifyFetch(token, `/playlists/${playlistId}/items?limit=50`);
      if (resp.status === 404 || resp.status === 400) {
        resp = await spotifyFetch(token, `/playlists/${playlistId}/tracks?limit=50`);
      }
      if (!resp.ok) {
        const message =
          resp.status === 403
            ? 'Spotify Development Mode only allows reading tracks for playlists you own or collaborate on. Select one of your created playlists or open Liked Songs.'
            : `Failed to fetch playlist tracks (HTTP ${resp.status}).`;
        res.status(resp.status).json({ error: message });
        return;
      }
      const data = (await resp.json()) as {
        total?: number;
        items?: Array<{
          item?: Record<string, unknown> | null;
          track?: Record<string, unknown> | null;
        }>;
      };
      const tracks = (data.items || [])
        .map((i) => i.item || i.track)
        .filter((t): t is Record<string, unknown> => Boolean(t && t['id']))
        .map((t) => mapSpotifyTrack(t, playlistId));
      res.json({ tracks, total: typeof data.total === 'number' ? data.total : tracks.length });
    } catch {
      res.status(500).json({ error: 'Failed to fetch playlist tracks' });
    }
  });

  app.get('/api/spotify/playback', async (req, res) => {
    const token = await getValidAccessToken(req, res);
    if (!token) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    try {
      const [playerResp, devicesResp] = await Promise.all([
        spotifyFetch(token, '/me/player'),
        spotifyFetch(token, '/me/player/devices'),
      ]);

      let playback = null;
      if (playerResp.status === 200) {
        const p = (await playerResp.json()) as {
          is_playing?: boolean;
          progress_ms?: number;
          shuffle_state?: boolean;
          repeat_state?: 'off' | 'context' | 'track';
          device?: { id?: string | null; volume_percent?: number | null };
          item?: Record<string, unknown> | null;
        };
        playback = {
          isPlaying: Boolean(p.is_playing),
          progressSec: Math.floor((p.progress_ms || 0) / 1000),
          shuffle: Boolean(p.shuffle_state),
          repeat: p.repeat_state === 'track' ? 'one' : p.repeat_state === 'context' ? 'all' : 'off',
          deviceId: p.device?.id || '',
          volumePercent: p.device?.volume_percent ?? 72,
          track: p.item && p.item['id'] ? mapSpotifyTrack(p.item) : null,
        };
      }

      const devicesJson = devicesResp.ok
        ? ((await devicesResp.json()) as {
            devices?: Array<{
              id: string | null;
              name: string;
              is_active: boolean;
              volume_percent: number | null;
            }>;
          })
        : { devices: [] };

      res.json({
        playback,
        devices: (devicesJson.devices || [])
          .filter((d) => Boolean(d.id))
          .map((d) => ({
            id: d.id as string,
            label: d.name,
            isActive: d.is_active,
            volumePercent: d.volume_percent ?? 72,
          })),
      });
    } catch {
      res.status(500).json({ error: 'Failed to poll Spotify playback' });
    }
  });

  app.get('/api/spotify/search', async (req, res) => {
    const token = await getValidAccessToken(req, res);
    if (!token) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
    if (!q) {
      res.json({ tracks: [], playlists: [] });
      return;
    }

    try {
      const resp = await spotifyFetch(
        token,
        `/search?q=${encodeURIComponent(q.slice(0, 100))}&type=track,playlist&limit=10`,
      );
      if (!resp.ok) {
        res.status(resp.status).json({ error: 'Search failed' });
        return;
      }
      const data = (await resp.json()) as {
        tracks?: { items?: Record<string, unknown>[] };
        playlists?: {
          items?: Array<{
            id: string;
            name: string;
            description?: string;
            uri: string;
            images?: { url: string }[];
            tracks?: { total?: number };
            items?: { total?: number };
          } | null>;
        };
      };

      res.json({
        tracks: (data.tracks?.items || []).map((t) => mapSpotifyTrack(t)),
        playlists: (data.playlists?.items || [])
          .filter((p): p is NonNullable<typeof p> => Boolean(p && p.id))
          .map((pl) => {
            const total = pl.items?.total ?? pl.tracks?.total ?? 0;
            return {
              id: pl.id,
              uri: pl.uri,
              title: pl.name,
              description: pl.description || 'Spotify playlist',
              trackCount: total,
              durationLabel: `${total} tracks`,
              shortMeta: `${total} TRACKS`,
              cover: pl.images?.[0]?.url || '',
              isRecent: false,
              isCreatedByUser: false,
              tracks: [],
            };
          }),
      });
    } catch {
      res.status(500).json({ error: 'Search failed' });
    }
  });

  async function handleSpotifyMutation(
    req: express.Request,
    res: express.Response,
    action: (token: string) => Promise<Response>,
  ) {
    if (!isAllowedRequestOrigin(req.headers.origin, req)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const token = await getValidAccessToken(req, res);
    if (!token) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    try {
      const resp = await action(token);
      if (resp.status === 204 || resp.ok) {
        res.json({ ok: true });
        return;
      }
      let message = 'Spotify playback command failed';
      try {
        const errJson = (await resp.json()) as { error?: { message?: string } };
        if (errJson.error?.message) message = errJson.error.message;
      } catch {
        // Ignore parse error
      }
      if (resp.status === 404 || /no active device/i.test(message)) {
        message =
          'No active Spotify device found — open Spotify on your phone, desktop app, or open.spotify.com and press play once, then click Refresh next to the device selector.';
      } else if (resp.status === 403 && /premium/i.test(message)) {
        message =
          'Spotify requires a Spotify Premium account to control playback remotely via the Web API.';
      }
      res.status(resp.status).json({ error: message });
    } catch {
      res.status(500).json({ error: 'Failed to reach Spotify API' });
    }
  }

  app.post('/api/spotify/play', (req, res) => {
    const { contextUri, uris, deviceId } = (req.body || {}) as {
      contextUri?: string;
      uris?: string[];
      deviceId?: string;
    };
    const body: Record<string, unknown> = {};
    if (typeof contextUri === 'string' && isValidSpotifyUri(contextUri)) {
      body['context_uri'] = contextUri;
    }
    if (Array.isArray(uris)) {
      const validUris = uris.filter((u) => typeof u === 'string' && isValidSpotifyUri(u));
      if (validUris.length > 0) body['uris'] = validUris;
    }
    const deviceQuery =
      typeof deviceId === 'string' && isValidSpotifyId(deviceId)
        ? `?device_id=${encodeURIComponent(deviceId)}`
        : '';

    return handleSpotifyMutation(req, res, async (token) => {
      const firstResp = await spotifyFetch(token, `/me/player/play${deviceQuery}`, {
        method: 'PUT',
        body: Object.keys(body).length > 0 ? JSON.stringify(body) : undefined,
      });

      if (firstResp.status === 404 && !deviceQuery) {
        const devicesResp = await spotifyFetch(token, '/me/player/devices');
        if (devicesResp.ok) {
          const devicesJson = (await devicesResp.json()) as {
            devices?: Array<{ id: string | null; is_active: boolean; is_restricted?: boolean }>;
          };
          const available = (devicesJson.devices || []).filter(
            (d) => Boolean(d.id) && !d.is_restricted,
          );
          const fallbackDevice = available.find((d) => d.is_active) || available[0];
          if (fallbackDevice?.id) {
            return spotifyFetch(
              token,
              `/me/player/play?device_id=${encodeURIComponent(fallbackDevice.id)}`,
              {
                method: 'PUT',
                body: Object.keys(body).length > 0 ? JSON.stringify(body) : undefined,
              },
            );
          }
        }
      }

      return firstResp;
    });
  });

  app.post('/api/spotify/pause', (req, res) =>
    handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, '/me/player/pause', { method: 'PUT' }),
    ),
  );

  app.post('/api/spotify/next', (req, res) =>
    handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, '/me/player/next', { method: 'POST' }),
    ),
  );

  app.post('/api/spotify/previous', (req, res) =>
    handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, '/me/player/previous', { method: 'POST' }),
    ),
  );

  app.put('/api/spotify/seek', (req, res) => {
    const rawPos = (req.body as { positionMs?: unknown })?.positionMs;
    const positionMs =
      typeof rawPos === 'number' && Number.isFinite(rawPos)
        ? Math.max(0, Math.floor(rawPos))
        : 0;
    return handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, `/me/player/seek?position_ms=${positionMs}`, { method: 'PUT' }),
    );
  });

  app.put('/api/spotify/volume', (req, res) => {
    const rawVol = (req.body as { volumePercent?: unknown })?.volumePercent;
    const volumePercent =
      typeof rawVol === 'number' && Number.isFinite(rawVol)
        ? Math.max(0, Math.min(100, Math.round(rawVol)))
        : 72;
    return handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, `/me/player/volume?volume_percent=${volumePercent}`, { method: 'PUT' }),
    );
  });

  app.put('/api/spotify/shuffle', (req, res) => {
    const state = Boolean((req.body as { state?: unknown })?.state);
    return handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, `/me/player/shuffle?state=${state}`, { method: 'PUT' }),
    );
  });

  app.put('/api/spotify/repeat', (req, res) => {
    const mode = (req.body as { mode?: unknown })?.mode;
    const spotifyMode = mode === 'one' ? 'track' : mode === 'all' ? 'context' : 'off';
    return handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, `/me/player/repeat?state=${spotifyMode}`, { method: 'PUT' }),
    );
  });

  app.put('/api/spotify/transfer', (req, res) => {
    const deviceId = (req.body as { deviceId?: unknown })?.deviceId;
    if (typeof deviceId !== 'string' || !isValidSpotifyId(deviceId)) {
      res.status(400).json({ error: 'Invalid device ID' });
      return;
    }
    return handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, '/me/player', {
        method: 'PUT',
        body: JSON.stringify({ device_ids: [deviceId], play: true }),
      }),
    );
  });

  app.post('/api/spotify/queue', (req, res) => {
    const uri = (req.body as { uri?: unknown })?.uri;
    if (typeof uri !== 'string' || !isValidSpotifyUri(uri)) {
      res.status(400).json({ error: 'Invalid track URI' });
      return;
    }
    return handleSpotifyMutation(req, res, (token) =>
      spotifyFetch(token, `/me/player/queue?uri=${encodeURIComponent(uri)}`, { method: 'POST' }),
    );
  });

  app.put('/api/spotify/library/like', (req, res) => {
    const trackId = (req.body as { trackId?: unknown })?.trackId;
    if (typeof trackId !== 'string' || !isValidSpotifyId(trackId)) {
      res.status(400).json({ error: 'Invalid track ID' });
      return;
    }
    return handleSpotifyMutation(req, res, async (token) => {
      const resp = await spotifyFetch(
        token,
        `/me/library?uris=${encodeURIComponent(`spotify:track:${trackId}`)}`,
        { method: 'PUT' },
      );
      if (resp.status === 404) {
        return spotifyFetch(token, `/me/tracks?ids=${encodeURIComponent(trackId)}`, {
          method: 'PUT',
        });
      }
      return resp;
    });
  });

  app.delete('/api/spotify/library/like', (req, res) => {
    const trackId = (req.body as { trackId?: unknown })?.trackId;
    if (typeof trackId !== 'string' || !isValidSpotifyId(trackId)) {
      res.status(400).json({ error: 'Invalid track ID' });
      return;
    }
    return handleSpotifyMutation(req, res, async (token) => {
      const resp = await spotifyFetch(
        token,
        `/me/library?uris=${encodeURIComponent(`spotify:track:${trackId}`)}`,
        { method: 'DELETE' },
      );
      if (resp.status === 404) {
        return spotifyFetch(token, `/me/tracks?ids=${encodeURIComponent(trackId)}`, {
          method: 'DELETE',
        });
      }
      return resp;
    });
  });

  return app;
}
