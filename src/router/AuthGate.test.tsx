// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2025 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

// ── mocks ─────────────────────────────────────────────────────────────────
const mockAuthState = {
  supabaseUser: { id: 'user-1', email_confirmed_at: new Date().toISOString(), user_metadata: { role: 'seller' } } as
    | { id: string; email_confirmed_at: string | null; user_metadata?: { role?: string } }
    | null,
  authMethod: 'supabase' as 'supabase' | 'ii' | null,
  isInitialized: true,
  isLoading: false,
};

vi.mock('../stores/authStore', () => ({
  useAuthStore: <T,>(selector: (s: typeof mockAuthState) => T): T =>
    selector(mockAuthState),
}));

// Admin status comes from the user_management canister via useIsAdmin.
const mockAdminState = { isAdmin: false, role: null as 'super' | 'regular' | null, isLoading: false };
vi.mock('../hooks/useIsAdmin', () => ({
  useIsAdmin: () => mockAdminState,
}));

// Portal kinds come from organisation memberships + sign-up role.
const mockKindsState = { kinds: [] as Array<'agent' | 'developer' | 'conveyancer'>, isLoading: false };
vi.mock('../components/navigation/usePortalSections', () => ({
  usePortalKindsQuery: () => mockKindsState,
}));

import AuthGate from './AuthGate';

// ── helpers ───────────────────────────────────────────────────────────────
const renderAt = (initialPath: string = '/post-login', portalPath?: string) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: initialPath, state: portalPath ? { portalPath } : null }]}>
      <Routes>
        <Route path="/post-login" element={<AuthGate />} />
        <Route path="/dashboard" element={<div data-testid="at-dashboard" />} />
        <Route path="/verify" element={<div data-testid="at-verify" />} />
        <Route path="/profile-setup" element={<div data-testid="at-profile-setup" />} />
        <Route path="/login" element={<div data-testid="at-login" />} />
        <Route path="/pro/estate-agent/listings" element={<div data-testid="at-agent-listings" />} />
        <Route path="/pro/conveyancer" element={<div data-testid="at-conveyancer" />} />
      </Routes>
    </MemoryRouter>,
  );

const resetMocks = (): void => {
  mockAuthState.supabaseUser = {
    id: 'user-1',
    email_confirmed_at: new Date().toISOString(),
    user_metadata: { role: 'seller' },
  };
  mockAuthState.authMethod = 'supabase';
  mockAuthState.isInitialized = true;
  mockAuthState.isLoading = false;
  mockAdminState.isAdmin = false;
  mockAdminState.role = null;
  mockAdminState.isLoading = false;
  mockKindsState.kinds = [];
  mockKindsState.isLoading = false;
};

// ── tests ─────────────────────────────────────────────────────────────────
describe('<AuthGate>', () => {
  beforeEach(() => {
    resetMocks();
  });

  it('renders a spinner while auth is still loading', () => {
    mockAuthState.isLoading = true;
    const { container } = renderAt();
    expect(container.querySelector('.animate-spin')).toBeTruthy();
    expect(screen.queryByTestId('at-dashboard')).toBeNull();
  });

  it('navigates a verified user to the shared /dashboard', async () => {
    renderAt();
    await waitFor(() => {
      expect(screen.getByTestId('at-dashboard')).toBeInTheDocument();
    });
  });

  it('navigates an Internet Identity user to /dashboard even with no Supabase session', async () => {
    // II users authenticate canister-side only — no supabaseUser, so the
    // decideRoute path would otherwise bounce them to /login.
    mockAuthState.authMethod = 'ii';
    mockAuthState.supabaseUser = null;
    renderAt();
    await waitFor(() => {
      expect(screen.getByTestId('at-dashboard')).toBeInTheDocument();
    });
  });

  it('sends a conveyancer to the conveyancer workspace', async () => {
    mockKindsState.kinds = ['conveyancer'];
    renderAt();
    await waitFor(() => {
      expect(screen.getByTestId('at-conveyancer')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('at-dashboard')).toBeNull();
  });

  it('should hold on the spinner until the memberships answer arrives', () => {
    mockKindsState.isLoading = true;
    const { container } = renderAt();
    expect(container.querySelector('.animate-spin')).toBeTruthy();
    expect(screen.queryByTestId('at-dashboard')).toBeNull();
  });

  it('sends an unverified email to /verify', async () => {
    mockAuthState.supabaseUser = { id: 'user-1', email_confirmed_at: null };
    renderAt();
    await waitFor(() => {
      expect(screen.getByTestId('at-verify')).toBeInTheDocument();
    });
  });

  it('sends a user with no role and no firm to /profile-setup', async () => {
    mockAuthState.supabaseUser = { id: 'user-1', email_confirmed_at: new Date().toISOString() };
    renderAt();
    await waitFor(() => {
      expect(screen.getByTestId('at-profile-setup')).toBeInTheDocument();
    });
  });

  it('sends a conveyancer with no role to the conveyancer workspace', async () => {
    mockAuthState.supabaseUser = { id: 'user-1', email_confirmed_at: new Date().toISOString() };
    mockKindsState.kinds = ['conveyancer'];
    renderAt();
    await waitFor(() => {
      expect(screen.getByTestId('at-conveyancer')).toBeInTheDocument();
    });
  });

  it('should send a canister admin to /dashboard even with an unverified email', async () => {
    // Arrange
    mockAuthState.supabaseUser = { id: 'user-1', email_confirmed_at: null };
    mockAdminState.isAdmin = true;
    mockAdminState.role = 'super';

    // Act
    renderAt();

    // Assert
    await waitFor(() => {
      expect(screen.getByTestId('at-dashboard')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('at-verify')).toBeNull();
  });

  it('should hold on the spinner until the canister admin answer arrives', () => {
    // Arrange: an unverified user whose admin status is still loading must not
    // be routed to /verify before we know whether they are an admin.
    mockAuthState.supabaseUser = { id: 'user-1', email_confirmed_at: null };
    mockAdminState.isLoading = true;

    // Act
    const { container } = renderAt();

    // Assert
    expect(container.querySelector('.animate-spin')).toBeTruthy();
    expect(screen.queryByTestId('at-verify')).toBeNull();
    expect(screen.queryByTestId('at-dashboard')).toBeNull();
  });

  it('should open the portal page asked for when the account belongs to that portal', async () => {
    mockKindsState.kinds = ['agent'];
    renderAt('/post-login', '/pro/estate-agent/listings');
    expect(await screen.findByTestId('at-agent-listings')).toBeInTheDocument();
  });

  it('should open the portal page for an admin', async () => {
    mockAdminState.isAdmin = true;
    renderAt('/post-login', '/pro/estate-agent/listings');
    expect(await screen.findByTestId('at-agent-listings')).toBeInTheDocument();
  });

  it('should send a seller who asked for the agent portal to their own dashboard', async () => {
    renderAt('/post-login', '/pro/estate-agent/listings');
    expect(await screen.findByTestId('at-dashboard')).toBeInTheDocument();
  });

  it('sends a signed-out visitor to /login', async () => {
    mockAuthState.supabaseUser = null;
    renderAt();
    await waitFor(() => {
      expect(screen.getByTestId('at-login')).toBeInTheDocument();
    });
  });
});
