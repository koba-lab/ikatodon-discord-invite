import { createSessionCookie, expireSessionCookie, readSessionCookie, stateMatchesCookie } from './cookie';
import { randomBase64Url, sha256Base64Url } from './crypto';
import { createInvite, postToWebhook } from './discord';
import { isEligible } from './eligibility';
import { buildAuthorizeUrl, exchangeCodeForToken, fetchAccount } from './oauth';
import { renderErrorPage } from './pages';

export interface Env {
  MASTODON_BASE_URL: string;
  MASTODON_CLIENT_ID: string;
  MASTODON_CLIENT_SECRET: string;
  REDIRECT_URI: string;
  DISCORD_BOT_TOKEN: string;
  DISCORD_CHANNEL_ID: string;
  DISCORD_LOG_WEBHOOK_URL: string;
  COOKIE_SIGNING_KEY: string;
}

const INVITE_MAX_AGE_SECONDS = 1800;
const INVITE_MAX_USES = 1;

function htmlErrorResponse(status: number, message: string, detail?: string, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(renderErrorPage(message, detail), { status, headers });
}

async function handleStart(env: Env): Promise<Response> {
  const nonce = randomBase64Url(32);
  const codeVerifier = randomBase64Url(64);
  const codeChallenge = await sha256Base64Url(codeVerifier);

  const cookie = await createSessionCookie(env.COOKIE_SIGNING_KEY, { nonce, codeVerifier });
  const authorizeUrl = buildAuthorizeUrl({
    baseUrl: env.MASTODON_BASE_URL,
    clientId: env.MASTODON_CLIENT_ID,
    redirectUri: env.REDIRECT_URI,
    state: nonce,
    codeChallenge,
  });

  return new Response(null, {
    status: 302,
    headers: { Location: authorizeUrl, 'Set-Cookie': cookie },
  });
}

async function handleCallback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');

  const session = await readSessionCookie(env.COOKIE_SIGNING_KEY, request.headers.get('Cookie'));
  if (!session || !state || !code || !stateMatchesCookie(session.nonce, state)) {
    return htmlErrorResponse(
      400,
      'セッションが切れました',
      '最初からやり直してください。',
      { 'Set-Cookie': expireSessionCookie() },
    );
  }

  const expiredCookie = expireSessionCookie();

  const tokenResult = await exchangeCodeForToken({
    baseUrl: env.MASTODON_BASE_URL,
    clientId: env.MASTODON_CLIENT_ID,
    clientSecret: env.MASTODON_CLIENT_SECRET,
    redirectUri: env.REDIRECT_URI,
    code,
    codeVerifier: session.codeVerifier,
  });
  if (!tokenResult.ok) {
    return htmlErrorResponse(502, 'セッションが切れました', '最初からやり直してください。', {
      'Set-Cookie': expiredCookie,
    });
  }

  const account = await fetchAccount({ baseUrl: env.MASTODON_BASE_URL, accessToken: tokenResult.accessToken });
  if (!account) {
    return htmlErrorResponse(502, 'セッションが切れました', '最初からやり直してください。', {
      'Set-Cookie': expiredCookie,
    });
  }

  const eligibility = isEligible(account);
  if (!eligibility.eligible) {
    return htmlErrorResponse(403, '招待の対象外です', eligibility.reason, { 'Set-Cookie': expiredCookie });
  }

  const inviteResult = await createInvite({
    botToken: env.DISCORD_BOT_TOKEN,
    channelId: env.DISCORD_CHANNEL_ID,
    maxAgeSeconds: INVITE_MAX_AGE_SECONDS,
    maxUses: INVITE_MAX_USES,
  });
  if (!inviteResult.ok) {
    await postToWebhook(env.DISCORD_LOG_WEBHOOK_URL, `⚠️ 招待発行に失敗: ${inviteResult.reason} (@${account.acct})`);
    return htmlErrorResponse(502, '招待の発行に失敗しました', '時間をおいて再度お試しください。', {
      'Set-Cookie': expiredCookie,
    });
  }

  await postToWebhook(
    env.DISCORD_LOG_WEBHOOK_URL,
    `@${account.acct} が招待コード \`${inviteResult.code}\` を発行しました`,
  );

  return new Response(null, {
    status: 302,
    headers: {
      Location: `https://discord.gg/${inviteResult.code}`,
      'Set-Cookie': expiredCookie,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname === '/start' && request.method === 'GET') {
        return await handleStart(env);
      }
      if (url.pathname === '/callback' && request.method === 'GET') {
        return await handleCallback(request, env);
      }
      return new Response('Not Found', { status: 404 });
    } catch {
      // 内部エラーの詳細はレスポンスに含めない (情報漏洩防止)。原因調査は Cloudflare のログを参照する。
      return htmlErrorResponse(500, '予期しないエラーが発生しました', '時間をおいて再度お試しください。');
    }
  },
};
