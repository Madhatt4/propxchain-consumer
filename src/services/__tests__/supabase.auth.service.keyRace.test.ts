import type { Session, User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  generate: vi.fn(),
  restore: vi.fn(),
  parseEnvelope: vi.fn(),
  updateUser: vi.fn(),
  getUser: vi.fn(),
  getSession: vi.fn(),
  signIn: vi.fn(),
  registerPrincipal: vi.fn(),
  upsert: vi.fn(),
  eq: vi.fn(),
}));

vi.mock('../keyPair.service', () => ({
  KeyPairService: {
    generateAndEncrypt: (id: string) => mocks.generate(id),
    decryptAndRestore: (k: string, id: string) => mocks.restore(k, id),
    parseEnvelope: (blob: string) => mocks.parseEnvelope(blob),
    reEncryptToV2: vi.fn(),
  },
}));

vi.mock('../principalRegistration', () => ({
  registerVerifiedPrincipal: (...args: unknown[]) => mocks.registerPrincipal(...args),
}));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      updateUser: (args: unknown) => mocks.updateUser(args),
      getUser: () => mocks.getUser(),
      getSession: () => mocks.getSession(),
      signInWithPassword: (args: unknown) => mocks.signIn(args),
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

import { PENDING_ORG_KEY, supabaseAuthService } from '../supabase.auth.service';

interface FakeIdentity {
  getPrincipal: () => { toText: () => string };
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

interface SaveResponse {
  data: { user: User };
  error: null;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeIdentity(principal: string): FakeIdentity {
  return { getPrincipal: () => ({ toText: () => principal }) };
}

function makeUser(metadata: Record<string, unknown>, id = 'u1'): User {
  return {
    id,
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

function savedUserResponse(args: unknown): SaveResponse {
  const { data } = args as { data: Record<string, unknown> };
  return { data: { user: makeUser(data) }, error: null };
}

function keyWrites(): unknown[] {
  return mocks.updateUser.mock.calls.filter(([args]) => {
    const { data } = args as { data: Record<string, unknown> };
    return 'encrypted_icp_key' in data;
  });
}

function flushMacrotask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

const NEW_USER = makeUser({});
const EXISTING_USER = makeUser({ encrypted_icp_key: 'v2.1.EXISTING', icp_principal: 'p-existing' });
const NEW_SESSION = makeSession(NEW_USER);
const SAVED_NEW = { data: { encrypted_icp_key: 'v2.1.NEW', icp_principal: 'p-new' } };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.parseEnvelope.mockReturnValue({ version: 2 });
  mocks.updateUser.mockImplementation(async (args: unknown) => savedUserResponse(args));
  mocks.getUser.mockResolvedValue({ data: { user: NEW_USER }, error: null });
  mocks.registerPrincipal.mockResolvedValue(true);
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.eq.mockResolvedValue({ data: [], error: null });
});

describe('first sign-in key creation without a store retry', () => {
  it('should create exactly one key when email sign-in and OAuth completion race for a new user', async () => {
    const created = fakeIdentity('p-new');
    const save = deferred<SaveResponse>();
    mocks.generate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    mocks.updateUser.mockImplementationOnce(() => save.promise);
    mocks.signIn.mockResolvedValue({ data: { user: NEW_USER, session: NEW_SESSION }, error: null });
    mocks.getSession.mockResolvedValue({ data: { session: NEW_SESSION }, error: null });

    const emailSignIn = supabaseAuthService.signIn('a@b.com', 'pw');
    const oauthSignIn = supabaseAuthService.completeOAuthSession();
    await vi.waitFor(() => expect(mocks.updateUser).toHaveBeenCalledTimes(1));
    save.resolve(savedUserResponse(SAVED_NEW));
    const [emailResult, oauthResult] = await Promise.all([emailSignIn, oauthSignIn]);

    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(keyWrites()).toHaveLength(1);
    expect(emailResult.identity).toBe(created);
    expect(oauthResult.identity).toBe(created);
  });

  it('should hand out the identity only after a slow key save has resolved', async () => {
    const created = fakeIdentity('p-new');
    const save = deferred<SaveResponse>();
    mocks.generate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    mocks.updateUser.mockImplementationOnce(() => save.promise);
    let settled = false;

    const pending = supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION).finally(() => {
      settled = true;
    });
    await vi.waitFor(() => expect(mocks.updateUser).toHaveBeenCalledTimes(1));
    const settledBeforeSave = settled;
    save.resolve(savedUserResponse(SAVED_NEW));
    const result = await pending;

    expect(settledBeforeSave).toBe(false);
    expect(result.identity).toBe(created);
  });

  it('should return the persisted identity when the saved blob is not the one this call generated', async () => {
    const persisted = fakeIdentity('p-persisted');
    mocks.generate.mockResolvedValue({ identity: fakeIdentity('p-generated'), encryptedKey: 'v2.1.MINE' });
    mocks.updateUser.mockResolvedValueOnce(savedUserResponse({ data: { encrypted_icp_key: 'v2.1.THEIRS' } }));
    mocks.restore.mockResolvedValue(persisted);

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(mocks.restore).toHaveBeenCalledWith('v2.1.THEIRS', 'u1');
    expect(result.identity).toBe(persisted);
  });

  it('should let a page-load restore wait for the in-flight key creation and get the same identity', async () => {
    const created = fakeIdentity('p-new');
    const save = deferred<SaveResponse>();
    mocks.generate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });
    mocks.updateUser.mockImplementationOnce(() => save.promise);

    const signIn = supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);
    await vi.waitFor(() => expect(mocks.updateUser).toHaveBeenCalledTimes(1));
    const restore = supabaseAuthService.restoreIdentity();
    save.resolve(savedUserResponse(SAVED_NEW));

    await expect(restore).resolves.toBe(created);
    expect((await signIn).identity).toBe(created);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it('should clear the in-flight entry after a failed run so the next sign-in tries again', async () => {
    const created = fakeIdentity('p-new');
    mocks.generate.mockRejectedValueOnce(new Error('oracle down'));
    mocks.generate.mockRejectedValueOnce(new Error('oracle down'));
    mocks.generate.mockResolvedValueOnce({ identity: created, encryptedKey: 'v2.1.NEW' });

    const first = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);
    const second = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(first.failureReason).toBe('no_key');
    expect(second.identity).toBe(created);
    expect(keyWrites()).toHaveLength(1);
  });
});

describe('one bounded retry for transient key failures', () => {
  it('should retry a failed key generation once and save exactly one key', async () => {
    const created = fakeIdentity('p-new');
    mocks.generate.mockRejectedValueOnce(new Error('oracle 503'));
    mocks.generate.mockResolvedValueOnce({ identity: created, encryptedKey: 'v2.1.NEW' });

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBe(created);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    expect(keyWrites()).toHaveLength(1);
  });

  it('should retry a failed server lookup once and generate exactly one key', async () => {
    const created = fakeIdentity('p-new');
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { message: 'network down' } });
    mocks.generate.mockResolvedValue({ identity: created, encryptedKey: 'v2.1.NEW' });

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBe(created);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(keyWrites()).toHaveLength(1);
  });

  it('should restore, not replace, a key whose save reported an error but landed before the retry', async () => {
    const landed = fakeIdentity('p-landed');
    mocks.generate.mockResolvedValue({ identity: landed, encryptedKey: 'v2.1.LANDED' });
    mocks.updateUser.mockResolvedValueOnce({ data: { user: null }, error: { message: 'timeout' } });
    mocks.getUser.mockResolvedValueOnce({ data: { user: NEW_USER }, error: null });
    mocks.getUser.mockResolvedValueOnce({ data: { user: makeUser({ encrypted_icp_key: 'v2.1.LANDED' }) }, error: null });
    mocks.restore.mockResolvedValue(landed);

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBe(landed);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.restore).toHaveBeenCalledWith('v2.1.LANDED', 'u1');
  });

  it('should report no_key and write nothing when key generation fails twice', async () => {
    mocks.generate.mockRejectedValue(new Error('oracle 503'));

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('no_key');
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    expect(keyWrites()).toHaveLength(0);
  });

  it('should report no_key and hand out nothing when the save cannot be confirmed twice', async () => {
    mocks.generate.mockResolvedValue({ identity: fakeIdentity('p-new'), encryptedKey: 'v2.1.NEW' });
    mocks.updateUser.mockResolvedValue({ data: { user: null }, error: null });

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('no_key');
  });

  it('should report lookup_failed and never generate when the server lookup fails twice', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'network down' } });

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('lookup_failed');
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });

  it('should report lookup_failed and never generate when the server returns a different user', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: makeUser({}, 'someone-else') }, error: null });

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('lookup_failed');
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });
});

describe('an existing key is reused, never regenerated', () => {
  it('should restore the same key on repeated sign-ins and never generate or write a new key', async () => {
    const existing = fakeIdentity('p-existing');
    mocks.restore.mockResolvedValue(existing);

    const results = [];
    for (let i = 0; i < 3; i += 1) {
      results.push(await supabaseAuthService._completePostAuthSetup(EXISTING_USER, makeSession(EXISTING_USER)));
    }

    expect(results.map((r) => r.identity)).toEqual([existing, existing, existing]);
    expect(mocks.restore).toHaveBeenCalledWith('v2.1.EXISTING', 'u1');
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });

  it('should restore the server key and never generate when the session snapshot is stale', async () => {
    const existing = fakeIdentity('p-existing');
    mocks.getUser.mockResolvedValue({ data: { user: EXISTING_USER }, error: null });
    mocks.restore.mockResolvedValue(existing);

    const result = await supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);

    expect(result.identity).toBe(existing);
    expect(mocks.restore).toHaveBeenCalledWith('v2.1.EXISTING', 'u1');
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });

  it('should report restore_failed, not retry, and never generate when stored key metadata is unreadable', async () => {
    mocks.restore.mockRejectedValue(new Error('half-written blob'));

    const result = await supabaseAuthService._completePostAuthSetup(EXISTING_USER, makeSession(EXISTING_USER));

    expect(result.identity).toBeNull();
    expect(result.failureReason).toBe('restore_failed');
    expect(mocks.restore).toHaveBeenCalledTimes(1);
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(keyWrites()).toHaveLength(0);
  });

  it('should still return the identity when a step after the key throws', async () => {
    const existing = fakeIdentity('p-existing');
    const user = makeUser({
      encrypted_icp_key: 'v2.1.EXISTING',
      [PENDING_ORG_KEY]: { name: 'Old Org' },
      propxchain_pending_developer_org_expires_at: '2020-01-01T00:00:00Z',
    });
    mocks.restore.mockResolvedValue(existing);
    mocks.updateUser.mockRejectedValue(new Error('network down'));

    const result = await supabaseAuthService._completePostAuthSetup(user, makeSession(user));

    expect(result.identity).toBe(existing);
    expect(result.orgJustCreated).toBe(false);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
});

describe('restoreIdentity joining an in-flight sign-in', () => {
  it('should throw when the in-flight sign-in ends in restore_failed', async () => {
    const decrypt = deferred<FakeIdentity>();
    mocks.getUser.mockResolvedValue({ data: { user: EXISTING_USER }, error: null });
    mocks.restore.mockImplementationOnce(() => decrypt.promise);

    const signIn = supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);
    await vi.waitFor(() => expect(mocks.restore).toHaveBeenCalledTimes(1));
    const restore = supabaseAuthService.restoreIdentity();
    const restoreSettled = expect(restore).rejects.toThrow();
    await flushMacrotask();
    decrypt.reject(new Error('wrong pepper'));

    await restoreSettled;
    expect((await signIn).failureReason).toBe('restore_failed');
    expect(mocks.restore).toHaveBeenCalledTimes(1);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('should return null when the in-flight sign-in ends in no_key', async () => {
    const firstAttempt = deferred<never>();
    mocks.generate.mockImplementationOnce(() => firstAttempt.promise);
    mocks.generate.mockRejectedValueOnce(new Error('oracle 503'));

    const signIn = supabaseAuthService._completePostAuthSetup(NEW_USER, NEW_SESSION);
    await vi.waitFor(() => expect(mocks.generate).toHaveBeenCalledTimes(1));
    const restore = supabaseAuthService.restoreIdentity();
    await flushMacrotask();
    firstAttempt.reject(new Error('oracle 503'));

    await expect(restore).resolves.toBeNull();
    expect((await signIn).failureReason).toBe('no_key');
    expect(keyWrites()).toHaveLength(0);
  });
});
