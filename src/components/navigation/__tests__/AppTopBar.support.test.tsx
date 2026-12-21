// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * The bar carries no row of nav icons: the side menu does that job. Pages
 * without a side menu (inside a transaction) reach Help & Support and the
 * rest of the app from the avatar menu.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ toggleTheme: vi.fn(), isDark: false }),
}));

vi.mock('@/stores/authStore', () => {
  const state = { supabaseUser: null, userProfile: { name: 'Marc Hatton' }, principalId: 'aaaaa-aa', logout: vi.fn() };
  const useAuthStore = (selector: (s: typeof state) => unknown): unknown => selector(state);
  useAuthStore.getState = (): typeof state => state;
  return { useAuthStore };
});

import { AppTopBar } from '../AppTopBar';

describe('AppTopBar help and support entry', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    render(
      <MemoryRouter>
        <AppTopBar title="My transactions" />
      </MemoryRouter>,
    );
  });

  it('should not repeat the app sections as icon buttons in the bar', () => {
    expect(screen.queryByRole('button', { name: 'Help & Support' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Messages' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Toggle theme' })).not.toBeInTheDocument();
  });

  it('should list Help & Support and the app sections in the avatar menu when there is no side menu', () => {
    fireEvent.click(screen.getByRole('button', { name: /profile menu/i }));
    expect(screen.getByRole('menuitem', { name: 'Wallet' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Help & Support' }));
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard/support');
  });
});
