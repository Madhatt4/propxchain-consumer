// Sign-out must drop every in-memory trace of the previous user. The sidebar
// and top bar navigate to /login without a page reload, so anything a
// singleton still holds (the decrypted ICP key, the messaging agent, cached
// queries) would otherwise sign the next visitor's calls as the last user.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockIcpLogout, mockSignOut } = vi.hoisted(() => ({
  mockIcpLogout: vi.fn(),
  mockSignOut: vi.fn(),
}));

vi.mock('../../services/icp.service', () => ({
  icpService: { logout: () => mockIcpLogout(), ensureActors: vi.fn(), getAuthenticatedAgent: vi.fn() },
}));

vi.mock('../../services/messageNotice.service', () => ({ notifyNewMessage: vi.fn() }));

vi.mock('../../services/supabase.auth.service', () => ({
  supabaseAuthService: { signOut: (scope?: string) => mockSignOut(scope) },
}));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { messageService } from '../../services/message.service';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '../authStore';

const mockReinitialize = vi.spyOn(messageService, 'reinitialize');
const mockQueryClear = vi.spyOn(queryClient, 'clear');

describe('authStore.logout resets per-user singletons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIcpLogout.mockResolvedValue(undefined);
    mockReinitialize.mockResolvedValue(undefined);
    mockQueryClear.mockImplementation(() => undefined);
    mockSignOut.mockResolvedValue(undefined);
    useAuthStore.setState({
      isAuthenticated: true, authMethod: 'supabase', principal: null, principalId: 'p-1',
      supabaseUser: null, isLoading: false, error: null,
    });
  });

  it('should log the ICP service out so the previous key stops signing calls', async () => {
    await useAuthStore.getState().logout();

    expect(mockIcpLogout).toHaveBeenCalledTimes(1);
  });

  it('should reset the messaging service and clear cached queries', async () => {
    await useAuthStore.getState().logout();

    expect(mockReinitialize).toHaveBeenCalledTimes(1);
    expect(mockQueryClear).toHaveBeenCalledTimes(1);
  });

  it('should finish the ICP logout before resetting messaging and the query cache', async () => {
    const events: string[] = [];
    mockIcpLogout.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      events.push('icp logout done');
    });
    mockReinitialize.mockImplementation(async () => {
      events.push('messaging reset');
    });
    mockQueryClear.mockImplementation(() => {
      events.push('query cache clear');
    });

    await useAuthStore.getState().logout();

    expect(events[0]).toBe('icp logout done');
    expect(events.slice(1).sort()).toEqual(['messaging reset', 'query cache clear']);
  });

  it('should still clear cached queries when the messaging reset fails', async () => {
    mockReinitialize.mockRejectedValue(new Error('agent unavailable'));

    await useAuthStore.getState().logout();

    expect(mockQueryClear).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('should still clear local auth state when resetting a service fails', async () => {
    mockIcpLogout.mockRejectedValue(new Error('canister unreachable'));

    await useAuthStore.getState().logout();

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().principalId).toBeNull();
  });

  it('should sign out only this device by default', async () => {
    await useAuthStore.getState().logout();

    expect(mockSignOut).toHaveBeenCalledWith('local');
  });

  it('should sign out every device when asked for all devices', async () => {
    mockSignOut.mockResolvedValue(true);

    const isConfirmed = await useAuthStore.getState().logout({ allDevices: true });

    expect(mockSignOut).toHaveBeenCalledWith('global');
    expect(isConfirmed).toBe(true);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('should still clear this device and report failure when the all-devices sign-out fails', async () => {
    localStorage.setItem('ta6_tx_1', '{"draft":true}');
    mockSignOut.mockResolvedValue(false);

    const isConfirmed = await useAuthStore.getState().logout({ allDevices: true });

    expect(isConfirmed).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().principalId).toBeNull();
    expect(localStorage.getItem('ta6_tx_1')).toBeNull();
    expect(mockIcpLogout).toHaveBeenCalledTimes(1);
  });

  it('should still sign this browser out and wipe deal drafts when the sign-out call throws', async () => {
    localStorage.setItem('ta6_tx_1', '{"draft":true}');
    mockSignOut.mockRejectedValue(new Error('storage unavailable'));

    await useAuthStore.getState().logout();

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().principalId).toBeNull();
    expect(localStorage.getItem('ta6_tx_1')).toBeNull();
    expect(mockIcpLogout).toHaveBeenCalledTimes(1);
  });
});
