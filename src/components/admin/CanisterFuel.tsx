// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { AlertTriangle, CheckCircle2, CircleAlert, CircleHelp, Copy, type LucideIcon } from 'lucide-react';

import { toast } from '@/hooks/use-toast';
import { useCyclesHealth } from '../../hooks/useCyclesHealth';
import type { CanisterCycleInfo } from '../../types/adminDashboard.types';
import { formatCanisterName } from './CanistersTableDialogs';
import {
  GAUGE_FULL_SCALE_T,
  TOP_UP_LINE_T,
  emptiestFirst,
  formatBalance,
  fuelState,
  gaugeFraction,
  mergeReadings,
  topUpCommand,
  type FuelState,
  type GaugeReading,
} from './canisterGauge';
import { Panel, PanelNote } from './overview/charts';
import './canister-fuel.css';

const STATE: Record<FuelState, { label: string; Icon: LucideIcon }> = {
  critical: { label: 'Top up now', Icon: CircleAlert },
  warning: { label: 'Top up soon', Icon: AlertTriangle },
  ok: { label: 'Healthy', Icon: CheckCircle2 },
  unknown: { label: 'No reading', Icon: CircleHelp },
};

const WAVE = 'M0 6 Q 12.5 0 25 6 T 50 6 T 75 6 T 100 6 T 125 6 T 150 6 T 175 6 T 200 6 V 12 H 0 Z';

function copy(text: string, message: string): void {
  void navigator.clipboard.writeText(text);
  toast({ description: message });
}

function Orb({ reading, label }: { reading: GaugeReading; label: string }): JSX.Element {
  const level = gaugeFraction(reading.balanceT) * 100;
  return (
    <div role="img" aria-label={`${label}: ${formatBalance(reading.balanceT)} cycles`} className="fuel-orb">
      {level > 0 && (
        <div className="fuel-liquid" style={{ height: `${level}%` }}>
          <svg viewBox="0 0 200 12" preserveAspectRatio="none" className="fuel-wave fuel-wave--back">
            <path d={WAVE} />
          </svg>
          <svg viewBox="0 0 200 12" preserveAspectRatio="none" className="fuel-wave">
            <path d={WAVE} />
          </svg>
        </div>
      )}
      <span className="fuel-line" style={{ bottom: `${(TOP_UP_LINE_T / GAUGE_FULL_SCALE_T) * 100}%` }} data-testid="top-up-line" />
      <span className="fuel-shine" />
    </div>
  );
}

function TopUp({ canisterId }: { canisterId: string }): JSX.Element {
  const command = topUpCommand(canisterId);
  return (
    <div className="mt-3 w-full border-t border-[var(--border-color)] pt-3 text-left">
      <p className="text-xs text-[var(--text-secondary)]">Run this in WSL:</p>
      <code className="mt-1 block break-all font-mono text-xs leading-snug text-[var(--text-main)]">{command}</code>
      <button
        type="button"
        onClick={() => copy(command, 'Top-up command copied. Run it in WSL.')}
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--px-primary)] px-2 text-sm font-medium text-[var(--gx-on-primary,#fff)]"
      >
        <Copy className="hidden h-4 w-4 sm:block" aria-hidden="true" />
        Copy command
      </button>
    </div>
  );
}

function FuelCard({ reading, daysLeft, burnPerDay }: { reading: GaugeReading; daysLeft: number | null; burnPerDay: number | null }): JSX.Element {
  const label = formatCanisterName(reading.name);
  const state = fuelState(reading.balanceT, daysLeft);
  const { label: stateLabel, Icon } = STATE[state];
  return (
    <li className={`fuel-card fuel-card--${state}`}>
      <Orb reading={reading} label={label} />
      <h3 className="mt-3 text-sm font-medium text-[var(--text-main)]">{label}</h3>
      <p className="text-2xl font-semibold text-[var(--text-main)]">{formatBalance(reading.balanceT)}</p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-main)]">
        <Icon className="fuel-icon h-4 w-4" aria-hidden="true" />
        {stateLabel}
      </p>
      <p className="mt-2 min-h-8 text-xs text-[var(--text-secondary)]">
        {daysLeft !== null && burnPerDay !== null && `About ${Math.floor(daysLeft)} days left, using ${burnPerDay.toFixed(3)}T a day`}
        {reading.asOf && <span className="block">Daily reading, {reading.asOf.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>}
      </p>
      <button
        type="button"
        onClick={() => copy(reading.canisterId, `${label} canister ID copied`)}
        aria-label={`Copy ${label} canister ID`}
        className="mt-auto inline-flex min-h-11 items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-main)]"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        Copy ID
      </button>
      {state === 'critical' && <TopUp canisterId={reading.canisterId} />}
    </li>
  );
}

export interface CanisterFuelProps {
  canisters: CanisterCycleInfo[];
  isLoading: boolean;
}

export function CanisterFuel({ canisters, isLoading }: CanisterFuelProps): JSX.Element {
  const { list: recorded } = useCyclesHealth();
  const readings = emptiestFirst(mergeReadings(canisters, recorded));
  const history = new Map(recorded.map((health) => [health.canisterName, health]));
  return (
    <Panel title="Canister fuel" source={`Cycles left, emptiest first. A full orb is ${GAUGE_FULL_SCALE_T}T or more. Dashed line: top up below ${TOP_UP_LINE_T}T`}>
      {readings.length === 0 ? (
        <PanelNote>{isLoading ? 'Reading canister levels…' : 'No canister levels available.'}</PanelNote>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {readings.map((reading) => (
            <FuelCard
              key={reading.name}
              reading={reading}
              daysLeft={history.get(reading.name)?.daysLeft ?? null}
              burnPerDay={history.get(reading.name)?.burnRatePerDay ?? null}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}
