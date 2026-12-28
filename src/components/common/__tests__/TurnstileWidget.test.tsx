// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import type { TurnstileRenderOptions } from '@/lib/turnstile';

const { api, loadTurnstile } = vi.hoisted(() => {
  const turnstileApi = {
    render: vi.fn(() => 'widget-1'),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  return { api: turnstileApi, loadTurnstile: vi.fn(() => Promise.resolve(turnstileApi)) };
});
vi.mock('@/lib/turnstile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/turnstile')>()),
  loadTurnstile,
}));

import TurnstileWidget, { TURNSTILE_LOAD_FAILED_MESSAGE } from '../TurnstileWidget';
import { useTurnstile, type TurnstileState } from '@/hooks/useTurnstile';

let latest: TurnstileState | null = null;

const Harness: React.FC<{ isWidgetShown?: boolean }> = ({ isWidgetShown = true }) => {
  const captcha = useTurnstile();
  latest = captcha;
  return isWidgetShown ? <TurnstileWidget {...captcha.widgetProps} /> : null;
};

function renderOptions(): TurnstileRenderOptions {
  const call = api.render.mock.calls[0] as unknown as [HTMLElement, TurnstileRenderOptions];
  return call[1];
}

describe('TurnstileWidget with useTurnstile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    latest = null;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should render nothing and allow submit when no site key is configured', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');

    render(<Harness />);

    expect(screen.queryByTestId('turnstile-widget')).toBeNull();
    expect(loadTurnstile).not.toHaveBeenCalled();
    expect(latest?.isRequired).toBe(false);
    expect(latest?.canSubmit).toBe(true);
    expect(latest?.token).toBeUndefined();
  });

  it('should block submit until the widget returns a token', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');

    render(<Harness />);

    expect(latest?.canSubmit).toBe(false);
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    expect(renderOptions().sitekey).toBe('site-key-1');

    act(() => renderOptions().callback('tok-1'));

    expect(latest?.token).toBe('tok-1');
    expect(latest?.canSubmit).toBe(true);
  });

  it('should drop the token when it expires or errors', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
    render(<Harness />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());

    act(() => renderOptions().callback('tok-1'));
    act(() => renderOptions()['expired-callback']());
    expect(latest?.canSubmit).toBe(false);

    act(() => renderOptions().callback('tok-2'));
    act(() => renderOptions()['error-callback']());
    expect(latest?.token).toBeUndefined();
  });

  it('should clear the token and reset the widget after a submission', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
    render(<Harness />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    act(() => renderOptions().callback('tok-1'));

    act(() => latest?.reset());

    expect(latest?.token).toBeUndefined();
    expect(api.reset).toHaveBeenCalledWith('widget-1');
  });

  it('should show a visible message and a Retry button when the script fails to load', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
    loadTurnstile.mockImplementationOnce(() => Promise.reject(new Error('blocked')));

    render(<Harness />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TURNSTILE_LOAD_FAILED_MESSAGE);
    expect(latest?.canSubmit).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    expect(loadTurnstile).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each(['error-callback', 'timeout-callback'] as const)(
    'should show the failed state with Retry when the widget fires its %s',
    async (callbackName) => {
      vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
      render(<Harness />);
      await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
      act(() => renderOptions().callback('tok-1'));

      act(() => renderOptions()[callbackName]());

      expect(screen.getByRole('alert')).toHaveTextContent(TURNSTILE_LOAD_FAILED_MESSAGE);
      expect(latest?.canSubmit).toBe(false);

      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

      await waitFor(() => expect(api.render).toHaveBeenCalledTimes(2));
      expect(api.remove).toHaveBeenCalledWith('widget-1');
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('should clear the token when the widget is removed while the form stays mounted', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
    const { rerender } = render(<Harness isWidgetShown />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    act(() => renderOptions().callback('tok-1'));
    expect(latest?.canSubmit).toBe(true);

    rerender(<Harness isWidgetShown={false} />);

    expect(latest?.token).toBeUndefined();
    expect(latest?.canSubmit).toBe(false);
  });

  it('should remove the widget on unmount', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
    const { unmount } = render(<Harness />);
    await waitFor(() => expect(api.render).toHaveBeenCalled());

    unmount();

    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });
});
