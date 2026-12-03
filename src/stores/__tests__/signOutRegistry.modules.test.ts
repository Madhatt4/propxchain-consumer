// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it, vi } from 'vitest';

vi.mock('../../services/messageNotice.service', () => ({ notifyNewMessage: vi.fn() }));
vi.mock('../../services/icp.service', () => ({
  icpService: { ensureActors: vi.fn(), getAuthenticatedAgent: vi.fn() },
}));
vi.mock('../authStore', () => ({ getStorePrincipalId: () => 'me' }));
vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

import { messageService } from '../../services/message.service';
import { queryClient } from '@/lib/queryClient';
import { runSignOutHandlers } from '../signOutRegistry';

describe('per-user singletons register their own sign-out reset', () => {
  it('should reset messaging and clear the query cache when sign-out runs', async () => {
    const reinitialize = vi.spyOn(messageService, 'reinitialize').mockResolvedValue(undefined);
    const clear = vi.spyOn(queryClient, 'clear');

    await runSignOutHandlers();

    expect(reinitialize).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(1);
  });
});
