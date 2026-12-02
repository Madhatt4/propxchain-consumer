import { describe, it, expect } from 'vitest';
import { needsTopUp, topUpCommand, arcPath, emptiestFirst, formatBalance, gaugeBand, gaugeFraction, pointOnDial, readingFrom } from '../canisterGauge';
import type { CanisterCycleInfo } from '../../../types/adminDashboard.types';

const T = 1_000_000_000_000n;

describe('canister gauge', () => {
  it('should fill the dial in proportion up to 5T and stop at the end', () => {
    expect(gaugeFraction(2.5)).toBe(0.5);
    expect(gaugeFraction(9)).toBe(1);
    expect(gaugeFraction(0)).toBe(0);
    expect(gaugeFraction(null)).toBe(0);
  });

  it('should colour red below 1T, amber below 2T and green from 2T', () => {
    expect(gaugeBand(0.33)).toBe('red');
    expect(gaugeBand(1)).toBe('amber');
    expect(gaugeBand(1.99)).toBe('amber');
    expect(gaugeBand(2)).toBe('green');
    expect(gaugeBand(null)).toBe('unknown');
  });

  it('should put empty on the left, half at the top and full on the right', () => {
    expect(pointOnDial(0, 10)).toEqual({ x: 50, y: 60 });
    const top = pointOnDial(0.5, 10);
    expect(top.x).toBeCloseTo(60);
    expect(top.y).toBeCloseTo(50);
    expect(pointOnDial(1, 10).x).toBeCloseTo(70);
  });

  it('should draw the filled arc from the left end to the level', () => {
    expect(arcPath(1, 10)).toBe('M 50.00 60.00 A 10 10 0 0 1 70.00 60.00');
  });

  it('should read cycles as T and an unreadable canister as unknown', () => {
    const ok = { name: 'frontend', canisterId: 'u4idr', cycles: 5n * T + 100_000_000_000n, health: 'green' } as CanisterCycleInfo;
    const bad = { name: 'x', canisterId: 'y', cycles: 0n, health: 'unknown', error: 'not a controller' } as CanisterCycleInfo;
    expect(formatBalance(readingFrom(ok).balanceT)).toBe('5.10T');
    expect(formatBalance(readingFrom(bad).balanceT)).toBe('Unknown');
  });

  it('should need a top-up only below the 1T line', () => {
    expect(needsTopUp(0.99)).toBe(true);
    expect(needsTopUp(1)).toBe(false);
    expect(needsTopUp(null)).toBe(false);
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
