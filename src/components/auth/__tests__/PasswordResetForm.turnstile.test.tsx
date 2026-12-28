// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import type { TurnstileRenderOptions } from '@/lib/turnstile';

const { api, loadTurnstile, mockResetPassword } = vi.hoisted(() => {
  const turnstileApi = { render: vi.fn(() => 'widget-1'), reset: vi.fn(), remove: vi.fn() };
  return {
    api: turnstileApi,
    loadTurnstile: vi.fn(() => Promise.resolve(turnstileApi)),
    mockResetPassword: vi.fn(),
  };
});
vi.mock('@/lib/turnstile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/turnstile')>()),
  loadTurnstile,
}));
vi.mock('../../../services/supabase.auth.service', () => ({
  supabaseAuthService: { resetPassword: (...args: unknown[]) => mockResetPassword(...args) },
}));

import PasswordResetForm from '../PasswordResetForm';

function setup(): void {
  render(
    <MemoryRouter>
      <PasswordResetForm />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'marc@propxchain.com' } });
}

const sendButton = (): HTMLElement => screen.getByRole('button', { name: 'Send reset link' });

describe('PasswordResetForm with Turnstile configured', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
    mockResetPassword.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should keep the send button disabled until the widget returns a token', async () => {
    setup();

    expect(sendButton()).toBeDisabled();
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    const options = (api.render.mock.calls[0] as unknown as [HTMLElement, TurnstileRenderOptions])[1];
    act(() => options.callback('tok-1'));

    expect(sendButton()).toBeEnabled();
  });

  it('should send the captcha token with the reset request', async () => {
    setup();
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    const options = (api.render.mock.calls[0] as unknown as [HTMLElement, TurnstileRenderOptions])[1];
    act(() => options.callback('tok-1'));

    fireEvent.click(sendButton());

    await waitFor(() => expect(mockResetPassword).toHaveBeenCalledWith('marc@propxchain.com', 'tok-1'));
  });
});
