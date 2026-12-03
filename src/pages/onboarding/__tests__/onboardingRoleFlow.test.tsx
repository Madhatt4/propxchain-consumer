import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});
vi.mock('@/components/brand/Logo', () => ({ Logo: () => null }));
vi.mock('@/components/brand/Wordmark', () => ({ Wordmark: () => null }));

const mockUpdateUser = vi.fn();
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { updateUser: (args: unknown) => mockUpdateUser(args) } },
}));

import { useAuthStore } from '@/stores/authStore';
import { LEGACY_ROLE_STORAGE_KEYS } from '@/utils/legacyOnboardingKeys';
import RoleSelectionPage from '../RoleSelectionPage';
import OnboardingKycPage from '../OnboardingKycPage';

function socialSignUpUser(): SupabaseUser {
  return { id: 'u-new', email: 'new@x.com', user_metadata: { full_name: 'New User' } } as unknown as SupabaseUser;
}

async function completeKyc(): Promise<void> {
  render(<MemoryRouter><OnboardingKycPage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'New User' } });
  fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '07700 900000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mockUpdateUser.mockResolvedValue({ error: null });
  useAuthStore.setState({
    isAuthenticated: true, principalId: 'principal-new', supabaseUser: socialSignUpUser(), selectedRole: null,
  });
});

describe('onboarding role selection before the role is saved', () => {
  it('should hold the chosen role in the auth store, not in browser storage', () => {
    render(<MemoryRouter><RoleSelectionPage /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: /get started as buyer/i }));

    expect(useAuthStore.getState().selectedRole).toBe('buyer');
    expect(mockNavigate).toHaveBeenCalledWith('/onboarding/profile');
    for (const key of LEGACY_ROLE_STORAGE_KEYS) expect(localStorage.getItem(key)).toBeNull();
  });

  it('should send a buyer from the details step to the invite-code page', async () => {
    render(<MemoryRouter><RoleSelectionPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /get started as buyer/i }));
    mockNavigate.mockClear();

    await completeKyc();

    expect(mockNavigate).toHaveBeenCalledWith('/onboarding/join');
  });

  it('should send a seller from the details step to start a transaction', async () => {
    render(<MemoryRouter><RoleSelectionPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /get started as seller/i }));
    mockNavigate.mockClear();

    await completeKyc();

    expect(mockNavigate).toHaveBeenCalledWith('/start-transaction');
  });

  it('should use the account role on the details step when none was chosen this session', async () => {
    useAuthStore.setState({
      supabaseUser: { id: 'u-s', email: 's@x.com', user_metadata: { role: 'seller' } } as unknown as SupabaseUser,
    });

    await completeKyc();

    expect(mockNavigate).toHaveBeenCalledWith('/start-transaction');
  });

  it('should forget the chosen role when the user signs out', async () => {
    useAuthStore.getState().selectRole('seller');
    useAuthStore.setState({ authMethod: null });

    await useAuthStore.getState().logout();

    expect(useAuthStore.getState().selectedRole).toBeNull();
  });
});
