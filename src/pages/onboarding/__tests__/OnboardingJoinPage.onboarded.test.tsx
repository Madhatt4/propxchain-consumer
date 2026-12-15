// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Transaction } from '@/types/transaction.types';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});
vi.mock('@/components/brand/Logo', () => ({ Logo: () => null }));
vi.mock('@/stores/authStore', () => ({ usePrincipalId: () => 'principal-test' }));

let mockRole: string | null = 'buyer';
const mockClearSelectedRole = vi.fn();
vi.mock('@/stores/userRole', () => ({
  useUserRole: () => mockRole,
  useClearSelectedRole: () => mockClearSelectedRole,
}));

const mockMarkOnboarded = vi.fn().mockResolvedValue(undefined);
vi.mock('@/services/onboardingStatus', () => ({ markUserOnboarded: () => mockMarkOnboarded() }));

vi.mock('@/components/TransactionInvite', () => ({
  default: ({ onJoinSuccess }: { onJoinSuccess: (tx: Transaction) => void }) => (
    <button type="button" onClick={() => onJoinSuccess({ id: 'tx-1' } as Transaction)}>join</button>
  ),
}));

import OnboardingJoinPage from '../OnboardingJoinPage';

function renderAtJoin(): void {
  render(
    <MemoryRouter initialEntries={['/onboarding/join']}>
      <Routes>
        <Route path="/onboarding/join" element={<OnboardingJoinPage />} />
        <Route path="/onboarding/role" element={<p>role selection</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRole = 'buyer';
});

describe('OnboardingJoinPage', () => {
  it('should mark the user onboarded on their account when they join a transaction', () => {
    render(<MemoryRouter><OnboardingJoinPage /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'join' }));

    expect(mockMarkOnboarded).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('should clear the role chosen this session once the buyer has joined', () => {
    render(<MemoryRouter><OnboardingJoinPage /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'join' }));

    expect(mockClearSelectedRole).toHaveBeenCalledTimes(1);
  });

  it('should send a non-buyer back to role selection', () => {
    mockRole = 'seller';

    renderAtJoin();

    expect(screen.getByText('role selection')).toBeInTheDocument();
  });

  it('should send a user with no role yet back to role selection', () => {
    mockRole = null;

    renderAtJoin();

    expect(screen.getByText('role selection')).toBeInTheDocument();
  });
});
