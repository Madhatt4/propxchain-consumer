import type { CanisterCycleInfo } from '../../types/adminDashboard.types';
import type { CanisterHealth } from '../../services/cyclesHealth';

export const GAUGE_FULL_SCALE_T = 5;
const AMBER_BELOW_T = 2;
const CYCLES_PER_T = 1_000_000_000_000;

export interface GaugeReading {
  name: string;
  canisterId: string;
  balanceT: number | null;
  asOf?: Date;
}

export function readingFrom(canister: CanisterCycleInfo): GaugeReading {
  return {
    name: canister.name,
    canisterId: canister.canisterId,
    balanceT: canister.error ? null : Number(canister.cycles) / CYCLES_PER_T,
  };
}

function latestRecorded(health: CanisterHealth): GaugeReading | null {
  const last = health.history[health.history.length - 1];
  if (!last) return null;
  return { name: health.canisterName, canisterId: health.canisterId, balanceT: last.balanceT, asOf: last.measuredAt };
}

export function mergeReadings(canisters: CanisterCycleInfo[], recorded: CanisterHealth[]): GaugeReading[] {
  const recordedByName = new Map(recorded.map((h) => [h.canisterName, h]));
  const live = canisters.map((c) => {
    const reading = readingFrom(c);
    const fallback = recordedByName.get(c.name);
    return reading.balanceT === null && fallback ? latestRecorded(fallback) ?? reading : reading;
  });
  const liveNames = new Set(canisters.map((c) => c.name));
  const recordedOnly = recorded
    .filter((h) => !liveNames.has(h.canisterName))
    .map(latestRecorded)
    .filter((r): r is GaugeReading => r !== null);
  return [...live, ...recordedOnly];
}

export function gaugeFraction(balanceT: number | null): number {
  if (balanceT === null || balanceT <= 0) return 0;
  return Math.min(balanceT / GAUGE_FULL_SCALE_T, 1);
}

export const TOP_UP_LINE_T = 1;
export const TOP_UP_ICP = 1.5;

const DAYS_LEFT_CRITICAL = 7;
const DAYS_LEFT_WARNING = 30;

export type FuelState = 'critical' | 'warning' | 'ok' | 'unknown';

export function fuelState(balanceT: number | null, daysLeft: number | null): FuelState {
  if (balanceT === null) return 'unknown';
  if (balanceT < TOP_UP_LINE_T || (daysLeft !== null && daysLeft <= DAYS_LEFT_CRITICAL)) return 'critical';
  if (balanceT < AMBER_BELOW_T || (daysLeft !== null && daysLeft <= DAYS_LEFT_WARNING)) return 'warning';
  return 'ok';
}

export function topUpCommand(canisterId: string): string {
  return `dfx ledger top-up ${canisterId} --amount ${TOP_UP_ICP} --network ic`;
}

export function formatBalance(balanceT: number | null): string {
  return balanceT === null ? 'Unknown' : `${balanceT.toFixed(2)}T`;
}

export function emptiestFirst(readings: GaugeReading[]): GaugeReading[] {
  const rank = (r: GaugeReading): number => (r.balanceT === null ? -1 : r.balanceT);
  return [...readings].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
