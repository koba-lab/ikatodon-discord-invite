import { describe, expect, it } from 'vitest';
import { constantTimeEqual, hmacSignBase64Url, hmacVerify, randomBase64Url, sha256Base64Url } from '../src/crypto';

describe('randomBase64Url', () => {
  it('生成のたびに異なる値を返す', () => {
    const a = randomBase64Url(32);
    const b = randomBase64Url(32);
    expect(a).not.toBe(b);
  });

  it('base64url の文字集合のみを含む', () => {
    const value = randomBase64Url(64);
    expect(value).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe('sha256Base64Url', () => {
  it('同じ入力に対して同じダイジェストを返す', async () => {
    const a = await sha256Base64Url('code-verifier-example');
    const b = await sha256Base64Url('code-verifier-example');
    expect(a).toBe(b);
  });

  it('入力が異なればダイジェストも異なる', async () => {
    const a = await sha256Base64Url('foo');
    const b = await sha256Base64Url('bar');
    expect(a).not.toBe(b);
  });
});

describe('hmacSignBase64Url / hmacVerify', () => {
  it('正しい鍵と署名なら検証を通す', async () => {
    const signature = await hmacSignBase64Url('secret-key', 'message');
    await expect(hmacVerify('secret-key', 'message', signature)).resolves.toBe(true);
  });

  it('鍵が違えば検証に失敗する', async () => {
    const signature = await hmacSignBase64Url('secret-key', 'message');
    await expect(hmacVerify('other-key', 'message', signature)).resolves.toBe(false);
  });

  it('メッセージが改竄されていれば検証に失敗する', async () => {
    const signature = await hmacSignBase64Url('secret-key', 'message');
    await expect(hmacVerify('secret-key', 'tampered', signature)).resolves.toBe(false);
  });

  it('不正な base64url 署名は例外を投げず false を返す', async () => {
    await expect(hmacVerify('secret-key', 'message', '!!!not-base64!!!')).resolves.toBe(false);
  });
});

describe('constantTimeEqual', () => {
  it('同じ文字列なら true', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
  });

  it('異なる文字列なら false', () => {
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
  });

  it('長さが異なれば false', () => {
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });
});
