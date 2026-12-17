// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useRef, useState, type RefObject } from 'react';
import { isNativeApp } from '../../lib/native';
import {
  createNoncePair,
  googleButtonWidth,
  loadGoogleIdentity,
} from '../../lib/googleIdentitySignIn';

export type GoogleButtonStatus = 'loading' | 'ready' | 'fallback';

export type GoogleCredentialHandler = (credential: string | undefined, rawNonce: string) => void;

interface UseGoogleIdentityButtonArgs {
  clientId: string | null;
  intent: 'sign-in' | 'sign-up';
  onCredential: GoogleCredentialHandler;
}

interface UseGoogleIdentityButtonResult {
  containerRef: RefObject<HTMLDivElement>;
  status: GoogleButtonStatus;
}

async function mountGoogleButton(
  container: HTMLDivElement,
  clientId: string,
  intent: 'sign-in' | 'sign-up',
  onCredential: GoogleCredentialHandler,
  isCancelled: () => boolean,
): Promise<void> {
  const nonce = await createNoncePair();
  const accountsId = await loadGoogleIdentity();
  if (isCancelled()) return;
  accountsId.initialize({
    client_id: clientId,
    callback: ({ credential }) => onCredential(credential, nonce.raw),
    nonce: nonce.hashed,
    ux_mode: 'popup',
    context: intent === 'sign-up' ? 'signup' : 'signin',
    use_fedcm_for_button: true,
    itp_support: true,
  });
  if (isCancelled()) return;
  container.replaceChildren();
  accountsId.renderButton(container, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'center',
    width: googleButtonWidth(container.parentElement?.offsetWidth ?? container.offsetWidth),
  });
}

export function useGoogleIdentityButton({
  clientId,
  intent,
  onCredential,
}: UseGoogleIdentityButtonArgs): UseGoogleIdentityButtonResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const handlerRef = useRef(onCredential);
  handlerRef.current = onCredential;
  const canUseGoogleIdentity = Boolean(clientId) && !isNativeApp();
  const [status, setStatus] = useState<GoogleButtonStatus>(canUseGoogleIdentity ? 'loading' : 'fallback');

  useEffect(() => {
    const container = containerRef.current;
    if (!clientId || !canUseGoogleIdentity || !container) {
      setStatus('fallback');
      return undefined;
    }
    let cancelled = false;
    setStatus('loading');
    const forwardCredential: GoogleCredentialHandler = (credential, rawNonce) =>
      handlerRef.current(credential, rawNonce);
    mountGoogleButton(container, clientId, intent, forwardCredential, () => cancelled)
      .then(() => {
        if (!cancelled) setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('fallback');
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, intent, canUseGoogleIdentity]);

  return { containerRef, status };
}
