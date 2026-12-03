import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGenerate, mockUpdateUser, NEW_USER, SESSION } = vi.hoisted(() => {
  const newUser = { id: 'u1', email: 'a@b.com', user_metadata: {} };
  return {
    mockGenerate: vi.fn(),
    mockUpdateUser: vi.fn(),
    NEW_USER: newUser,
    SESSION: { access_token: 't', user: newUser },
  };
});

vi.mock('../../services/keyPair.service', () => ({
  KeyPairService: {
    generateAndEncrypt: (id: string) => mockGenerate(id),
    decryptAndRestore: vi.fn(),
    parseEnvelope: vi.fn().mockReturnValue({ version: 2 }),
  },
}));

vi.mock('../../services/principalRegistration', () => ({
  registerVerifiedPrincipal: vi.fn().mockResolvedValue(true),
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: NEW_USER, session: SESSION },
        error: null,
      }),
      getSession: vi.fn().mockResolvedValue({ data: { session: SESSION }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user: NEW_USER }, error: null }),
      updateUser: (args: unknown) => mockUpdateUser(args),
    },
    from: () => ({
      upsert: vi.fn().mockResolvedValue({ error: null }),
      select: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ data: [], error: null }) })),
    }),
    rpc: vi.fn().mockResolvedValue({ error: null }),
    functions: { invoke: vi.fn() },
  },
  removeStoredSession: vi.fn(),
}));

vi.mock('../../services/icp.service', () => ({
  icpService: {
    setIdentity: vi.fn(),
    ensureUserProfileOnChain: vi.fn().mockResolvedValue(undefined),
    getMyProfile: vi.fn().mockResolvedValue(null),
    ensureActors: vi.fn(),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { useAuthStore } from '../authStore';

const created = { getPrincipal: () => ({ toText: () => 'p-new' }) };

function savedUser(): { data: { user: unknown }; error: null } {
  return {
    data: { user: { ...NEW_USER, user_metadata: { encrypted_icp_key: 'v2.1.NEW', icp_principal: 'p-new' } } },
    error: null,
  };
}

describe('authStore first sign-in without a retry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    useAuthStore.setState({
      isAuthenticated: false, authMethod: null, principal: null, principalId: null,
      supabaseUser: null, isLoading: false, error: null,
    });
  });

  it('should sign in with the persisted key when the key save resolves late', async () => {
    let releaseSave: () => void = () => undefined;
    mockUpdateUser.mockImplementationOnce(
      () => new Promise((resolve) => {
        releaseSave = () => resolve(savedUser());
      }),
    );

    const login = useAuthStore.getState().loginWithEmail('a@b.com', 'pw');
    await vi.waitFor(() => expect(mockUpdateUser).toHaveBeenCalledTimes(1));
    releaseSave();
    const ok = await login;

    expect(ok).toBe(true);
    expect(useAuthStore.getState().principalId).toBe('p-new');
    expect(mockGenerate).toHaveBeenCalledTimes(1);
  });

  it('should fail the email sign-in after one key attempt when the key cannot be saved', async () => {
    mockUpdateUser.mockResolvedValue({ data: { user: null }, error: { message: 'network down' } });

    const ok = await useAuthStore.getState().loginWithEmail('a@b.com', 'pw');

    expect(ok).toBe(false);
    expect(mockGenerate).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().error).toBeTruthy();
  });

  it('should fail the OAuth sign-in after one key attempt when the key cannot be saved', async () => {
    mockUpdateUser.mockResolvedValue({ data: { user: null }, error: { message: 'network down' } });

    const ok = await useAuthStore.getState().completeOAuthLogin();

    expect(ok).toBe(false);
    expect(mockGenerate).toHaveBeenCalledTimes(1);
  });
});
