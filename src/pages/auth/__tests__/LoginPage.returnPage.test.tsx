// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const form = vi.hoisted(() => ({ onSuccess: (): void => undefined }));
vi.mock('../../../components/auth/LoginForm', () => ({
  default: ({ onSuccess }: { onSuccess: () => void }) => { form.onSuccess = onSuccess; return <p>sign in form</p>; },
}));

import ProtectedRoute from '../../../components/auth/ProtectedRoute';
import { useAuthStore } from '../../../stores/authStore';
import { storePendingInviteUrl } from '../../../utils/pendingInviteUrl';
import LoginPage from '../LoginPage';

const signIn = (id: string): void => { useAuthStore.setState({ isAuthenticated: true, isInitialized: true, isLoading: false, authMethod: 'supabase', supabaseUser: { id } as never, principalId: `principal-${id}` }); };
const signOut = (): void => { useAuthStore.setState({ isAuthenticated: false, isInitialized: true, isLoading: false, authMethod: null, supabaseUser: null, principalId: null }); };

function openDeal(): void {
  render(
    <MemoryRouter initialEntries={['/transaction/tx-1/flow']}>
      <Routes>
        <Route path="/transaction/tx-1/flow" element={<ProtectedRoute><p>the deal</p></ProtectedRoute>} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/post-login" element={<p>own start page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('where sign-in lands', () => {
  beforeEach(() => { localStorage.clear(); signOut(); });

  it('should send a different person to their own start page, not the last person\'s', async () => {
    signIn('agent');
    openDeal();
    act(signOut);
    expect(await screen.findByText('sign in form')).toBeInTheDocument();
    act(() => signIn('seller'));
    expect(await screen.findByText('own start page')).toBeInTheDocument();
  });

  it('should take the same person back to the page they were on', async () => {
    signIn('agent');
    openDeal();
    act(signOut);
    expect(await screen.findByText('sign in form')).toBeInTheDocument();
    act(() => signIn('agent'));
    expect(await screen.findByText('the deal')).toBeInTheDocument();
  });

  it('should stay on the invite when the form reports success after the page has already moved on', async () => {
    storePendingInviteUrl('/join/TX-ABCD-1234?role=buyer&side=buyer');
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/join/:code" element={<p>the invite</p>} />
          <Route path="/post-login" element={<p>own start page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    act(() => signIn('buyer'));
    expect(await screen.findByText('the invite')).toBeInTheDocument();
    act(() => form.onSuccess());
    expect(screen.getByText('the invite')).toBeInTheDocument();
  });

  it('should let the start page decide about a members-only portal', async () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: { pathname: '/pro/estate-agent' } } }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/post-login" element={<p>own start page</p>} />
          <Route path="/pro/estate-agent" element={<p>agent portal</p>} />
        </Routes>
      </MemoryRouter>,
    );
    act(() => signIn('seller'));
    expect(await screen.findByText('own start page')).toBeInTheDocument();
  });

  it('should open the page a signed-out visitor followed a link to', async () => {
    openDeal();
    expect(await screen.findByText('sign in form')).toBeInTheDocument();
    act(() => signIn('seller'));
    expect(await screen.findByText('the deal')).toBeInTheDocument();
  });
});
