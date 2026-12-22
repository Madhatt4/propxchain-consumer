import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render as baseRender, screen } from '@testing-library/react';
import { CanisterFuel } from '../CanisterFuel';
import type { CanisterCycleInfo } from '../../../types/adminDashboard.types';

vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
const recorded = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock('../../../hooks/useCyclesHealth', () => ({ useCyclesHealth: () => ({ list: recorded.list }) }));

const render = (ui: JSX.Element): void => {
  baseRender(<MemoryRouter>{ui}</MemoryRouter>);
};

const T = 1_000_000_000_000n;
const canister = (name: string, cycles: bigint): CanisterCycleInfo => ({ name, canisterId: `${name}-id`, cycles, health: 'green' });

describe('CanisterFuel', () => {
  it('should show one orb per canister with its level, emptiest first', () => {
    render(<CanisterFuel isLoading={false} canisters={[canister('user_management', 3n * T), canister('frontend', T / 3n)]} />);
    const orbs = screen.getAllByRole('img', { name: /cycles$/ });
    expect(orbs).toHaveLength(2);
    expect(orbs[0]).toHaveAccessibleName('Frontend: 0.33T cycles');
    expect(orbs[1]).toHaveAccessibleName('User Management: 3.00T cycles');
  });

  it('should show the WSL top-up command only for a canister below the top-up line', () => {
    render(<CanisterFuel isLoading={false} canisters={[canister('user_management', 3n * T), canister('frontend', T / 3n)]} />);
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
    render(<CanisterFuel isLoading={false} canisters={[unreadable]} />);
    const orbs = screen.getAllByRole('img', { name: /cycles$/ });
    expect(orbs.map((d) => d.getAttribute('aria-label'))).toEqual(['Frontend: 0.33T cycles', 'Frontend Custom Domain: 3.04T cycles']);
    expect(screen.getAllByText(/Daily reading, 1 Dec/)).toHaveLength(2);
    expect(screen.getByText(/dfx ledger top-up u4idr/)).toBeInTheDocument();
    recorded.list = [];
  });

  it('should show the runway from the daily history and say the state in words', () => {
    recorded.list = [{ canisterName: 'user_management', canisterId: 'u', daysLeft: 26.4, burnRatePerDay: 0.06, history: [] }];
    render(<CanisterFuel isLoading={false} canisters={[canister('user_management', 3n * T)]} />);
    expect(screen.getByText('About 26 days left, using 0.060T a day')).toBeInTheDocument();
    expect(screen.getByText('Top up soon')).toBeInTheDocument();
    recorded.list = [];
  });

  it('should say when levels are still loading', () => {
    render(<CanisterFuel isLoading canisters={[]} />);
    expect(screen.getByText(/reading canister levels/i)).toBeInTheDocument();
  });
});
