import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { User as SupabaseUser } from '@supabase/supabase-js';

const { mockSignIn, mockCompleteOAuth, mockSignOut } = vi.hoisted(() => ({
  mockSignIn: vi.fn(),
  mockCompleteOAuth: vi.fn(),
  mockSignOut: vi.fn(),
}));

vi.mock('../../services/supabase.auth.service', () => ({
  supabaseAuthService: {
    signIn: (email: string, password: string) => mockSignIn(email, password),
    completeOAuthSession: () => mockCompleteOAuth(),
    signOut: () => mockSignOut(),
  },
}));

vi.mock('../../services/icp.service', () => ({
  icpService: {
    setIdentity: vi.fn().mockResolvedValue(undefined),
    ensureActors: vi.fn().mockResolvedValue(undefined),
    getMyProfile: vi.fn().mockResolvedValue(null),
    ensureUserProfileOnChain: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../services/devicePushToken.service', () => ({
  removeDevicePushToken: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../signOutRegistry', () => ({ runSignOutHandlers: vi.fn().mockResolvedValue(undefined) }));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { useAuthStore } from '../authStore';
import { deriveUserName, deriveUserRole, useUserName, useUserRole } from '../userRole';

function userWith(metadata: Record<string, string>): SupabaseUser {
  return { id: `u-${metadata.role ?? 'none'}`, email: 'a@b.com', user_metadata: metadata } as unknown as SupabaseUser;
}

function signInResult(user: SupabaseUser): Record<string, unknown> {
  const identity = { getPrincipal: () => ({ toText: () => `principal-${user.id}` }) };
  return { user, session: {}, identity, error: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockSignOut.mockResolvedValue(undefined);
  useAuthStore.setState({
    isAuthenticated: false, authMethod: null, principal: null, principalId: null,
    supabaseUser: null, userProfile: null, selectedRole: null, isLoading: false, error: null,
  });
});

describe('cross-user role on a shared device', () => {
  it('should give a buyer the buyer role after a seller signs out on the same device', async () => {
    mockSignIn.mockResolvedValueOnce(signInResult(userWith({ role: 'seller', name: 'Sam Seller' })));
    await useAuthStore.getState().loginWithEmail('seller@x.com', 'pw');
    useAuthStore.getState().selectRole('seller');
    await useAuthStore.getState().logout();
    mockSignIn.mockResolvedValueOnce(signInResult(userWith({ role: 'buyer', name: 'Bea Buyer' })));

    await useAuthStore.getState().loginWithEmail('buyer@x.com', 'pw');
    const { result: role } = renderHook(() => useUserRole());
    const { result: name } = renderHook(() => useUserName());

    expect(role.current).toBe('buyer');
    expect(name.current).toBe('Bea Buyer');
  });

  it('should drop the previous user role selection when a different user signs in by OAuth', async () => {
    useAuthStore.setState({ selectedRole: 'seller' });
    mockCompleteOAuth.mockResolvedValueOnce(signInResult(userWith({ role: 'buyer', full_name: 'Bea Buyer' })));

    await useAuthStore.getState().completeOAuthLogin();

    expect(deriveUserRole(useAuthStore.getState())).toBe('buyer');
    expect(deriveUserName(useAuthStore.getState())).toBe('Bea Buyer');
  });

  it('should clear the role and name on sign-out', async () => {
    mockSignIn.mockResolvedValueOnce(signInResult(userWith({ role: 'seller', name: 'Sam Seller' })));
    await useAuthStore.getState().loginWithEmail('seller@x.com', 'pw');
    useAuthStore.getState().selectRole('seller');

    await useAuthStore.getState().logout();

    expect(useAuthStore.getState().selectedRole).toBeNull();
    expect(deriveUserRole(useAuthStore.getState())).toBeNull();
    expect(deriveUserName(useAuthStore.getState())).toBeNull();
  });
});

describe('deriveUserRole', () => {
  it('should return the role saved on the account when nothing was chosen this session', () => {
    const state = { selectedRole: null, supabaseUser: userWith({ role: 'estate_agent' }) };

    expect(deriveUserRole(state)).toBe('estate_agent');
  });

  it('should prefer a role chosen this session over the account role', () => {
    const state = { selectedRole: 'buyer', supabaseUser: userWith({ role: 'seller' }) };

    expect(deriveUserRole(state)).toBe('buyer');
  });

  it('should return null when the account has no role and none was chosen yet', () => {
    expect(deriveUserRole({ selectedRole: null, supabaseUser: userWith({}) })).toBeNull();
  });

  it('should return null when nobody is signed in', () => {
    expect(deriveUserRole({ selectedRole: null, supabaseUser: null })).toBeNull();
  });

  it.each(['buyer', 'seller', 'estate_agent', 'conveyancer', 'developer'])(
    'should pass the %s account role through unchanged',
    (role) => {
      expect(deriveUserRole({ selectedRole: null, supabaseUser: userWith({ role }) })).toBe(role);
    },
  );
});

describe('deriveUserName', () => {
  it('should prefer the metadata name over full_name', () => {
    expect(deriveUserName({ supabaseUser: userWith({ name: 'A', full_name: 'B' }), userProfile: null })).toBe('A');
  });

  it('should use full_name when the metadata has no name', () => {
    expect(deriveUserName({ supabaseUser: userWith({ full_name: 'B' }), userProfile: null })).toBe('B');
  });

  it('should fall back to the loaded profile name for an Internet Identity user', () => {
    expect(deriveUserName({ supabaseUser: null, userProfile: { name: 'Ivy II' } })).toBe('Ivy II');
  });

  it('should return null when no name is known', () => {
    expect(deriveUserName({ supabaseUser: userWith({ name: '  ' }), userProfile: null })).toBeNull();
  });
});
