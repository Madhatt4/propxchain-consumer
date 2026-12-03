import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import type { Transaction } from '@/types/transaction.types';

const JOIN_SUCCESS_DELAY_MS = 1500;

vi.mock('@/components/brand/Logo', () => ({ Logo: () => null }));
vi.mock('@/services/onboardingStatus', () => ({ markUserOnboarded: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/components/TransactionInvite', () => ({
  default: ({ onJoinSuccess }: { onJoinSuccess: (tx: Transaction) => void }) => (
    <button
      type="button"
      onClick={() => setTimeout(() => onJoinSuccess({ id: 'tx-1' } as Transaction), JOIN_SUCCESS_DELAY_MS)}
    >
      join
    </button>
  ),
}));

import { useAuthStore } from '@/stores/authStore';
import OnboardingJoinPage from '../OnboardingJoinPage';

function socialSignUpUser(): SupabaseUser {
  return { id: 'u-google', email: 'g@x.com', user_metadata: { full_name: 'Gee User' } } as unknown as SupabaseUser;
}

function renderJoinRoute(): void {
  render(
    <MemoryRouter initialEntries={['/onboarding/join']}>
      <Routes>
        <Route path="/onboarding/join" element={<OnboardingJoinPage />} />
        <Route path="/onboarding/role" element={<p>role picker</p>} />
        <Route path="/dashboard" element={<p>dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  useAuthStore.setState({
    isAuthenticated: true, principalId: 'principal-google', supabaseUser: socialSignUpUser(), selectedRole: 'buyer',
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OnboardingJoinPage after a delayed join success', () => {
  it('should land a buyer with no account role on the dashboard, not the role picker', () => {
    renderJoinRoute();

    fireEvent.click(screen.getByRole('button', { name: 'join' }));
    act(() => {
      vi.advanceTimersByTime(JOIN_SUCCESS_DELAY_MS);
    });

    expect(screen.getByText('dashboard')).toBeInTheDocument();
    expect(screen.queryByText('role picker')).not.toBeInTheDocument();
  });
});
