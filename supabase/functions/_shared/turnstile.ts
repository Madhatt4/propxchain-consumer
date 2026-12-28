// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const MAX_TOKEN_LENGTH = 2048;
const VERIFY_TIMEOUT_MS = 5000;

export type TurnstileVerdict = 'skipped' | 'passed' | 'refused';

export interface TurnstileCheck {
  functionName: string;
  secret: string | undefined;
  token: unknown;
  remoteIp: string | null;
  fetchFn?: typeof fetch;
}

export function turnstileTokenFrom(body: unknown): unknown {
  if (!body || typeof body !== 'object') return undefined;
  return (body as Record<string, unknown>).turnstileToken;
}

export function clientIp(req: Request): string | null {
  const direct = req.headers.get('cf-connecting-ip')?.trim();
  if (direct) return direct;
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || null;
}

function isUsableToken(token: unknown): token is string {
  return typeof token === 'string' && token.length > 0 && token.length <= MAX_TOKEN_LENGTH;
}

export async function verifyTurnstile(check: TurnstileCheck): Promise<TurnstileVerdict> {
  const secret = check.secret?.trim();
  if (!secret) {
    console.warn(`${check.functionName}: Turnstile secret is not set, so the check is skipped`);
    return 'skipped';
  }
  if (!isUsableToken(check.token)) return 'refused';

  const form = new URLSearchParams({ secret, response: check.token });
  if (check.remoteIp) form.set('remoteip', check.remoteIp);

  try {
    const res = await (check.fetchFn ?? fetch)(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (!res.ok) return 'refused';
    const outcome = (await res.json()) as { success?: unknown };
    return outcome.success === true ? 'passed' : 'refused';
  } catch {
    return 'refused';
  }
}
