import { constantTimeEqual, hmacSignBase64Url, hmacVerify } from './crypto';

export const SESSION_COOKIE_NAME = 'ikatodon_invite_session';
const SESSION_COOKIE_MAX_AGE_SECONDS = 600;

export interface SessionPayload {
  nonce: string;
  codeVerifier: string;
}

function base64UrlEncodeString(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecodeToString(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export async function createSessionCookie(signingKey: string, payload: SessionPayload): Promise<string> {
  const encodedPayload = base64UrlEncodeString(JSON.stringify(payload));
  const signature = await hmacSignBase64Url(signingKey, encodedPayload);
  const value = `${encodedPayload}.${signature}`;
  return [
    `${SESSION_COOKIE_NAME}=${value}`,
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    `Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}`,
    'Path=/',
  ].join('; ');
}

export function expireSessionCookie(): string {
  return [`${SESSION_COOKIE_NAME}=`, 'HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=0', 'Path=/'].join('; ');
}

function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName === name) {
      return rest.join('=');
    }
  }
  return null;
}

export async function readSessionCookie(signingKey: string, cookieHeader: string | null): Promise<SessionPayload | null> {
  const rawValue = extractCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  if (!rawValue) return null;

  const separatorIndex = rawValue.lastIndexOf('.');
  if (separatorIndex === -1) return null;

  const encodedPayload = rawValue.slice(0, separatorIndex);
  const signature = rawValue.slice(separatorIndex + 1);

  const isValid = await hmacVerify(signingKey, encodedPayload, signature);
  if (!isValid) return null;

  try {
    const parsed = JSON.parse(base64UrlDecodeToString(encodedPayload)) as unknown;
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as SessionPayload).nonce === 'string' &&
      typeof (parsed as SessionPayload).codeVerifier === 'string'
    ) {
      return parsed as SessionPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function stateMatchesCookie(cookieNonce: string, queryState: string): boolean {
  return constantTimeEqual(cookieNonce, queryState);
}
