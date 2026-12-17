import { createHash } from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { OAUTH_SIGNUP_INTENT_KEY } from '../../../utils/oauthSignUpIntent';
import type { GoogleIdConfig } from '../../../lib/googleIdentitySignIn';

const mockSignInWithOAuth = vi.fn();
const mockSignInWithGoogleIdToken = vi.fn();
vi.mock('../../../services/supabase.auth.service', () => ({
  supabaseAuthService: {
    signInWithOAuth: (p: string) => mockSignInWithOAuth(p),
    signInWithGoogleIdToken: (c: string, n: string) => mockSignInWithGoogleIdToken(c, n),
  },
}));

const mockGoToAuthCallback = vi.fn();
vi.mock('../../../utils/authCallbackNavigation', () => ({
  goToAuthCallback: () => mockGoToAuthCallback(),
}));

const mockLoadScriptOnce = vi.fn();
vi.mock('../../../lib/googleDrivePicker', () => ({
  GOOGLE_IDENTITY_SCRIPT_SRC: 'https://accounts.google.com/gsi/client',
  loadScriptOnce: (src: string) => mockLoadScriptOnce(src),
}));

import OAuthButtons from '../OAuthButtons';

const mockInitialize = vi.fn<(config: GoogleIdConfig) => void>();
const mockRenderButton = vi.fn();
type GoogleWindowStub = { google?: unknown };

const sha256Hex = (value: string): string => createHash('sha256').update(value).digest('hex');

async function renderWithGoogleReady(intent: 'sign-in' | 'sign-up' = 'sign-in'): Promise<GoogleIdConfig> {
  render(<OAuthButtons intent={intent} />);
  await waitFor(() => expect(mockRenderButton).toHaveBeenCalled());
  return mockInitialize.mock.calls[0][0];
}

async function sendCredential(config: GoogleIdConfig, credential: string | undefined = 'google.jwt'): Promise<void> {
  await act(async () => {
    config.callback({ credential });
  });
}

function expectUnlockedWithInlineError(): void {
  expect(screen.getByRole('alert')).toHaveTextContent(/could not sign you in with google/i);
  expect(screen.getByRole('button', { name: /continue with microsoft/i })).toBeEnabled();
  expect(sessionStorage.getItem(OAUTH_SIGNUP_INTENT_KEY)).toBeNull();
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGoToAuthCallback.mockReset();
  mockInitialize.mockReset();
  sessionStorage.clear();
  vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'client-id.apps.googleusercontent.com');
  mockSignInWithOAuth.mockResolvedValue({ error: null });
  mockSignInWithGoogleIdToken.mockResolvedValue({ error: null });
  mockLoadScriptOnce.mockResolvedValue(undefined);
  (window as GoogleWindowStub).google = {
    accounts: { id: { initialize: mockInitialize, renderButton: mockRenderButton } },
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  delete (window as GoogleWindowStub).google;
});

describe('OAuthButtons with Google Identity Services', () => {
  it('should render Google\'s own continue_with button and hide the redirect Google button', async () => {
    const config = await renderWithGoogleReady();

    expect(config.client_id).toBe('client-id.apps.googleusercontent.com');
    expect(config.use_fedcm_for_button).toBe(true);
    expect(mockRenderButton).toHaveBeenCalledWith(
      screen.getByTestId('google-identity-button'),
      expect.objectContaining({ text: 'continue_with', theme: 'outline', shape: 'rectangular' }),
    );
    expect(screen.queryByRole('button', { name: /continue with google/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue with microsoft/i })).toBeInTheDocument();
  });

  it('should give Google the hashed nonce and Supabase the raw nonce', async () => {
    const config = await renderWithGoogleReady();

    await sendCredential(config);

    const [credential, rawNonce] = mockSignInWithGoogleIdToken.mock.calls[0];
    expect(credential).toBe('google.jwt');
    expect(rawNonce).not.toBe(config.nonce);
    expect(sha256Hex(rawNonce)).toBe(config.nonce);
  });

  it('should continue to the auth callback once Supabase accepts the token', async () => {
    const config = await renderWithGoogleReady();

    await sendCredential(config);

    expect(mockGoToAuthCallback).toHaveBeenCalledTimes(1);
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('should remember the sign-up intent on the Google Identity path', async () => {
    const config = await renderWithGoogleReady('sign-up');

    await sendCredential(config);

    expect(config.context).toBe('signup');
    expect(sessionStorage.getItem(OAUTH_SIGNUP_INTENT_KEY)).toBe('1');
  });

  it('should keep the user on the page with an inline error when Supabase refuses the token', async () => {
    mockSignInWithGoogleIdToken.mockResolvedValue({ error: new Error('Nonces mismatch') });
    const config = await renderWithGoogleReady('sign-up');

    await sendCredential(config);

    expect(screen.getByRole('alert')).toHaveTextContent(/could not sign you in with google/i);
    expect(mockGoToAuthCallback).not.toHaveBeenCalled();
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(OAUTH_SIGNUP_INTENT_KEY)).toBeNull();
  });

  it('should fall back to the Supabase redirect when the Google client id is not allowed', async () => {
    mockSignInWithGoogleIdToken.mockResolvedValue({ error: new Error('Unacceptable audience in id_token: [x]') });
    const config = await renderWithGoogleReady();

    await sendCredential(config);

    expect(mockSignInWithOAuth).toHaveBeenCalledWith('google');
    expect(mockGoToAuthCallback).not.toHaveBeenCalled();
  });
});

describe('OAuthButtons recovering from Google Identity failures', () => {
  it('should unlock the buttons with an inline error when Supabase throws', async () => {
    mockSignInWithGoogleIdToken.mockRejectedValue(new TypeError('Failed to fetch'));
    const config = await renderWithGoogleReady('sign-up');

    await sendCredential(config);

    expectUnlockedWithInlineError();
  });

  it('should unlock the buttons with an inline error when moving to the callback throws', async () => {
    mockGoToAuthCallback.mockImplementation(() => {
      throw new Error('navigation blocked');
    });
    const config = await renderWithGoogleReady('sign-up');

    await sendCredential(config);

    expectUnlockedWithInlineError();
  });

  it('should show the inline error and never call Supabase when Google sends no credential', async () => {
    const config = await renderWithGoogleReady();

    await act(async () => {
      config.callback({});
    });
    await sendCredential(config, '');

    expect(mockSignInWithGoogleIdToken).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/could not sign you in with google/i);
  });

  it('should ignore a second credential while the first is still signing in', async () => {
    mockSignInWithGoogleIdToken.mockReturnValue(new Promise(() => undefined));
    const config = await renderWithGoogleReady();

    await sendCredential(config);
    await sendCredential(config);

    expect(mockSignInWithGoogleIdToken).toHaveBeenCalledTimes(1);
  });

  it('should fall back to the redirect when Supabase reports provider_disabled', async () => {
    mockSignInWithGoogleIdToken.mockResolvedValue({ error: { code: 'provider_disabled', message: 'x' } });
    const config = await renderWithGoogleReady();

    await sendCredential(config);

    expect(mockSignInWithOAuth).toHaveBeenCalledWith('google');
  });

  it('should show the inline error, not redirect, when sign-ups are disabled', async () => {
    mockSignInWithGoogleIdToken.mockResolvedValue({
      error: { code: 'signup_disabled', message: 'Signups not allowed for this instance' },
    });
    const config = await renderWithGoogleReady();

    await sendCredential(config);

    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('should clear the Google error when the user clicks Microsoft', async () => {
    mockSignInWithGoogleIdToken.mockResolvedValue({ error: new Error('Nonces mismatch') });
    const config = await renderWithGoogleReady();
    await sendCredential(config);

    fireEvent.click(screen.getByRole('button', { name: /continue with microsoft/i }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mockSignInWithOAuth).toHaveBeenCalledWith('azure');
  });

  it('should not initialize or render Google\'s button after unmounting mid-load', async () => {
    let finishLoad: () => void = () => undefined;
    mockLoadScriptOnce.mockReturnValue(new Promise<void>((resolve) => { finishLoad = resolve; }));
    const { unmount } = render(<OAuthButtons />);
    await waitFor(() => expect(mockLoadScriptOnce).toHaveBeenCalled());

    unmount();
    await act(async () => {
      finishLoad();
    });

    expect(mockInitialize).not.toHaveBeenCalled();
    expect(mockRenderButton).not.toHaveBeenCalled();
  });
});

describe('OAuthButtons falling back to the redirect button', () => {
  it('should show the redirect Google button when the client id is empty', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', '');

    render(<OAuthButtons />);

    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
    expect(screen.queryByTestId('google-identity-button')).not.toBeInTheDocument();
    expect(mockLoadScriptOnce).not.toHaveBeenCalled();
  });

  it('should show the redirect Google button when the GIS script fails to load', async () => {
    mockLoadScriptOnce.mockRejectedValue(new Error('load failed'));

    render(<OAuthButtons />);

    await waitFor(() => expect(screen.queryByTestId('google-identity-button')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
    expect(mockInitialize).not.toHaveBeenCalled();
  });

  it('should show the redirect Google button when initialize throws', async () => {
    mockInitialize.mockImplementation(() => {
      throw new Error('bad client');
    });

    render(<OAuthButtons />);

    await waitFor(() => expect(screen.queryByTestId('google-identity-button')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  });
});
