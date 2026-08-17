const DISCORD_API_BASE = 'https://discord.com/api/v10';

export interface CreateInviteParams {
  botToken: string;
  channelId: string;
  maxAgeSeconds: number;
  maxUses: number;
}

export type CreateInviteResult = { ok: true; code: string } | { ok: false; reason: string };

export async function createInvite(params: CreateInviteParams): Promise<CreateInviteResult> {
  const response = await fetch(`${DISCORD_API_BASE}/channels/${params.channelId}/invites`, {
    method: 'POST',
    headers: {
      Authorization: `Bot ${params.botToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      max_age: params.maxAgeSeconds,
      max_uses: params.maxUses,
      unique: true,
      temporary: false,
    }),
  });

  if (!response.ok) {
    return { ok: false, reason: `discord invite creation failed: ${response.status}` };
  }

  const body = (await response.json()) as { code?: string };
  if (!body.code) {
    return { ok: false, reason: 'discord invite response missing code' };
  }

  return { ok: true, code: body.code };
}

// Webhook 投稿はログ用途であり、失敗しても招待発行自体は成立済みのため例外を投げない。
export async function postToWebhook(webhookUrl: string, content: string): Promise<void> {
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
  } catch {
    // ネットワーク断等でも本処理は継続する。
  }
}
