// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mockNavigate, mockLogout, mockIsNativeApp, mockToast } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockLogout: vi.fn(),
  mockIsNativeApp: vi.fn(),
  mockToast: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ toggleTheme: vi.fn(), isDark: false }),
}));

vi.mock('@/lib/native', () => ({ isNativeApp: () => mockIsNativeApp() }));

vi.mock('@/hooks/use-toast', () => ({ toast: (arg: unknown) => mockToast(arg) }));

const authState = vi.hoisted(() => ({ authMethod: 'supabase' }));

vi.mock('@/stores/authStore', () => {
  const state = { supabaseUser: null, userProfile: { name: 'Marc Hatton' }, principalId: 'aaaaa-aa', get authMethod(): string { return authState.authMethod; }, logout: mockLogout };
  const useAuthStore = (selector: (s: typeof state) => unknown): unknown => selector(state);
  useAuthStore.getState = (): typeof state => state;
  return { useAuthStore };
});

import { AppTopBar } from '../AppTopBar';

function openMenu(): void {
  render(
    <MemoryRouter>
      <AppTopBar title="My transactions" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: /profile menu/i }));
}

function chooseSignOutAllDevices(): void {
  openMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: /sign out of all devices/i }));
}

describe('AppTopBar sign out of all devices', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsNativeApp.mockReturnValue(false);
    mockLogout.mockResolvedValue(true);
    authState.authMethod = 'supabase';
  });

  it('should hide the sign out of all devices item for an Internet Identity sign-in', () => {
    authState.authMethod = 'ii';

    openMenu();

    expect(screen.queryByRole('menuitem', { name: /sign out of all devices/i })).toBeNull();
  });

  it('should show the sign out of all devices item in the desktop account menu', () => {
    openMenu();

    expect(screen.getByRole('menuitem', { name: /sign out of all devices/i })).toBeInTheDocument();
  });

  it('should hide the sign out of all devices item in the native app', () => {
    mockIsNativeApp.mockReturnValue(true);

    openMenu();

    expect(screen.queryByRole('menuitem', { name: /sign out of all devices/i })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /log out/i })).toBeInTheDocument();
  });

  it('should ask for confirmation before signing anything out', () => {
    chooseSignOutAllDevices();

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      "Sign out of all devices?This signs you out on this computer and on every phone and browser where you're signed in.",
    );
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it('should do nothing when the confirmation is cancelled', async () => {
    chooseSignOutAllDevices();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(mockLogout).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('should run the all-devices sign-out and go to the login page when confirmed', async () => {
    chooseSignOutAllDevices();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out of all devices' }));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/login'));
    expect(mockLogout).toHaveBeenCalledWith({ allDevices: true });
    expect(mockToast).not.toHaveBeenCalled();
  });

  it('should tell the user when the other devices could not be signed out', async () => {
    mockLogout.mockResolvedValue(false);
    chooseSignOutAllDevices();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out of all devices' }));

    await waitFor(() => expect(mockToast).toHaveBeenCalledTimes(1));
    expect(mockNavigate).toHaveBeenCalledWith('/login');
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'destructive', title: 'Could not sign out your other devices' }),
    );
  });

  it('should keep the ordinary Log out to this device only', async () => {
    openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: /^log out$/i }));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/login'));
    expect(mockLogout).toHaveBeenCalledWith();
  });
});
