// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { assertEquals, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { clientIp, TURNSTILE_VERIFY_URL, turnstileTokenFrom, verifyTurnstile } from './turnstile.ts';

interface RecordedCall {
  url: string;
  body: URLSearchParams;
}

function fakeFetch(respond: () => Promise<Response>): { fetchFn: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchFn = ((input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: init?.body as URLSearchParams });
    return respond();
  }) as typeof fetch;
  return { fetchFn, calls };
}

const verdictResponse = (success: boolean): Promise<Response> =>
  Promise.resolve(new Response(JSON.stringify({ success }), { status: 200 }));

Deno.test('verifyTurnstile should pass when siteverify confirms the token', async () => {
  const { fetchFn, calls } = fakeFetch(() => verdictResponse(true));

  const verdict = await verifyTurnstile({ functionName: 'test-fn', secret: 'sk', token: 'tok', remoteIp: '203.0.113.7', fetchFn });

  assertEquals(verdict, 'passed');
  assertEquals(calls.length, 1);
  assertEquals(calls[0].url, TURNSTILE_VERIFY_URL);
  assertEquals(calls[0].body.get('secret'), 'sk');
  assertEquals(calls[0].body.get('response'), 'tok');
  assertEquals(calls[0].body.get('remoteip'), '203.0.113.7');
});

Deno.test('verifyTurnstile should refuse when siteverify rejects the token', async () => {
  const { fetchFn } = fakeFetch(() => verdictResponse(false));

  assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: 'sk', token: 'tok', remoteIp: null, fetchFn }), 'refused');
});

Deno.test('verifyTurnstile should refuse a missing, empty, non-string or oversized token without calling siteverify', async () => {
  const { fetchFn, calls } = fakeFetch(() => verdictResponse(true));

  for (const token of [undefined, null, '', 42, 'x'.repeat(2049)]) {
    assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: 'sk', token, remoteIp: null, fetchFn }), 'refused');
  }
  assertEquals(calls.length, 0);
});

function captureWarnings(): { lines: string[]; restore: () => void } {
  const lines: string[] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]): void => {
    lines.push(args.map(String).join(' '));
  };
  return { lines, restore: () => { console.warn = original; } };
}

Deno.test('verifyTurnstile should skip verification when no secret is configured', async () => {
  const { fetchFn, calls } = fakeFetch(() => verdictResponse(false));
  const warnings = captureWarnings();
  try {
    assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: undefined, token: undefined, remoteIp: null, fetchFn }), 'skipped');
    assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: '', token: 'tok', remoteIp: null, fetchFn }), 'skipped');
    assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: '   ', token: 'tok', remoteIp: null, fetchFn }), 'skipped');
  } finally {
    warnings.restore();
  }
  assertEquals(calls.length, 0);
});

Deno.test('verifyTurnstile should warn once per skip, naming the function and never the token', async () => {
  const { fetchFn } = fakeFetch(() => verdictResponse(true));
  const warnings = captureWarnings();
  try {
    await verifyTurnstile({ functionName: 'demo-request', secret: ' ', token: 'secret-token-value', remoteIp: null, fetchFn });
  } finally {
    warnings.restore();
  }
  assertEquals(warnings.lines.length, 1);
  assertStringIncludes(warnings.lines[0], 'demo-request');
  assertStringIncludes(warnings.lines[0], 'Turnstile secret is not set');
  assertEquals(warnings.lines[0].includes('secret-token-value'), false);
});

Deno.test('verifyTurnstile should trim the secret before sending it and stay silent when set', async () => {
  const { fetchFn, calls } = fakeFetch(() => verdictResponse(true));
  const warnings = captureWarnings();
  try {
    assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: '  sk \n', token: 'tok', remoteIp: null, fetchFn }), 'passed');
  } finally {
    warnings.restore();
  }
  assertEquals(calls[0].body.get('secret'), 'sk');
  assertEquals(warnings.lines.length, 0);
});

Deno.test('verifyTurnstile should fail closed on a network error', async () => {
  const { fetchFn } = fakeFetch(() => Promise.reject(new TypeError('network down')));

  assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: 'sk', token: 'tok', remoteIp: null, fetchFn }), 'refused');
});

Deno.test('verifyTurnstile should fail closed on a non-200 or malformed siteverify reply', async () => {
  const serverError = fakeFetch(() => Promise.resolve(new Response('oops', { status: 500 })));
  const notJson = fakeFetch(() => Promise.resolve(new Response('not json', { status: 200 })));

  assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: 'sk', token: 'tok', remoteIp: null, fetchFn: serverError.fetchFn }), 'refused');
  assertEquals(await verifyTurnstile({ functionName: 'test-fn', secret: 'sk', token: 'tok', remoteIp: null, fetchFn: notJson.fetchFn }), 'refused');
});

Deno.test('verifyTurnstile should omit remoteip when the client IP is unknown', async () => {
  const { fetchFn, calls } = fakeFetch(() => verdictResponse(true));

  await verifyTurnstile({ functionName: 'test-fn', secret: 'sk', token: 'tok', remoteIp: null, fetchFn });

  assertEquals(calls[0].body.has('remoteip'), false);
});

Deno.test('clientIp should prefer cf-connecting-ip, then the first x-forwarded-for hop', () => {
  const both = new Request('https://x.test/', {
    headers: { 'cf-connecting-ip': '198.51.100.1', 'x-forwarded-for': '203.0.113.9, 10.0.0.1' },
  });
  const forwardedOnly = new Request('https://x.test/', { headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } });

  assertEquals(clientIp(both), '198.51.100.1');
  assertEquals(clientIp(forwardedOnly), '203.0.113.9');
  assertEquals(clientIp(new Request('https://x.test/')), null);
});

Deno.test('turnstileTokenFrom should read the token field and tolerate a malformed body', () => {
  assertEquals(turnstileTokenFrom({ turnstileToken: 'tok' }), 'tok');
  assertEquals(turnstileTokenFrom({}), undefined);
  assertEquals(turnstileTokenFrom(null), undefined);
  assertEquals(turnstileTokenFrom('string body'), undefined);
});
