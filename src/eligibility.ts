import type { Account } from './oauth';

export interface EligibilityResult {
  eligible: boolean;
  reason?: string;
}

// 現在は全ての認証済みユーザーを許可する。
// 荒らし等が発生した場合はここに条件を追加して締める。
// verify_credentials のレスポンスに含まれるため追加の API 呼び出しは不要:
//   - account.statuses_count（投稿数の下限）
//   - account.created_at（アカウント作成からの経過日数）
//   - account.followers_count（フォロワー数の下限）
export function isEligible(_account: Account): EligibilityResult {
  return { eligible: true };
}
