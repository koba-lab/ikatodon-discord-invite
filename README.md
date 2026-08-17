# ikatodon-discord-invite

イカトドンアカウント保有者のみ通過できる Discord 招待入口。Cloudflare Workers 上動作。

設計判断の背景・検討経緯は [issue #1](https://github.com/koba-lab/ikatodon-discord-invite/issues/1) 参照。

## 概要

- ルートは `/start` `/callback` の 2 本のみ
- 永続ストレージなし。セッション状態は HMAC 署名付き HttpOnly Cookie のみ
- 発行記録は DB でなく Discord 管理チャンネルへの Webhook 投稿で代替
- 招待は `max_uses=1` / `max_age=1800` (30分) の使い捨て

```
GET /start
  → nonce・PKCE code_verifier 生成
  → 署名付き Cookie セット
  → Mastodon /oauth/authorize へ 302

GET /callback
  → Cookie の nonce とクエリの state を定数時間比較
  → コード交換 → verify_credentials → 資格判定 → Discord 招待作成
  → 管理チャンネルへ Webhook 投稿
  → https://discord.gg/{code} へ 302
```

## ファイル構成

| ファイル | 役割 |
| --- | --- |
| `src/index.ts` | ルーティング本体。`Env` 型定義もここ |
| `src/oauth.ts` | 認可 URL 組み立て・トークン交換・`verify_credentials` |
| `src/cookie.ts` | HMAC 署名付き Cookie 生成・検証 |
| `src/crypto.ts` | ランダム値生成・SHA-256・HMAC・定数時間比較 |
| `src/discord.ts` | 招待作成・Webhook 投稿 |
| `src/eligibility.ts` | 資格判定。**拡張ポイント** |
| `src/pages.ts` | エラーページ HTML |

## セットアップ

事前に用意するシークレット・チェックリストは [issue #1 の「事前準備チェックリスト」](https://github.com/koba-lab/ikatodon-discord-invite/issues/1) 参照。

```bash
npm install
```

ローカル動作確認用に `.dev.vars` 作成 (git 管理外):

```
MASTODON_BASE_URL=https://<イカトドンのドメイン>
MASTODON_CLIENT_ID=...
MASTODON_CLIENT_SECRET=...
REDIRECT_URI=https://<招待用サブドメイン>/callback
DISCORD_BOT_TOKEN=...
DISCORD_CHANNEL_ID=...
DISCORD_LOG_WEBHOOK_URL=...
COOKIE_SIGNING_KEY=...
```

## 開発

```bash
npm run dev        # wrangler dev
npm run typecheck
npm run lint
npm test
```

## デプロイ

`main` push で GitHub Actions (`.github/workflows/ci.yml`) が test → deploy 実行。

Worker 本体のシークレットは Actions 経由でなく手動登録:

```bash
wrangler secret put MASTODON_BASE_URL
wrangler secret put MASTODON_CLIENT_ID
wrangler secret put MASTODON_CLIENT_SECRET
wrangler secret put REDIRECT_URI
wrangler secret put DISCORD_BOT_TOKEN
wrangler secret put DISCORD_CHANNEL_ID
wrangler secret put DISCORD_LOG_WEBHOOK_URL
wrangler secret put COOKIE_SIGNING_KEY
```

リポジトリ側 (Actions Secrets) に必要なのは `CLOUDFLARE_API_TOKEN` のみ。

カスタムドメイン割り当ては初回デプロイ後、Cloudflare ダッシュボードから設定 (Workers > 該当 Worker > Settings > Domains & Routes)。

## 資格判定の拡張

現状 `isEligible()` は全認証済みユーザー許可。荒らし等発生時、`src/eligibility.ts` に条件追加して段階的に締める方針。

`verify_credentials` レスポンスに含まれる値のみで判定可能 (追加 API 呼び出し不要):

- `account.statuses_count` — 投稿数の下限
- `account.created_at` — アカウント作成からの経過日数
- `account.followers_count` — フォロワー数の下限

## 運用: 既存導線からの切り替え

新方式の動作確認完了後に実施する (先に切ると新方式未検証のまま入口が閉じる)。

1. Discord の既存の恒久招待リンクをすべて削除
2. `@everyone` から「招待リンクを作成」権限を剥奪
3. イカトドン側で招待 URL 掲載箇所 (サーバー説明・固定投稿・外部紹介ページ等) をすべて新 URL に差し替え
4. 差し替え後、旧 URL が残っていないか検索して確認

## 既知の残るリスク

- イカトドンはオープン登録のため、部外者もアカウント作れば通過できる (許容済み)
- アクセストークンは revoke しないため `profile` 権限のトークンが無期限に残る (2回目以降の認可画面スキップと表裏一体)
- 招待の意図的な譲渡は防げない (スコープ外)
- 参加済みユーザーが招待にアクセスしても `max_uses` は消費されない

詳細は issue #1 の「残るリスク」参照。
