import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { User as SupabaseUser } from '@supabase/supabase-js';

const { mockSignOut, mockIcpLogout } = vi.hoisted(() => ({
  mockSignOut: vi.fn(),
  mockIcpLogout: vi.fn(),
}));

vi.mock('../../../services/supabase.auth.service', () => ({
  supabaseAuthService: { signOut: (scope?: string) => mockSignOut(scope) },
}));

vi.mock('../../../services/icp.service', () => ({
  icpService: { logout: () => mockIcpLogout(), ensureActors: vi.fn() },
}));

vi.mock('../../../services/message.service', () => ({
  messageService: { reinitialize: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('../../../services/devicePushToken.service', () => ({
  removeDevicePushToken: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/queryClient', () => ({
  queryClient: { clear: vi.fn() },
}));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false }) }));

import MobileNavMenu from '../MobileNavMenu';
import { useAuthStore } from '@/stores/authStore';

const originalLocation = window.location;
const SELLER: SupabaseUser = {
  id: 'seller-1',
  app_metadata: {},
  user_metadata: { role: 'seller', name: 'Sally Seller' },
  aud: 'authenticated',
  created_at: '2026-12-01T00:00:00Z',
};

function renderMenu(onClose: () => void = vi.fn()): void {
  render(
    <ThemeProvider>
      <MemoryRouter>
        <MobileNavMenu isOpen onClose={onClose} />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('MobileNavMenu sign out', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue(undefined);
    mockIcpLogout.mockResolvedValue(undefined);
    localStorage.clear();
    // @ts-expect-error jsdom's location cannot be assigned without replacing it
    delete window.location;
    // @ts-expect-error a plain object stands in so the redirect can be read back
    window.location = { ...originalLocation, href: '' };
    useAuthStore.setState({
      isAuthenticated: true, authMethod: 'supabase', principal: null, principalId: 'p-1',
      supabaseUser: SELLER, selectedRole: 'seller', isLoading: false, error: null,
    });
  });

  afterEach(() => {
    // @ts-expect-error restoring the real location replaced in beforeEach
    window.location = originalLocation;
  });

  it('should end the Supabase session when Logout is tapped', async () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
    expect(mockSignOut).toHaveBeenCalledWith('local');
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('should clear the signed-in user and their chosen role', async () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

    await waitFor(() => expect(window.location.href).toBe('/'));
    expect(useAuthStore.getState().supabaseUser).toBeNull();
    expect(useAuthStore.getState().selectedRole).toBeNull();
    expect(useAuthStore.getState().principalId).toBeNull();
  });

  it('should clear deal drafts from the browser', async () => {
    localStorage.setItem('ta6_tx_1', '{"draft":true}');
    localStorage.setItem('unrelated_pref', 'kept');
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

    await waitFor(() => expect(window.location.href).toBe('/'));
    expect(localStorage.getItem('ta6_tx_1')).toBeNull();
    expect(localStorage.getItem('unrelated_pref')).toBe('kept');
  });

  it('should go to the home page only after the session has ended', async () => {
    let finishSignOut: () => void = () => undefined;
    mockSignOut.mockImplementation(
      () => new Promise<void>((resolve) => { finishSignOut = resolve; }),
    );
    const onClose = vi.fn();
    renderMenu(onClose);

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
    expect(window.location.href).toBe('');
    expect(onClose).toHaveBeenCalledTimes(1);

    finishSignOut();
    await waitFor(() => expect(window.location.href).toBe('/'));
  });
});
