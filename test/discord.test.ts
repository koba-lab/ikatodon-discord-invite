import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInvite, postToWebhook } from '../src/discord';

describe('createInvite', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('成功時に招待コードを返す', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 'abc123' }), { status: 200 })));

    const result = await createInvite({
      botToken: 'bot-token',
      channelId: 'channel-id',
      maxAgeSeconds: 1800,
      maxUses: 1,
    });

    expect(result).toEqual({ ok: true, code: 'abc123' });
  });

  it('max_uses=1 / max_age / unique=true をリクエストボディに含める', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ code: 'abc123' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await createInvite({ botToken: 'bot-token', channelId: 'channel-id', maxAgeSeconds: 1800, maxUses: 1 });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({ max_age: 1800, max_uses: 1, unique: true, temporary: false });
    expect((init.headers as Record<string, string>).Authorization).toBe('Bot bot-token');
  });

  it('HTTP エラーなら ok:false を返す', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 403 })));

    const result = await createInvite({ botToken: 'bad', channelId: 'channel-id', maxAgeSeconds: 1800, maxUses: 1 });
    expect(result.ok).toBe(false);
  });
});

describe('postToWebhook', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetch が例外を投げても呼び出し元に伝播させない', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network error');
      }),
    );

    await expect(postToWebhook('https://discord.com/api/webhooks/x/y', 'message')).resolves.toBeUndefined();
  });
});
