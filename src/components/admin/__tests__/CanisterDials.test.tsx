import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CanisterDials } from '../CanisterDials';
import type { CanisterCycleInfo } from '../../../types/adminDashboard.types';

vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
const recorded = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock('../../../hooks/useCyclesHealth', () => ({ useCyclesHealth: () => ({ list: recorded.list }) }));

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

  it('should fall back to the daily reading for a website canister the browser cannot read', () => {
    recorded.list = [
      { canisterName: 'frontend', canisterId: 'u4idr', history: [{ measuredAt: new Date('2026-12-01T14:11:00Z'), balanceCycles: 0, balanceT: 0.33 }] },
      { canisterName: 'frontend_custom_domain', canisterId: 'lzpic', history: [{ measuredAt: new Date('2026-12-01T14:11:00Z'), balanceCycles: 0, balanceT: 3.04 }] },
    ];
    const unreadable = { name: 'frontend', canisterId: 'u4idr', cycles: 0n, health: 'unknown', error: 'not a controller' } as CanisterCycleInfo;
    render(<CanisterDials isLoading={false} canisters={[unreadable]} />);
    const dials = screen.getAllByRole('button', { name: /cycles$/ });
    expect(dials.map((d) => d.getAttribute('aria-label'))).toEqual(['Frontend: 0.33T cycles', 'Frontend Custom Domain: 3.04T cycles']);
    expect(screen.getAllByText(/Daily reading, 1 Dec/)).toHaveLength(2);
    expect(screen.getByText(/dfx ledger top-up u4idr/)).toBeInTheDocument();
    recorded.list = [];
  });

  it('should say when levels are still loading', () => {
    render(<CanisterDials isLoading canisters={[]} />);
    expect(screen.getByText(/reading canister levels/i)).toBeInTheDocument();
  });
});
