// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const { loadTurnstile, isNativeApp } = vi.hoisted(() => ({
  loadTurnstile: vi.fn(() => new Promise(() => undefined)),
  isNativeApp: vi.fn(() => true),
}));
vi.mock('@/lib/native', () => ({ isNativeApp }));
vi.mock('@/lib/turnstile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/turnstile')>()),
  loadTurnstile,
}));

import TurnstileWidget from '../TurnstileWidget';
import { TURNSTILE_LOAD_FAILED_MESSAGE } from '../TurnstileLoadFailed';
import { useTurnstile, type TurnstileState } from '@/hooks/useTurnstile';
import { APP_CHECK_LOAD_TIMEOUT_MS, APP_CHECK_MESSAGE_SOURCE, APP_CHECK_ORIGIN } from '@/lib/appCheckFrame';

const SITE_KEY = '0x4AAAAAAAtestkey';
let latest: TurnstileState | null = null;

const Harness: React.FC = () => {
  const captcha = useTurnstile();
  latest = captcha;
  return <TurnstileWidget {...captcha.widgetProps} />;
};

const frame = (): HTMLIFrameElement => screen.getByTestId('app-turnstile-frame') as HTMLIFrameElement;

function post(data: Record<string, unknown>, overrides: MessageEventInit = {}): void {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { source: APP_CHECK_MESSAGE_SOURCE, ...data },
        origin: APP_CHECK_ORIGIN,
        source: frame().contentWindow,
        ...overrides,
      }),
    );
  });
}

describe('TurnstileWidget inside the native app', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isNativeApp.mockReturnValue(true);
    vi.useFakeTimers();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', SITE_KEY);
    latest = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('should frame the check page on propxchain.com instead of loading the script in the app', () => {
    render(<Harness />);

    expect(frame().src).toBe(`https://propxchain.com/app-check.html?sitekey=${SITE_KEY}`);
    expect(loadTurnstile).not.toHaveBeenCalled();
    expect(latest?.canSubmit).toBe(false);
  });

  it('should keep the website on the direct widget', () => {
    isNativeApp.mockReturnValue(false);

    render(<Harness />);

    expect(screen.queryByTestId('app-turnstile-frame')).toBeNull();
    expect(loadTurnstile).toHaveBeenCalledTimes(1);
  });

  it('should render nothing in the app when no site key is configured', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');

    render(<Harness />);

    expect(screen.queryByTestId('app-turnstile-frame')).toBeNull();
    expect(latest?.canSubmit).toBe(true);
  });

  it('should allow submit once the page posts a token', () => {
    render(<Harness />);

    post({ status: 'token', token: 'tok-1' });

    expect(latest?.token).toBe('tok-1');
    expect(latest?.canSubmit).toBe(true);
  });

  it('should ignore tokens from another origin, another window or another sender', () => {
    render(<Harness />);

    post({ status: 'token', token: 'bad' }, { origin: 'https://evil.example' });
    post({ status: 'token', token: 'bad' }, { source: window });
    post({ status: 'token', token: 'bad', source: 'something-else' });
    post({ status: 'token', token: '' });

    expect(latest?.token).toBeUndefined();
    expect(latest?.canSubmit).toBe(false);
  });

  it('should drop the token when it expires', () => {
    render(<Harness />);
    post({ status: 'token', token: 'tok-1' });

    post({ status: 'expired' });

    expect(latest?.canSubmit).toBe(false);
  });

  it('should show Retry when the check fails, and reload the frame on Retry', () => {
    render(<Harness />);
    post({ status: 'token', token: 'tok-1' });
    const before = frame();

    post({ status: 'failed' });

    expect(screen.getByRole('alert')).toHaveTextContent(TURNSTILE_LOAD_FAILED_MESSAGE);
    expect(latest?.canSubmit).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(frame()).not.toBe(before);
  });

  it('should fail visibly when the page never answers', () => {
    render(<Harness />);

    act(() => vi.advanceTimersByTime(APP_CHECK_LOAD_TIMEOUT_MS));

    expect(screen.getByRole('alert')).toHaveTextContent(TURNSTILE_LOAD_FAILED_MESSAGE);
  });

  it('should not time out once the page is ready', () => {
    render(<Harness />);
    post({ status: 'ready' });

    act(() => vi.advanceTimersByTime(APP_CHECK_LOAD_TIMEOUT_MS * 2));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('should ask for a fresh check after a submission', () => {
    render(<Harness />);
    post({ status: 'token', token: 'tok-1' });
    const before = frame();

    act(() => latest?.reset());

    expect(latest?.token).toBeUndefined();
    expect(frame()).not.toBe(before);
    post({ status: 'token', token: 'tok-2' });
    expect(latest?.token).toBe('tok-2');
  });
});
