// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export const APP_CHECK_ORIGIN = 'https://propxchain.com';
export const APP_CHECK_MESSAGE_SOURCE = 'propxchain-app-check';
export const APP_CHECK_LOAD_TIMEOUT_MS = 15_000;

export type AppCheckMessage =
  | { status: 'ready' | 'expired' | 'failed' }
  | { status: 'token'; token: string };

export function appCheckUrl(siteKey: string): string {
  const url = new URL('/app-check.html', APP_CHECK_ORIGIN);
  url.searchParams.set('sitekey', siteKey);
  return url.toString();
}

export function readAppCheckMessage(event: MessageEvent, frame: Window | null): AppCheckMessage | null {
  if (!frame || event.source !== frame || event.origin !== APP_CHECK_ORIGIN) return null;
  const data: unknown = event.data;
  if (!data || typeof data !== 'object') return null;
  const { source, status, token } = data as Record<string, unknown>;
  if (source !== APP_CHECK_MESSAGE_SOURCE) return null;
  if (status === 'token') {
    return typeof token === 'string' && token.length > 0 ? { status, token } : null;
  }
  if (status === 'ready' || status === 'expired' || status === 'failed') return { status };
  return null;
}
