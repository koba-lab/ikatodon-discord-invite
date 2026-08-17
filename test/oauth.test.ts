import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildAuthorizeUrl, exchangeCodeForToken, fetchAccount } from '../src/oauth';

describe('buildAuthorizeUrl', () => {
  it('scope=profile と PKCE パラメータを含む認可 URL を組み立てる', () => {
    const url = new URL(
      buildAuthorizeUrl({
        baseUrl: 'https://ikatodon.example',
        clientId: 'client-id',
        redirectUri: 'https://invite.ikatodon.example/callback',
        state: 'nonce-value',
        codeChallenge: 'challenge-value',
      }),
    );

    expect(url.origin + url.pathname).toBe('https://ikatodon.example/oauth/authorize');
    expect(url.searchParams.get('client_id')).toBe('client-id');
    expect(url.searchParams.get('redirect_uri')).toBe('https://invite.ikatodon.example/callback');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('profile');
    expect(url.searchParams.get('state')).toBe('nonce-value');
    expect(url.searchParams.get('code_challenge')).toBe('challenge-value');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  });
});

describe('exchangeCodeForToken', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('access_token を含むレスポンスなら ok:true を返す', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ access_token: 'token-abc' }), { status: 200 })),
    );

    const result = await exchangeCodeForToken({
      baseUrl: 'https://ikatodon.example',
      clientId: 'id',
      clientSecret: 'secret',
      redirectUri: 'https://invite.example/callback',
      code: 'auth-code',
      codeVerifier: 'verifier',
    });

    expect(result).toEqual({ ok: true, accessToken: 'token-abc' });
  });

  it('HTTP エラーなら ok:false を返す', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 400 })));

    const result = await exchangeCodeForToken({
      baseUrl: 'https://ikatodon.example',
      clientId: 'id',
      clientSecret: 'secret',
      redirectUri: 'https://invite.example/callback',
      code: 'bad-code',
      codeVerifier: 'verifier',
    });

    expect(result.ok).toBe(false);
  });

  it('access_token が欠けたレスポンスなら ok:false を返す', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })));

    const result = await exchangeCodeForToken({
      baseUrl: 'https://ikatodon.example',
      clientId: 'id',
      clientSecret: 'secret',
      redirectUri: 'https://invite.example/callback',
      code: 'code',
      codeVerifier: 'verifier',
    });

    expect(result.ok).toBe(false);
  });
});

describe('fetchAccount', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('成功時にアカウント情報を返す', async () => {
    const account = {
      id: '1',
      username: 'alice',
      acct: 'alice',
      created_at: '2020-01-01T00:00:00.000Z',
      statuses_count: 10,
      followers_count: 5,
    };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(account), { status: 200 })));

    const result = await fetchAccount({ baseUrl: 'https://ikatodon.example', accessToken: 'token' });
    expect(result).toEqual(account);
  });

  it('失敗時は null を返す', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 401 })));

    const result = await fetchAccount({ baseUrl: 'https://ikatodon.example', accessToken: 'invalid' });
    expect(result).toBeNull();
  });
});
