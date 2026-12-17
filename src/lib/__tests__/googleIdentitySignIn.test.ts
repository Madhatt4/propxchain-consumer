import { createHash, webcrypto } from 'node:crypto';
import { describe, it, expect, vi } from 'vitest';
import {
  createNoncePair,
  googleButtonWidth,
  isGoogleProviderNotAllowed,
  loadGoogleIdentity,
  readGoogleSignInClientId,
  type GoogleAccountsId,
} from '../googleIdentitySignIn';
import { GOOGLE_IDENTITY_SCRIPT_SRC } from '../googleDrivePicker';

const fakeAccountsId: GoogleAccountsId = { initialize: vi.fn(), renderButton: vi.fn() };

describe('createNoncePair', () => {
  it('should hash the raw nonce with SHA-256 as hex for Google', async () => {
    const pair = await createNoncePair(webcrypto as unknown as Crypto);

    expect(pair.raw).toMatch(/^[0-9a-f]{64}$/);
    expect(pair.hashed).toBe(createHash('sha256').update(pair.raw).digest('hex'));
  });

  it('should produce a different raw nonce on every call', async () => {
    const first = await createNoncePair(webcrypto as unknown as Crypto);
    const second = await createNoncePair(webcrypto as unknown as Crypto);

    expect(first.raw).not.toBe(second.raw);
  });
});

describe('readGoogleSignInClientId', () => {
  it('should return null when the client id is empty or blank', () => {
    expect(readGoogleSignInClientId({ VITE_GOOGLE_OAUTH_CLIENT_ID: '' })).toBeNull();
    expect(readGoogleSignInClientId({ VITE_GOOGLE_OAUTH_CLIENT_ID: '   ' })).toBeNull();
    expect(readGoogleSignInClientId({})).toBeNull();
  });

  it('should return the trimmed client id when set', () => {
    expect(readGoogleSignInClientId({ VITE_GOOGLE_OAUTH_CLIENT_ID: ' abc.apps ' })).toBe('abc.apps');
  });
});

describe('loadGoogleIdentity', () => {
  it('should load the GIS script and return google.accounts.id', async () => {
    const loadScript = vi.fn().mockResolvedValue(undefined);
    const win = { google: { accounts: { id: fakeAccountsId } } };

    const result = await loadGoogleIdentity({ win, loadScript, timeoutMs: 1_000 });

    expect(loadScript).toHaveBeenCalledWith(GOOGLE_IDENTITY_SCRIPT_SRC);
    expect(result).toBe(fakeAccountsId);
  });

  it('should reject when the script never finishes loading within the timeout', async () => {
    const loadScript = vi.fn(() => new Promise<void>(() => undefined));

    await expect(loadGoogleIdentity({ win: {}, loadScript, timeoutMs: 10 })).rejects.toThrow(/timed out/);
  });

  it('should reject when the script loads but google.accounts.id is missing', async () => {
    const loadScript = vi.fn().mockResolvedValue(undefined);

    await expect(loadGoogleIdentity({ win: { google: {} }, loadScript, timeoutMs: 1_000 })).rejects.toThrow(
      /did not load/,
    );
  });
});

describe('googleButtonWidth', () => {
  it('should clamp the container width to the range Google accepts', () => {
    expect(googleButtonWidth(0)).toBe(200);
    expect(googleButtonWidth(320.7)).toBe(320);
    expect(googleButtonWidth(900)).toBe(400);
  });
});

describe('isGoogleProviderNotAllowed', () => {
  it('should recognise Supabase refusing an unlisted Google client id', () => {
    expect(isGoogleProviderNotAllowed({ message: 'Unacceptable audience in id_token: [abc.apps]' })).toBe(true);
    expect(isGoogleProviderNotAllowed({ message: 'Provider (issuer "https://accounts.google.com") is not enabled' })).toBe(true);
  });

  it('should recognise the provider_disabled error code before reading the message', () => {
    expect(isGoogleProviderNotAllowed({ code: 'provider_disabled', message: 'Something else' })).toBe(true);
  });

  it('should not treat a sign-ups-disabled refusal as a provider refusal', () => {
    expect(isGoogleProviderNotAllowed({ code: 'signup_disabled', message: 'Signups not allowed for this instance' })).toBe(false);
  });

  it('should not treat other failures or a null error as provider refusals', () => {
    expect(isGoogleProviderNotAllowed({ message: 'Nonces mismatch' })).toBe(false);
    expect(isGoogleProviderNotAllowed(null)).toBe(false);
  });
});
