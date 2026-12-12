import crypto from 'node:crypto';
import type { Request } from 'express';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_CONSUMED_STATES = 2000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface SessionEntry {
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt: number;
  expiresAt: number;
}

interface SignedStatePayload {
  id: string;
  nh: string;
  exp: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthConsumedStates?: Map<string, number>;
  __oauthEphemeralSecret?: string;
};

const consumedStates = (globalStore.__oauthConsumedStates ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

function getSigningBaseSecret(): string {
  const configured =
    process.env['SESSION_SECRET'] || process.env['SPOTIFY_CLIENT_SECRET'];
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }
  if (!globalStore.__oauthEphemeralSecret) {
    globalStore.__oauthEphemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalStore.__oauthEphemeralSecret;
}

function deriveKey(purpose: string): Buffer {
  return crypto
    .createHmac('sha256', getSigningBaseSecret())
    .update(purpose, 'utf8')
    .digest();
}

function isValidHostname(host: string): boolean {
  return /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host);
}

function normalizeOriginUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === 'MY_APP_URL') return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return null;
  }
}

export function getAppUrl(req?: Request): string {
  const configured = process.env['APP_URL'] ? normalizeOriginUrl(process.env['APP_URL']) : null;
  if (configured) {
    return configured;
  }

  if (process.env['VERCEL']) {
    const forwardedHost = req?.headers['x-forwarded-host'];
    const rawForwarded = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost;
    const candidateHost = (rawForwarded || req?.headers.host || '').split(',')[0].trim();

    if (candidateHost && isValidHostname(candidateHost)) {
      const protoHeader = req?.headers['x-forwarded-proto'];
      const rawProto = (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader || 'https')
        .split(',')[0]
        .trim();
      const safeProto = rawProto === 'http' ? 'http' : 'https';
      return `${safeProto}://${candidateHost}`;
    }

    const vercelHost =
      process.env['VERCEL_PROJECT_PRODUCTION_URL'] || process.env['VERCEL_URL'];
    if (vercelHost) {
      const normalized = normalizeOriginUrl(vercelHost);
      if (normalized) return normalized;
    }
  }

  return 'http://localhost:3000';
}

export function getExpectedOrigin(req?: Request): string {
  return normalizeOriginUrl(getAppUrl(req)) || 'http://localhost:3000';
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  req?: Request,
): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin(req));
}

export function getRedirectUri(callbackPath = '/auth/callback', req?: Request): string {
  return `${getAppUrl(req)}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function signStatePayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', deriveKey('vespera-oauth-state-v1'))
    .update(encodedPayload, 'utf8')
    .digest('base64url');
}

export function createOAuthState(): { state: string; nonce: string } {
  const nonce = crypto.randomBytes(32).toString('hex');
  const payload: SignedStatePayload = {
    id: crypto.randomBytes(16).toString('hex'),
    nh: sha256Hex(nonce),
    exp: Date.now() + STATE_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signStatePayload(encoded);
  return { state: `${encoded}.${sig}`, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const dotIdx = incomingState.indexOf('.');
  if (dotIdx <= 0) return false;

  const encoded = incomingState.slice(0, dotIdx);
  const incomingSig = incomingState.slice(dotIdx + 1);
  if (!encoded || !incomingSig) return false;

  const expectedSig = signStatePayload(encoded);
  const expectedSigBuf = Buffer.from(expectedSig, 'utf8');
  const actualSigBuf = Buffer.from(incomingSig, 'utf8');
  if (
    expectedSigBuf.length !== actualSigBuf.length ||
    !crypto.timingSafeEqual(expectedSigBuf, actualSigBuf)
  ) {
    return false;
  }

  let payload: SignedStatePayload;
  try {
    payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SignedStatePayload;
  } catch {
    return false;
  }

  const now = Date.now();
  if (!payload.id || !payload.nh || typeof payload.exp !== 'number' || payload.exp <= now) {
    return false;
  }

  // Prune expired entries and prevent same-instance replay
  for (const [key, exp] of consumedStates.entries()) {
    if (exp <= now) consumedStates.delete(key);
  }
  if (consumedStates.has(payload.id)) {
    return false;
  }
  while (consumedStates.size >= MAX_CONSUMED_STATES) {
    const oldestKey = consumedStates.keys().next().value;
    if (!oldestKey) break;
    consumedStates.delete(oldestKey);
  }
  consumedStates.set(payload.id, payload.exp);

  const expectedNonceBuf = Buffer.from(payload.nh, 'utf8');
  const actualNonceBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedNonceBuf.length === actualNonceBuf.length &&
    crypto.timingSafeEqual(expectedNonceBuf, actualNonceBuf)
  );
}

export function sealSessionCookie(
  accessToken: string,
  refreshToken: string | undefined,
  expiresInSeconds: number,
): string {
  const now = Date.now();
  const entry: SessionEntry = {
    accessToken,
    refreshToken,
    tokenExpiresAt: now + Math.max(60, expiresInSeconds) * 1000,
    expiresAt: now + SESSION_TTL_MS,
  };

  const iv = crypto.randomBytes(12);
  const key = deriveKey('vespera-session-cookie-v1');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(entry), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function unsealSessionCookie(cookieValue: string | undefined): SessionEntry | null {
  if (!cookieValue) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 3) return null;

  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const encrypted = Buffer.from(parts[2], 'base64url');
    const key = deriveKey('vespera-session-cookie-v1');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const entry = JSON.parse(decrypted.toString('utf8')) as SessionEntry;

    if (!entry.accessToken || typeof entry.expiresAt !== 'number' || entry.expiresAt <= Date.now()) {
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Authentication successful. Redirecting back to Vespera Audio...'
    : `Authentication failed: ${escapeHtml(errorMessage || 'Unable to complete Spotify sign-in.')}`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Spotify OAuth Callback</title></head>
  <body style="background:#0E1015;color:#EFF0FD;font-family:sans-serif;padding:24px;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else if (${success ? 'true' : 'false'}) {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
    ${!success ? '<p><a href="/" style="color:#8290B6;">Return to Vespera Audio</a></p>' : ''}
  </body>
</html>`;
}
