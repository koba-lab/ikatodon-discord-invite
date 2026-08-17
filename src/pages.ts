function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderErrorPage(message: string, detail?: string): string {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>招待エラー</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif; max-width: 480px; margin: 4rem auto; padding: 0 1.5rem; color: #1a1a1a; line-height: 1.7; }
  h1 { font-size: 1.25rem; }
  p.detail { color: #666; font-size: 0.9rem; }
  a.retry { display: inline-block; margin-top: 1.5rem; padding: 0.6rem 1.2rem; background: #2b90d9; color: #fff; text-decoration: none; border-radius: 6px; }
</style>
</head>
<body>
  <h1>${escapeHtml(message)}</h1>
  ${detail ? `<p class="detail">${escapeHtml(detail)}</p>` : ''}
  <a class="retry" href="/start">最初からやり直す</a>
</body>
</html>`;
}
