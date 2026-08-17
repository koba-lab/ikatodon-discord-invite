export interface Account {
  id: string;
  username: string;
  acct: string;
  created_at: string;
  statuses_count: number;
  followers_count: number;
}

export interface AuthorizeUrlParams {
  baseUrl: string;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}

export function buildAuthorizeUrl(params: AuthorizeUrlParams): string {
  const url = new URL('/oauth/authorize', params.baseUrl);
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export interface ExchangeCodeParams {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  code: string;
  codeVerifier: string;
}

export type ExchangeCodeResult = { ok: true; accessToken: string } | { ok: false; reason: string };

export async function exchangeCodeForToken(params: ExchangeCodeParams): Promise<ExchangeCodeResult> {
  const response = await fetch(new URL('/oauth/token', params.baseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: params.clientId,
      client_secret: params.clientSecret,
      redirect_uri: params.redirectUri,
      code: params.code,
      code_verifier: params.codeVerifier,
      scope: 'profile',
    }),
  });

  if (!response.ok) {
    return { ok: false, reason: `token exchange failed: ${response.status}` };
  }

  const body = (await response.json()) as { access_token?: string };
  if (!body.access_token) {
    return { ok: false, reason: 'token exchange response missing access_token' };
  }

  return { ok: true, accessToken: body.access_token };
}

export interface FetchAccountParams {
  baseUrl: string;
  accessToken: string;
}

export async function fetchAccount(params: FetchAccountParams): Promise<Account | null> {
  const response = await fetch(new URL('/api/v1/accounts/verify_credentials', params.baseUrl), {
    headers: { Authorization: `Bearer ${params.accessToken}` },
  });

  if (!response.ok) return null;

  return (await response.json()) as Account;
}
