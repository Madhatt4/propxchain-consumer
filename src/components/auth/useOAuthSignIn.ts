// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useRef, useState } from 'react';
import { supabaseAuthService } from '../../services/supabase.auth.service';
import { clearOAuthSignUpIntent, rememberOAuthSignUpIntent } from '../../utils/oauthSignUpIntent';
import { goToAuthCallback } from '../../utils/authCallbackNavigation';
import { isGoogleProviderNotAllowed } from '../../lib/googleIdentitySignIn';

export type OAuthProvider = 'google' | 'azure';

export const GOOGLE_SIGN_IN_FAILED_MESSAGE = 'We could not sign you in with Google. Please try again.';

interface UseOAuthSignInResult {
  pending: OAuthProvider | null;
  googleError: string | null;
  startRedirect: (provider: OAuthProvider) => Promise<void>;
  signInWithGoogleCredential: (credential: string | undefined, rawNonce: string) => Promise<void>;
}

type GoogleTokenOutcome = 'signed-in' | 'redirect' | 'failed';

async function exchangeGoogleCredential(credential: string, rawNonce: string): Promise<GoogleTokenOutcome> {
  try {
    const { error } = await supabaseAuthService.signInWithGoogleIdToken(credential, rawNonce);
    if (!error) {
      goToAuthCallback();
      return 'signed-in';
    }
    return isGoogleProviderNotAllowed(error) ? 'redirect' : 'failed';
  } catch {
    return 'failed';
  }
}

export function useOAuthSignIn(intent: 'sign-in' | 'sign-up'): UseOAuthSignInResult {
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const isGoogleInFlight = useRef(false);

  const resetAfterFailure = (): void => {
    clearOAuthSignUpIntent();
    setPending(null);
  };

  const startRedirect = async (provider: OAuthProvider): Promise<void> => {
    setGoogleError(null);
    setPending(provider);
    if (intent === 'sign-up') rememberOAuthSignUpIntent();
    try {
      const { error } = await supabaseAuthService.signInWithOAuth(provider);
      if (error) resetAfterFailure();
    } catch {
      resetAfterFailure();
    }
  };

  const signInWithGoogleCredential = async (credential: string | undefined, rawNonce: string): Promise<void> => {
    if (isGoogleInFlight.current) return;
    if (!credential) {
      setGoogleError(GOOGLE_SIGN_IN_FAILED_MESSAGE);
      return;
    }
    isGoogleInFlight.current = true;
    setGoogleError(null);
    setPending('google');
    if (intent === 'sign-up') rememberOAuthSignUpIntent();
    const outcome = await exchangeGoogleCredential(credential, rawNonce);
    if (outcome === 'signed-in') return;
    isGoogleInFlight.current = false;
    if (outcome === 'redirect') {
      await startRedirect('google');
      return;
    }
    resetAfterFailure();
    setGoogleError(GOOGLE_SIGN_IN_FAILED_MESSAGE);
  };

  return { pending, googleError, startRedirect, signInWithGoogleCredential };
}
