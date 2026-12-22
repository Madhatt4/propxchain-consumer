// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../services/icp.service', () => ({
  icpService: new Proxy({} as Record<string, unknown>, {
    get: (target, name: string) => (target[name] ??= vi.fn().mockResolvedValue(name === 'getAllCanisterCycles' ? {} : [])),
  }),
}));
vi.mock('../../services/supabase.auth.service', () => ({ supabaseAuthService: { getEmailRegistrations: vi.fn().mockResolvedValue([]) } }));
vi.mock('../../services/message.service', () => ({
  messageService: { getStats: vi.fn().mockResolvedValue(null), getMyThreads: vi.fn().mockResolvedValue([]), getUnreadCount: vi.fn().mockResolvedValue(0) },
}));

import { icpService } from '../../services/icp.service';
import { AdminReadRefused } from '../../services/adminRead';
import { useAdminDashboard } from '../useAdminDashboard';

function wrapper({ children }: { children: ReactNode }): JSX.Element {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

describe('useAdminDashboard loading', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should read every source for the overview except the slow per-canister status', async () => {
    renderHook(() => useAdminDashboard(), { wrapper });
    await waitFor(() => expect(icpService.getAllProperties).toHaveBeenCalled());
    expect(icpService.getAllTransactions).toHaveBeenCalled();
    expect(icpService.getEmailNotifications).toHaveBeenCalled();
    expect(icpService.getCanisterFullStatus).not.toHaveBeenCalled();
  });

  it('should read only its own source when opened straight at one tab', async () => {
    renderHook(() => useAdminDashboard({ initialTab: 'properties' }), { wrapper });
    await waitFor(() => expect(icpService.getAllProperties).toHaveBeenCalled());
    expect(icpService.getAllTransactions).not.toHaveBeenCalled();
  });

  it('should say so when the chain refuses the list instead of showing none', async () => {
    vi.mocked(icpService.getAllTransactions).mockRejectedValueOnce(new AdminReadRefused('admin_only'));
    const { result } = renderHook(() => useAdminDashboard({ initialTab: 'transactions' }), { wrapper });
    await waitFor(() => expect(result.current.errors.transactions).toMatch(/did not accept this account as an admin/));
  });
});
