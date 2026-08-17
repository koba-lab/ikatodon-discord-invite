import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE_NAME, createSessionCookie, readSessionCookie, stateMatchesCookie } from '../src/cookie';

const SIGNING_KEY = 'test-signing-key';

function extractCookieValue(setCookieHeader: string): string {
  return setCookieHeader.split(';')[0] ?? '';
}

describe('createSessionCookie / readSessionCookie', () => {
  it('生成した Cookie をそのまま検証できる (ラウンドトリップ)', async () => {
    const payload = { nonce: 'nonce-value', codeVerifier: 'verifier-value' };
    const setCookie = await createSessionCookie(SIGNING_KEY, payload);
    const cookieHeader = extractCookieValue(setCookie);

    const result = await readSessionCookie(SIGNING_KEY, cookieHeader);
    expect(result).toEqual(payload);
  });

  it('HttpOnly, Secure, SameSite=Lax が付与されている', async () => {
    const setCookie = await createSessionCookie(SIGNING_KEY, { nonce: 'n', codeVerifier: 'v' });
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).not.toContain('SameSite=Strict');
  });

  it('署名鍵が異なると検証に失敗する (null を返す)', async () => {
    const setCookie = await createSessionCookie(SIGNING_KEY, { nonce: 'n', codeVerifier: 'v' });
    const cookieHeader = extractCookieValue(setCookie);

    const result = await readSessionCookie('different-key', cookieHeader);
    expect(result).toBeNull();
  });

  it('Cookie 値が改竄されていれば null を返す', async () => {
    const setCookie = await createSessionCookie(SIGNING_KEY, { nonce: 'n', codeVerifier: 'v' });
    const cookieHeader = extractCookieValue(setCookie).replace(`${SESSION_COOKIE_NAME}=`, `${SESSION_COOKIE_NAME}=tampered`);

    const result = await readSessionCookie(SIGNING_KEY, cookieHeader);
    expect(result).toBeNull();
  });

  it('Cookie ヘッダが無ければ null を返す', async () => {
    const result = await readSessionCookie(SIGNING_KEY, null);
    expect(result).toBeNull();
  });

  it('別名の Cookie が混在していても正しく抽出する', async () => {
    const setCookie = await createSessionCookie(SIGNING_KEY, { nonce: 'n', codeVerifier: 'v' });
    const cookieHeader = `other=value; ${extractCookieValue(setCookie)}; another=thing`;

    const result = await readSessionCookie(SIGNING_KEY, cookieHeader);
    expect(result).toEqual({ nonce: 'n', codeVerifier: 'v' });
  });
});

describe('stateMatchesCookie', () => {
  it('nonce と state が一致すれば true', () => {
    expect(stateMatchesCookie('abc', 'abc')).toBe(true);
  });

  it('nonce と state が異なれば false', () => {
    expect(stateMatchesCookie('abc', 'xyz')).toBe(false);
  });
});
