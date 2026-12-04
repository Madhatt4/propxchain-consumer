// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

const HOST_PATTERN = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const MAX_HOST_LENGTH = 253;
const LEADING_WWW = /^www\./;

export function normalizeWebsiteHost(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  if (trimmed === '') return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  let host: string;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    host = parsed.hostname.replace(LEADING_WWW, '');
  } catch {
    return null;
  }
  if (host.length > MAX_HOST_LENGTH || !HOST_PATTERN.test(host)) return null;
  return host;
}

export function isHttpUrl(input: string): boolean {
  try {
    const parsed = new URL(input.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
