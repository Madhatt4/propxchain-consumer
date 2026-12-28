// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import type { TurnstileRenderOptions } from '@/lib/turnstile';

const { api, loadTurnstile } = vi.hoisted(() => {
  const turnstileApi = { render: vi.fn(() => 'widget-1'), reset: vi.fn(), remove: vi.fn() };
  return { api: turnstileApi, loadTurnstile: vi.fn(() => Promise.resolve(turnstileApi)) };
});
vi.mock('@/lib/turnstile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/turnstile')>()),
  loadTurnstile,
}));

import LoginEmailForm from '../LoginEmailForm';

const signInButton = (): HTMLElement => screen.getByRole('button', { name: /Sign in/ });

describe('LoginEmailForm with Turnstile configured', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should reset the token and the widget even when the submit throws', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('network down'));
    render(
      <MemoryRouter>
        <LoginEmailForm onSubmit={onSubmit} isSubmitting={false} disabled={false} onBack={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'marc@propxchain.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password-123' } });
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    const options = (api.render.mock.calls[0] as unknown as [HTMLElement, TurnstileRenderOptions])[1];
    act(() => options.callback('tok-1'));
    expect(signInButton()).toBeEnabled();

    fireEvent.click(signInButton());

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('marc@propxchain.com', 'password-123', 'tok-1'));
    await waitFor(() => expect(api.reset).toHaveBeenCalledWith('widget-1'));
    expect(signInButton()).toBeDisabled();
  });
});
