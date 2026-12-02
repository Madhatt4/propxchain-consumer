import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CanisterDials } from '../CanisterDials';
import type { CanisterCycleInfo } from '../../../types/adminDashboard.types';

vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));

const T = 1_000_000_000_000n;
const canister = (name: string, cycles: bigint): CanisterCycleInfo => ({ name, canisterId: `${name}-id`, cycles, health: 'green' });

describe('CanisterDials', () => {
  it('should show one dial per canister with its level, emptiest first', () => {
    render(<CanisterDials isLoading={false} canisters={[canister('user_management', 3n * T), canister('frontend', T / 3n)]} />);
    const dials = screen.getAllByRole('button', { name: /cycles$/ });
    expect(dials).toHaveLength(2);
    expect(dials[0]).toHaveAccessibleName('Frontend: 0.33T cycles');
    expect(dials[1]).toHaveAccessibleName('User Management: 3.00T cycles');
  });

  it('should show the WSL top-up command only under a dial below the top-up line', () => {
    render(<CanisterDials isLoading={false} canisters={[canister('user_management', 3n * T), canister('frontend', T / 3n)]} />);
    expect(screen.getAllByTestId('top-up-line')).toHaveLength(2);
    const commands = screen.getAllByText(/dfx ledger top-up/);
    expect(commands).toHaveLength(1);
    expect(commands[0]).toHaveTextContent('dfx ledger top-up frontend-id --amount 1.5 --network ic');
  });

  it('should say when levels are still loading', () => {
    render(<CanisterDials isLoading canisters={[]} />);
    expect(screen.getByText(/reading canister levels/i)).toBeInTheDocument();
  });
});
