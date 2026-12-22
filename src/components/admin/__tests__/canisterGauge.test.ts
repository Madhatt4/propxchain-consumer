import { describe, it, expect } from 'vitest';
import { emptiestFirst, formatBalance, fuelState, gaugeFraction, readingFrom, topUpCommand } from '../canisterGauge';
import type { CanisterCycleInfo } from '../../../types/adminDashboard.types';

const T = 1_000_000_000_000n;

describe('canister gauge', () => {
  it('should fill the orb in proportion up to 5T and stop at the end', () => {
    expect(gaugeFraction(2.5)).toBe(0.5);
    expect(gaugeFraction(9)).toBe(1);
    expect(gaugeFraction(0)).toBe(0);
    expect(gaugeFraction(null)).toBe(0);
  });

  it('should need a top-up now below 1T and soon below 2T', () => {
    expect(fuelState(0.99, null)).toBe('critical');
    expect(fuelState(1, null)).toBe('warning');
    expect(fuelState(1.99, null)).toBe('warning');
    expect(fuelState(2, null)).toBe('ok');
    expect(fuelState(null, null)).toBe('unknown');
  });

  it('should warn on a short runway even when the balance looks healthy', () => {
    expect(fuelState(4, 7)).toBe('critical');
    expect(fuelState(4, 30)).toBe('warning');
    expect(fuelState(4, 31)).toBe('ok');
  });

  it('should read cycles as T and an unreadable canister as unknown', () => {
    const ok = { name: 'frontend', canisterId: 'u4idr', cycles: 5n * T + 100_000_000_000n, health: 'green' } as CanisterCycleInfo;
    const bad = { name: 'x', canisterId: 'y', cycles: 0n, health: 'unknown', error: 'not a controller' } as CanisterCycleInfo;
    expect(formatBalance(readingFrom(ok).balanceT)).toBe('5.10T');
    expect(formatBalance(readingFrom(bad).balanceT)).toBe('Unknown');
  });

  it('should build the WSL top-up command', () => {
    expect(topUpCommand('u4idr')).toBe('dfx ledger top-up u4idr --amount 1.5 --network ic');
  });

  it('should list unknown first, then the emptiest', () => {
    const order = emptiestFirst([
      { name: 'b', canisterId: '', balanceT: 3 },
      { name: 'a', canisterId: '', balanceT: 0.3 },
      { name: 'c', canisterId: '', balanceT: null },
    ]).map((r) => r.name);
    expect(order).toEqual(['c', 'a', 'b']);
  });
});
