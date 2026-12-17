// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { GOOGLE_IDENTITY_SCRIPT_SRC, loadScriptOnce } from './googleDrivePicker';

export const GOOGLE_IDENTITY_LOAD_TIMEOUT_MS = 5_000;
export const GOOGLE_BUTTON_MIN_WIDTH_PX = 200;
export const GOOGLE_BUTTON_MAX_WIDTH_PX = 400;
const NONCE_BYTES = 32;

export interface GoogleCredentialResponse {
  credential?: string;
}

export interface GoogleIdConfig {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  nonce: string;
  ux_mode: 'popup';
  context: 'signin' | 'signup';
  use_fedcm_for_button: boolean;
  itp_support: boolean;
}

export interface GoogleButtonOptions {
  type: 'standard';
  theme: 'outline';
  size: 'large';
  text: 'continue_with';
  shape: 'rectangular';
  logo_alignment: 'center';
  width: number;
}

export interface GoogleAccountsId {
  initialize: (config: GoogleIdConfig) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonOptions) => void;
}

export interface GoogleIdentityWindow {
  google?: { accounts?: { id?: GoogleAccountsId } };
}

export interface NoncePair {
  raw: string;
  hashed: string;
}

type GoogleSignInEnv = Readonly<Record<string, string | undefined>>;

export function readGoogleSignInClientId(env: GoogleSignInEnv = import.meta.env): string | null {
  const clientId = env.VITE_GOOGLE_OAUTH_CLIENT_ID?.trim();
  return clientId ? clientId : null;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createNoncePair(cryptoImpl: Crypto = globalThis.crypto): Promise<NoncePair> {
  const raw = toHex(cryptoImpl.getRandomValues(new Uint8Array(NONCE_BYTES)));
  const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return { raw, hashed: toHex(new Uint8Array(digest)) };
}

export function googleButtonWidth(containerWidth: number): number {
  return Math.min(GOOGLE_BUTTON_MAX_WIDTH_PX, Math.max(GOOGLE_BUTTON_MIN_WIDTH_PX, Math.floor(containerWidth)));
}

export interface LoadGoogleIdentityDeps {
  win: GoogleIdentityWindow;
  loadScript: (src: string) => Promise<void>;
  timeoutMs: number;
}

function defaultLoadDeps(): LoadGoogleIdentityDeps {
  return {
    win: window as unknown as GoogleIdentityWindow,
    loadScript: (src) => loadScriptOnce(src),
    timeoutMs: GOOGLE_IDENTITY_LOAD_TIMEOUT_MS,
  };
}

export async function loadGoogleIdentity(
  deps: LoadGoogleIdentityDeps = defaultLoadDeps(),
): Promise<GoogleAccountsId> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Google sign-in timed out')), deps.timeoutMs);
  });
  try {
    await Promise.race([deps.loadScript(GOOGLE_IDENTITY_SCRIPT_SRC), timeout]);
  } finally {
    clearTimeout(timer);
  }
  const accountsId = deps.win.google?.accounts?.id;
  if (!accountsId) throw new Error('Google sign-in did not load');
  return accountsId;
}

const PROVIDER_DISABLED_CODE = 'provider_disabled';
const PROVIDER_NOT_ALLOWED = /audience|is not enabled/i;

export interface SupabaseSignInError {
  message?: string;
  code?: string;
}

export function isGoogleProviderNotAllowed(error: SupabaseSignInError | null): boolean {
  if (!error) return false;
  if (error.code === PROVIDER_DISABLED_CODE) return true;
  return Boolean(error.message && PROVIDER_NOT_ALLOWED.test(error.message));
}
