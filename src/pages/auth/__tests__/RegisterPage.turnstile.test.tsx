// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import type { TurnstileRenderOptions } from '@/lib/turnstile';

const { api, loadTurnstile, mockAuthState } = vi.hoisted(() => {
  const turnstileApi = { render: vi.fn(() => 'widget-1'), reset: vi.fn(), remove: vi.fn() };
  return {
    api: turnstileApi,
    loadTurnstile: vi.fn(() => Promise.resolve(turnstileApi)),
    mockAuthState: {
      registerWithEmail: vi.fn(),
      isLoading: false,
      error: null as string | null,
      clearError: vi.fn(),
      isAuthenticated: false,
    },
  };
});
vi.mock('@/lib/turnstile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/turnstile')>()),
  loadTurnstile,
}));
vi.mock('../../../components/auth/AuthShell', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../../../components/auth/OAuthButtons', () => ({
  default: () => <div>OAuthButtons</div>,
}));
vi.mock('../../../stores/authStore', () => ({
  useAuthStore: Object.assign(() => mockAuthState, { getState: () => mockAuthState }),
  useIdentityError: () => null,
}));

import RegisterPage from '../RegisterPage';

const createButton = (): HTMLElement => screen.getByRole('button', { name: /Create account/ });

describe('RegisterPage with Turnstile configured', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should reset the token and the widget even when registration throws', async () => {
    mockAuthState.registerWithEmail.mockRejectedValue(new Error('network down'));
    render(
      <MemoryRouter initialEntries={['/register?role=buyer']}>
        <RegisterPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('Register with email'));
    fireEvent.change(screen.getByLabelText(/Full name|Name/), { target: { value: 'Sam Buyer' } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'sam@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'password-123' } });
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    const options = (api.render.mock.calls[0] as unknown as [HTMLElement, TurnstileRenderOptions])[1];
    act(() => options.callback('tok-1'));
    expect(createButton()).toBeEnabled();

    fireEvent.click(createButton());

    await waitFor(() =>
      expect(mockAuthState.registerWithEmail).toHaveBeenCalledWith('sam@example.com', 'password-123', 'Sam Buyer', 'buyer', 'tok-1'),
    );
    await waitFor(() => expect(api.reset).toHaveBeenCalledWith('widget-1'));
    expect(createButton()).toBeDisabled();
  });
});
