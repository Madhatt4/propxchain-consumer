// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { readFileSync } from 'fs';
import path from 'path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { APP_CHECK_CONTENT_SECURITY_POLICY } from '../../../config/security-headers.mjs';
import { APP_CHECK_MESSAGE_SOURCE, appCheckUrl } from '@/lib/appCheckFrame';

const read = (file: string): string => readFileSync(path.resolve(__dirname, '../../../public', file), 'utf-8');

interface FakeWindow {
  parent: unknown;
  location: { search: string };
  turnstile?: { render: ReturnType<typeof vi.fn> };
}

interface FakeScript {
  src?: string;
  onload?: () => void;
  onerror?: () => void;
}

function runPage(search: string, isFramed = true) {
  const postMessage = vi.fn();
  const script: FakeScript = {};
  const appendChild = vi.fn();
  const win: FakeWindow = { parent: { postMessage }, location: { search } };
  if (!isFramed) win.parent = win;
  const doc = { createElement: () => script, getElementById: () => 'check-element', head: { appendChild } };
  new Function('window', 'document', read('app-check.js'))(win, doc);
  return { postMessage, script, appendChild, win };
}

const search = new URL(appCheckUrl('0x4AAAAAAAtestkey')).search;

describe('app-check page', () => {
  let page: ReturnType<typeof runPage>;

  beforeEach(() => {
    page = runPage(search);
  });

  it('should load the Turnstile script and render with the given site key', () => {
    const render = vi.fn();
    page.win.turnstile = { render };

    page.script.onload?.();

    expect(page.script.src).toMatch(/^https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/);
    expect(render).toHaveBeenCalledWith('check-element', expect.objectContaining({ sitekey: '0x4AAAAAAAtestkey' }));
  });

  it('should post the token only to the app origins, never to any origin', () => {
    const render = vi.fn();
    page.win.turnstile = { render };
    page.script.onload?.();
    page.postMessage.mockClear();

    render.mock.calls[0][1].callback('tok-1');

    const message = { source: APP_CHECK_MESSAGE_SOURCE, status: 'token', token: 'tok-1' };
    expect(page.postMessage.mock.calls).toEqual([
      [message, 'capacitor://localhost'],
      [message, 'https://localhost'],
    ]);
  });

  it('should still reach the Android origin when the browser refuses the iOS one', () => {
    const render = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    page.postMessage.mockImplementation((_message: unknown, origin: string) => {
      if (origin.startsWith('capacitor:')) throw new SyntaxError('Invalid target origin');
    });
    page.win.turnstile = { render };
    page.script.onload?.();

    render.mock.calls[0][1].callback('tok-1');

    expect(page.postMessage).toHaveBeenLastCalledWith(
      { source: APP_CHECK_MESSAGE_SOURCE, status: 'token', token: 'tok-1' },
      'https://localhost',
    );
    warn.mockRestore();
  });

  it('should report a widget that throws while rendering', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    page.win.turnstile = {
      render: vi.fn(() => {
        throw new Error('bad key');
      }),
    };

    page.script.onload?.();

    expect(page.postMessage).toHaveBeenCalledWith(
      { source: APP_CHECK_MESSAGE_SOURCE, status: 'failed' },
      'capacitor://localhost',
    );
    warn.mockRestore();
  });

  it('should report a blocked script', () => {
    page.script.onerror?.();

    expect(page.postMessage).toHaveBeenCalledWith(
      { source: APP_CHECK_MESSAGE_SOURCE, status: 'failed' },
      'capacitor://localhost',
    );
  });

  it.each(['', '?sitekey=', '?sitekey=%3Cscript%3E'])('should refuse a malformed site key (%s)', (bad) => {
    const refused = runPage(bad);

    expect(refused.appendChild).not.toHaveBeenCalled();
    expect(refused.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'failed' }),
      'capacitor://localhost',
    );
  });

  it('should do nothing when opened directly rather than framed', () => {
    expect(runPage(search, false).appendChild).not.toHaveBeenCalled();
  });

  it('should be framable by the app only, and carry the shared policy in production', () => {
    const rules = JSON.parse(
      read('.ic-assets.json5')
        .split('\n')
        .filter((line) => !line.trim().startsWith('//'))
        .join('\n'),
    ) as Array<{ match: string; headers?: Record<string, string> }>;
    const matches = rules.map((rule) => rule.match);

    expect(rules.find((rule) => rule.match === 'app-check.html')?.headers?.['Content-Security-Policy']).toBe(
      APP_CHECK_CONTENT_SECURITY_POLICY,
    );
    expect(matches.indexOf('app-check.html')).toBeGreaterThan(matches.indexOf('**/*'));
    expect(APP_CHECK_CONTENT_SECURITY_POLICY).toContain('frame-ancestors capacitor://localhost https://localhost;');
    expect(APP_CHECK_CONTENT_SECURITY_POLICY).not.toMatch(/script-src[^;]*'unsafe-/);
  });

  it('should have no inline script, which its policy would block', () => {
    expect(read('app-check.html')).not.toMatch(/<script(?![^>]*\bsrc=)/);
  });
});
