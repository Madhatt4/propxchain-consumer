import React from 'react';

import { toast } from '@/hooks/use-toast';
import { formatCanisterName } from './CanistersTableDialogs';
import {
  GAUGE_CENTRE, GAUGE_RADIUS, arcPath, emptiestFirst, formatBalance, gaugeBand, gaugeFraction, pointOnDial, readingFrom,
  type GaugeBand, type GaugeReading,
} from './canisterGauge';
import type { CanisterCycleInfo } from '../../types/adminDashboard.types';

const TICK_COUNT = 10;
const BAND_COLOUR: Record<GaugeBand, string> = {
  red: '#DC2626',
  amber: '#D97706',
  green: '#16A34A',
  unknown: '#9CA3AF',
};

function Ticks(): JSX.Element {
  return (
    <g stroke="#9CA3AF" strokeWidth={1}>
      {Array.from({ length: TICK_COUNT + 1 }, (_, i) => {
        const outer = pointOnDial(i / TICK_COUNT, GAUGE_RADIUS - 4);
        const inner = pointOnDial(i / TICK_COUNT, GAUGE_RADIUS - 11);
        return <line key={i} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} />;
      })}
    </g>
  );
}

function Dial({ reading }: { reading: GaugeReading }): JSX.Element {
  const fraction = gaugeFraction(reading.balanceT);
  const band = gaugeBand(reading.balanceT);
  const tip = pointOnDial(fraction, GAUGE_RADIUS - 14);
  const label = formatCanisterName(reading.name);
  const copyId = (): void => {
    void navigator.clipboard.writeText(reading.canisterId);
    toast({ description: `${label} canister ID copied` });
  };
  return (
    <button
      type="button"
      onClick={copyId}
      title={`${reading.canisterId} (click to copy)`}
      aria-label={`${label}: ${formatBalance(reading.balanceT)} cycles`}
      className="flex flex-col items-center rounded-lg p-2 text-center hover:bg-muted/40"
    >
      <svg viewBox="0 0 120 68" className="w-full max-w-[160px]" aria-hidden="true">
        <path d={arcPath(1, GAUGE_RADIUS)} fill="none" stroke="#374151" strokeWidth={10} strokeLinecap="round" />
        <path d={arcPath(1, GAUGE_RADIUS - 7)} fill="none" stroke="#F3F4F6" strokeWidth={6} />
        {fraction > 0 && (
          <path d={arcPath(fraction, GAUGE_RADIUS - 7)} fill="none" stroke={BAND_COLOUR[band]} strokeWidth={6} />
        )}
        <Ticks />
        <line x1={GAUGE_CENTRE.x} y1={GAUGE_CENTRE.y} x2={tip.x} y2={tip.y} stroke="#111827" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={GAUGE_CENTRE.x} cy={GAUGE_CENTRE.y} r={4} fill="#111827" />
      </svg>
      <span className="mt-1 font-mono text-sm font-semibold" style={{ color: BAND_COLOUR[band] }}>
        {formatBalance(reading.balanceT)}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </button>
  );
}

export interface CanisterDialsProps {
  canisters: CanisterCycleInfo[];
  isLoading: boolean;
}

export const CanisterDials: React.FC<CanisterDialsProps> = ({ canisters, isLoading }) => {
  if (isLoading && canisters.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Reading canister levels…</p>;
  }
  if (canisters.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No canister levels available.</p>;
  }
  return (
    <section aria-label="Canister cycle levels" className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">Canister levels</h2>
        <p className="text-xs text-muted-foreground">Full dial = 5T cycles · red below 1T · amber below 2T</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
        {emptiestFirst(canisters.map(readingFrom)).map((reading) => (
          <Dial key={reading.name} reading={reading} />
        ))}
      </div>
    </section>
  );
};

export default CanisterDials;
