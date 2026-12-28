import type { User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUser: vi.fn(),
  restoreIdentity: vi.fn(),
  registerPrincipal: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('../../services/supabase.auth.service', () => ({
  supabaseAuthService: {
    getSession: () => mocks.getSession(),
    getUser: () => mocks.getUser(),
    restoreIdentity: () => mocks.restoreIdentity(),
  },
}));

vi.mock('../../services/principalRegistration', () => ({
  registerVerifiedPrincipal: (...args: unknown[]) => mocks.registerPrincipal(...args),
}));

vi.mock('../../services/icp.service', () => ({
  icpService: {
    setIdentity: vi.fn(),
    ensureUserProfileOnChain: vi.fn(() => Promise.resolve()),
    getMyProfile: vi.fn(() => Promise.resolve(null)),
    ensureActors: vi.fn(),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: (...args: unknown[]) => mocks.warn(...args), error: vi.fn(), debug: vi.fn() },
}));

import { useAuthStore } from '../authStore';

const USER: User = {
  id: 'u1',
  email: 'a@b.com',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00Z',
};

const IDENTITY = { getPrincipal: () => ({ toText: () => 'p-1' }) };

describe('authStore.initialize re-registers the principal after a session restore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.registerPrincipal.mockResolvedValue(true);
    useAuthStore.setState({ isAuthenticated: false, isInitialized: false, principalId: null, supabaseUser: null, fetchProfile: vi.fn() });
    mocks.getSession.mockResolvedValue({ user: USER });
    mocks.getUser.mockResolvedValue(USER);
    mocks.restoreIdentity.mockResolvedValue(IDENTITY);
  });

  it('should call registerVerifiedPrincipal once with the restored identity and the session user id', async () => {
    mocks.registerPrincipal.mockResolvedValue(true);

    await useAuthStore.getState().initialize();

    expect(mocks.registerPrincipal).toHaveBeenCalledTimes(1);
    expect(mocks.registerPrincipal).toHaveBeenCalledWith(IDENTITY, 'u1');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('should still finish initialize when registration rejects, and log a warning', async () => {
    mocks.registerPrincipal.mockRejectedValue(new Error('network down'));

    await useAuthStore.getState().initialize();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().isInitialized).toBe(true);
    expect(useAuthStore.getState().error).toBeNull();
    expect(mocks.warn).toHaveBeenCalledWith('initialize: principal re-registration failed:', expect.any(Error));
  });

  it('should still finish initialize when registration throws synchronously, and log a warning', async () => {
    mocks.registerPrincipal.mockImplementation(() => {
      throw new Error('identity unusable');
    });

    await useAuthStore.getState().initialize();

    expect(mocks.registerPrincipal).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().isInitialized).toBe(true);
    expect(useAuthStore.getState().error).toBeNull();
    expect(mocks.warn).toHaveBeenCalledWith('initialize: principal re-registration failed:', expect.any(Error));
  });

  it('should not block startup on a registration that never settles', async () => {
    mocks.registerPrincipal.mockReturnValue(new Promise<boolean>(() => undefined));

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('should not register when no identity can be restored', async () => {
    mocks.restoreIdentity.mockResolvedValue(null);

    await useAuthStore.getState().initialize();

    expect(mocks.registerPrincipal).not.toHaveBeenCalled();
  });
});
