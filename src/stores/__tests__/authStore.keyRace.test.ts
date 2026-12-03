import type { Session, User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  generate: vi.fn(),
  parseEnvelope: vi.fn(),
  updateUser: vi.fn(),
  getUser: vi.fn(),
  getSession: vi.fn(),
  signIn: vi.fn(),
  registerPrincipal: vi.fn(),
  upsert: vi.fn(),
  eq: vi.fn(),
  ensureProfile: vi.fn(),
  getMyProfile: vi.fn(),
}));

vi.mock('../../services/keyPair.service', () => ({
  KeyPairService: {
    generateAndEncrypt: (id: string) => mocks.generate(id),
    decryptAndRestore: vi.fn(),
    parseEnvelope: (blob: string) => mocks.parseEnvelope(blob),
  },
}));

vi.mock('../../services/principalRegistration', () => ({
  registerVerifiedPrincipal: (...args: unknown[]) => mocks.registerPrincipal(...args),
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (args: unknown) => mocks.signIn(args),
      getSession: () => mocks.getSession(),
      getUser: () => mocks.getUser(),
      updateUser: (args: unknown) => mocks.updateUser(args),
    },
    from: () => ({
      upsert: (...args: unknown[]) => mocks.upsert(...args),
      select: () => ({ eq: (...args: unknown[]) => mocks.eq(...args) }),
    }),
    rpc: vi.fn(),
    functions: { invoke: vi.fn() },
  },
  removeStoredSession: vi.fn(),
}));

vi.mock('../../services/icp.service', () => ({
  icpService: {
    setIdentity: vi.fn(),
    ensureUserProfileOnChain: (...args: unknown[]) => mocks.ensureProfile(...args),
    getMyProfile: () => mocks.getMyProfile(),
    ensureActors: vi.fn(),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { useAuthStore } from '../authStore';

interface SaveResponse {
  data: { user: User | null };
  error: { message: string } | null;
}

function makeUser(metadata: Record<string, unknown>): User {
  return {
    id: 'u1',
    email: 'a@b.com',
    app_metadata: {},
    user_metadata: metadata,
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
  };
}

function makeSession(user: User): Session {
  return { access_token: 't', refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user };
}

const NEW_USER = makeUser({});
const SESSION = makeSession(NEW_USER);
const created = { getPrincipal: () => ({ toText: () => 'p-new' }) };
const SAVE_FAILED: SaveResponse = { data: { user: null }, error: { message: 'network down' } };

function savedUser(): SaveResponse {
  return { data: { user: makeUser({ encrypted_icp_key: 'v2.1.NEW', icp_principal: 'p-new' }) }, error: null };
}

describe('authStore first sign-in without a store retry', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.generate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    mocks.parseEnvelope.mockReturnValue({ version: 2 });
    mocks.signIn.mockResolvedValue({ data: { user: NEW_USER, session: SESSION }, error: null });
    mocks.getSession.mockResolvedValue({ data: { session: SESSION }, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: NEW_USER }, error: null });
    mocks.registerPrincipal.mockResolvedValue(true);
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.eq.mockResolvedValue({ data: [], error: null });
    mocks.ensureProfile.mockResolvedValue(undefined);
    mocks.getMyProfile.mockResolvedValue(null);
    useAuthStore.setState({
      isAuthenticated: false, authMethod: null, principal: null, principalId: null,
      supabaseUser: null, isLoading: false, error: null,
    });
  });

  it('should sign in with the persisted key when the key save resolves late', async () => {
    let releaseSave: () => void = () => undefined;
    mocks.updateUser.mockImplementationOnce(
      () => new Promise<SaveResponse>((resolve) => {
        releaseSave = () => resolve(savedUser());
      }),
    );

    const login = useAuthStore.getState().loginWithEmail('a@b.com', 'pw');
    await vi.waitFor(() => expect(mocks.updateUser).toHaveBeenCalledTimes(1));
    releaseSave();
    const ok = await login;

    expect(ok).toBe(true);
    expect(useAuthStore.getState().principalId).toBe('p-new');
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it('should sign in when the first key save fails transiently and the bounded retry succeeds', async () => {
    mocks.updateUser.mockResolvedValueOnce(SAVE_FAILED);
    mocks.updateUser.mockResolvedValueOnce(savedUser());

    const ok = await useAuthStore.getState().loginWithEmail('a@b.com', 'pw');

    expect(ok).toBe(true);
    expect(useAuthStore.getState().principalId).toBe('p-new');
  });

  it('should fail the email sign-in after the bounded retry when the key cannot be saved', async () => {
    mocks.updateUser.mockResolvedValue(SAVE_FAILED);

    const ok = await useAuthStore.getState().loginWithEmail('a@b.com', 'pw');

    expect(ok).toBe(false);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    expect(useAuthStore.getState().error).toBeTruthy();
  });

  it('should fail the OAuth sign-in after the bounded retry when the key cannot be saved', async () => {
    mocks.updateUser.mockResolvedValue(SAVE_FAILED);

    const ok = await useAuthStore.getState().completeOAuthLogin();

    expect(ok).toBe(false);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
  });
});
