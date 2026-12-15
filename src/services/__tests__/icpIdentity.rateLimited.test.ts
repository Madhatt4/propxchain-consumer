// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd
import { describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';

vi.mock('../../lib/supabase', () => ({ supabase: { auth: {} } }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

const mockDecrypt = vi.fn();
vi.mock('../keyPair.service', () => ({
  KeyPairService: { decryptAndRestore: (...a: unknown[]) => mockDecrypt(...a) },
}));

import { establishIdentity } from '../icpIdentity';
import { MaterialRateLimitedError } from '../keyMaterial.service';

const USER = { id: 'user-a', user_metadata: { encrypted_icp_key: 'v2.1.blob' } } as unknown as User;

describe('establishIdentity', () => {
  it('should report rate_limited when the key material oracle refuses with 429', async () => {
    mockDecrypt.mockRejectedValue(new MaterialRateLimitedError());

    const outcome = await establishIdentity(USER, vi.fn());

    expect(outcome).toEqual({ identity: null, failureReason: 'rate_limited' });
  });

  it('should still report restore_failed for any other decrypt failure', async () => {
    mockDecrypt.mockRejectedValue(new Error('bad tag'));

    const outcome = await establishIdentity(USER, vi.fn());

    expect(outcome).toEqual({ identity: null, failureReason: 'restore_failed' });
  });
});
