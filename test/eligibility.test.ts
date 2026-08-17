import { describe, expect, it } from 'vitest';
import { isEligible } from '../src/eligibility';
import type { Account } from '../src/oauth';

const baseAccount: Account = {
  id: '1',
  username: 'alice',
  acct: 'alice',
  created_at: '2020-01-01T00:00:00.000Z',
  statuses_count: 0,
  followers_count: 0,
};

describe('isEligible', () => {
  it('現時点では常に許可する', () => {
    expect(isEligible(baseAccount)).toEqual({ eligible: true });
  });
});
