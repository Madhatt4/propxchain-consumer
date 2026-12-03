import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGenerate, mockRestore, mockParseEnvelope, mockUpdateUser, mockGetUser, mockGetSession, mockSignIn } =
  vi.hoisted(() => ({
    mockGenerate: vi.fn(),
    mockRestore: vi.fn(),
    mockParseEnvelope: vi.fn(),
    mockUpdateUser: vi.fn(),
    mockGetUser: vi.fn(),
    mockGetSession: vi.fn(),
    mockSignIn: vi.fn(),
  }));

vi.mock('../keyPair.service', () => ({
  KeyPairService: {
    generateAndEncrypt: (id: string) => mockGenerate(id),
    decryptAndRestore: (k: string, id: string) => mockRestore(k, id),
    parseEnvelope: (blob: string) => mockParseEnvelope(blob),
    reEncryptToV2: vi.fn(),
  },
}));

vi.mock('../principalRegistration', () => ({
  registerVerifiedPrincipal: vi.fn().mockResolvedValue(true),
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      updateUser: (args: unknown) => mockUpdateUser(args),
      getUser: () => mockGetUser(),
      getSession: () => mockGetSession(),
      signInWithPassword: (args: unknown) => mockSignIn(args),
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

import { supabaseAuthService } from '../supabase.auth.service';

interface FakeIdentity {
  getPrincipal: () => { toText: () => string };
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function fakeIdentity(principal: string): FakeIdentity {
  return { getPrincipal: () => ({ toText: () => principal }) };
}

function userWith(metadata: Record<string, unknown>): { id: string; email: string; user_metadata: Record<string, unknown> } {
  return { id: 'u1', email: 'a@b.com', user_metadata: metadata };
}

function savedUserResponse(args: unknown): { data: { user: ReturnType<typeof userWith> }; error: null } {
  const { data } = args as { data: Record<string, unknown> };
  return { data: { user: userWith(data) }, error: null };
}

function keyWrites(): unknown[] {
  return mockUpdateUser.mock.calls.filter(([args]) => {
    const { data } = args as { data: Record<string, unknown> };
    return 'encrypted_icp_key' in data;
  });
}

const NEW_USER = userWith({});
const EXISTING_USER = userWith({ encrypted_icp_key: 'v2.1.EXISTING', icp_principal: 'p-existing' });

beforeEach(() => {
  vi.clearAllMocks();
  mockParseEnvelope.mockReturnValue({ version: 2 });
  mockUpdateUser.mockImplementation(async (args: unknown) => savedUserResponse(args));
});

describe('first sign-in key creation without a retry', () => {
  it('should create exactly one key when email sign-in and OAuth completion race for a new user', async () => {
    const created = fakeIdentity('p-new');
    const save = deferred<ReturnType<typeof savedUserResponse>>();
    mockGenerate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    mockUpdateUser.mockImplementationOnce(() => save.promise);
    mockGetUser.mockResolvedValue({ data: { user: NEW_USER }, error: null });
    mockSignIn.mockResolvedValue({ data: { user: NEW_USER, session: { user: NEW_USER } }, error: null });
    mockGetSession.mockResolvedValue({ data: { session: { user: NEW_USER } }, error: null });

    const emailSignIn = supabaseAuthService.signIn('a@b.com', 'pw');
    const oauthSignIn = supabaseAuthService.completeOAuthSession();
    await vi.waitFor(() => expect(mockUpdateUser).toHaveBeenCalledTimes(1));
    save.resolve(savedUserResponse({ data: { encrypted_icp_key: 'v2.1.NEW', icp_principal: 'p-new' } }));
    const [emailResult, oauthResult] = await Promise.all([emailSignIn, oauthSignIn]);

    expect(mockGenerate).toHaveBeenCalledTimes(1);
    expect(keyWrites()).toHaveLength(1);
    expect(emailResult.identity).toBe(created);
    expect(oauthResult.identity).toBe(created);
  });

  it('should hand out the identity only after a slow key save has resolved', async () => {
    const created = fakeIdentity('p-new');
    const save = deferred<ReturnType<typeof savedUserResponse>>();
    mockGenerate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    mockUpdateUser.mockImplementationOnce(() => save.promise);
    mockGetUser.mockResolvedValue({ data: { user: NEW_USER }, error: null });
    let settled = false;

    const pending = supabaseAuthService
      ._completePostAuthSetup(NEW_USER as never, {} as never)
      .finally(() => {
        settled = true;
      });
    await vi.waitFor(() => expect(mockUpdateUser).toHaveBeenCalledTimes(1));
    const settledBeforeSave = settled;
    save.resolve(savedUserResponse({ data: { encrypted_icp_key: 'v2.1.NEW', icp_principal: 'p-new' } }));
    const result = await pending;

    expect(settledBeforeSave).toBe(false);
    expect(result.identity).toBe(created);
  });

  it('should return the persisted identity when the saved blob is not the one this call generated', async () => {
    const generated = fakeIdentity('p-generated');
    const persisted = fakeIdentity('p-persisted');
    mockGenerate.mockResolvedValue({ identity: generated, encryptedKey: 'v2.1.MINE' });
    mockUpdateUser.mockResolvedValueOnce(savedUserResponse({ data: { encrypted_icp_key: 'v2.1.THEIRS' } }));
    mockGetUser.mockResolvedValue({ data: { user: NEW_USER }, error: null });
    mockRestore.mockResolvedValue(persisted);

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER as never, {} as never);

    expect(mockRestore).toHaveBeenCalledWith('v2.1.THEIRS', 'u1');
    expect(result.identity).toBe(persisted);
  });

  it('should report no_key and hand out nothing when the save cannot be confirmed', async () => {
    mockGenerate.mockResolvedValue({ identity: fakeIdentity('p-new'), encryptedKey: 'v2.1.NEW' });
    mockUpdateUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    mockGetUser.mockResolvedValue({ data: { user: NEW_USER }, error: null });

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER as never, {} as never);

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('no_key');
  });

  it('should let a page-load restore wait for the in-flight key creation and get the same identity', async () => {
    const created = fakeIdentity('p-new');
    const save = deferred<ReturnType<typeof savedUserResponse>>();
    mockGenerate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    mockUpdateUser.mockImplementationOnce(() => save.promise);
    mockGetUser.mockResolvedValue({ data: { user: NEW_USER }, error: null });

    const signIn = supabaseAuthService._completePostAuthSetup(NEW_USER as never, {} as never);
    await vi.waitFor(() => expect(mockUpdateUser).toHaveBeenCalledTimes(1));
    const restore = supabaseAuthService.restoreIdentity();
    save.resolve(savedUserResponse({ data: { encrypted_icp_key: 'v2.1.NEW', icp_principal: 'p-new' } }));

    await expect(restore).resolves.toBe(created);
    expect((await signIn).identity).toBe(created);
    expect(mockGenerate).toHaveBeenCalledTimes(1);
  });
});

describe('an existing key is reused, never regenerated', () => {
  it('should restore the same key on repeated sign-ins and never generate or write a new key', async () => {
    const existing = fakeIdentity('p-existing');
    mockRestore.mockResolvedValue(existing);

    const results = [];
    for (let i = 0; i < 3; i += 1) {
      results.push(await supabaseAuthService._completePostAuthSetup(EXISTING_USER as never, {} as never));
    }

    expect(results.map((r) => r.identity)).toEqual([existing, existing, existing]);
    expect(mockRestore).toHaveBeenCalledWith('v2.1.EXISTING', 'u1');
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });

  it('should restore the server key and never generate when the session snapshot is stale', async () => {
    const existing = fakeIdentity('p-existing');
    mockGetUser.mockResolvedValue({ data: { user: EXISTING_USER }, error: null });
    mockRestore.mockResolvedValue(existing);

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER as never, {} as never);

    expect(result.identity).toBe(existing);
    expect(mockRestore).toHaveBeenCalledWith('v2.1.EXISTING', 'u1');
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });

  it('should report restore_failed and never generate when stored key metadata is unreadable', async () => {
    mockRestore.mockRejectedValue(new Error('half-written blob'));

    const result = await supabaseAuthService._completePostAuthSetup(EXISTING_USER as never, {} as never);

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('restore_failed');
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });

  it('should never generate when the server cannot confirm whether a key exists', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: 'network down' } });

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER as never, {} as never);

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('restore_failed');
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });
});
