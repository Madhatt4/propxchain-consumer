import React from "react";

import { toast } from "@/hooks/use-toast";
import { useCyclesHealth } from "../../hooks/useCyclesHealth";
import { formatCanisterName } from "./CanistersTableDialogs";
import {
  GAUGE_CENTRE,
  GAUGE_FULL_SCALE_T,
  GAUGE_RADIUS,
  TOP_UP_LINE_T,
  arcPath,
  emptiestFirst,
  formatBalance,
  gaugeBand,
  gaugeFraction,
  needsTopUp,
  pointOnDial,
  mergeReadings,
  topUpCommand,
  type GaugeBand,
  type GaugeReading,
} from "./canisterGauge";
import type { CanisterCycleInfo } from "../../types/adminDashboard.types";

const TICK_COUNT = 10;
const BAND_COLOUR: Record<GaugeBand, string> = {
  red: "#DC2626",
  amber: "#D97706",
  green: "#16A34A",
  unknown: "#9CA3AF",
};

function Ticks(): JSX.Element {
  return (
    <g stroke="#9CA3AF" strokeWidth={1}>
      {Array.from({ length: TICK_COUNT + 1 }, (_, i) => {
        const outer = pointOnDial(i / TICK_COUNT, GAUGE_RADIUS - 4);
        const inner = pointOnDial(i / TICK_COUNT, GAUGE_RADIUS - 11);
        return (
          <line key={i} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} />
        );
      })}
    </g>
  );
}

function TopUpLine(): JSX.Element {
  const fraction = TOP_UP_LINE_T / GAUGE_FULL_SCALE_T;
  const outer = pointOnDial(fraction, GAUGE_RADIUS + 6);
  const inner = pointOnDial(fraction, GAUGE_RADIUS - 16);
  return (
    <line
      x1={outer.x}
      y1={outer.y}
      x2={inner.x}
      y2={inner.y}
      stroke="#DC2626"
      strokeWidth={2.5}
      data-testid="top-up-line"
    />
  );
}

function TopUpCommand({ canisterId }: { canisterId: string }): JSX.Element {
  const command = topUpCommand(canisterId);
  const copy = (): void => {
    void navigator.clipboard.writeText(command);
    toast({ description: "Top-up command copied. Run it in WSL." });
  };
  return (
    <div className="mt-1 w-full rounded border border-red-300 bg-red-50 p-1.5 text-left dark:border-red-800 dark:bg-red-950/30">
      <p className="mb-1 text-[10px] font-semibold text-red-700 dark:text-red-300">
        Below the top-up line. In WSL:
      </p>
      <code className="block break-all font-mono text-[10px] leading-snug">
        {command}
      </code>
      <button
        type="button"
        onClick={copy}
        className="mt-1 text-[10px] font-medium text-red-700 underline dark:text-red-300"
      >
        Copy command
      </button>
    </div>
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
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={copyId}
        title={`${reading.canisterId} (click to copy)`}
        aria-label={`${label}: ${formatBalance(reading.balanceT)} cycles`}
        className="flex flex-col items-center rounded-lg p-2 text-center hover:bg-muted/40"
      >
        <svg
          viewBox="0 0 120 68"
          className="w-full max-w-[160px]"
          aria-hidden="true"
        >
          <path
            d={arcPath(1, GAUGE_RADIUS)}
            fill="none"
            stroke="#374151"
            strokeWidth={10}
            strokeLinecap="round"
          />
          <path
            d={arcPath(1, GAUGE_RADIUS - 7)}
            fill="none"
            stroke="#F3F4F6"
            strokeWidth={6}
          />
          {fraction > 0 && (
            <path
              d={arcPath(fraction, GAUGE_RADIUS - 7)}
              fill="none"
              stroke={BAND_COLOUR[band]}
              strokeWidth={6}
            />
          )}
          <Ticks />
          <TopUpLine />
          <line
            x1={GAUGE_CENTRE.x}
            y1={GAUGE_CENTRE.y}
            x2={tip.x}
            y2={tip.y}
            stroke="#111827"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <circle
            cx={GAUGE_CENTRE.x}
            cy={GAUGE_CENTRE.y}
            r={4}
            fill="#111827"
          />
        </svg>
        <span
          className="mt-1 font-mono text-sm font-semibold"
          style={{ color: BAND_COLOUR[band] }}
        >
          {formatBalance(reading.balanceT)}
        </span>
        <span className="text-xs text-muted-foreground">{label}</span>
        {reading.asOf && (
          <span className="text-[10px] text-muted-foreground">
            Daily reading, {reading.asOf.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </span>
        )}
      </button>
      {needsTopUp(reading.balanceT) && (
        <TopUpCommand canisterId={reading.canisterId} />
      )}
    </div>
  );
}

export interface CanisterDialsProps {
  canisters: CanisterCycleInfo[];
  isLoading: boolean;
}

export const CanisterDials: React.FC<CanisterDialsProps> = ({
  canisters,
  isLoading,
}) => {
  const { list: recorded } = useCyclesHealth();
  const readings = mergeReadings(canisters, recorded);
  if (isLoading && readings.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Reading canister levels…
      </p>
    );
  }
  if (readings.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No canister levels available.
      </p>
    );
  }
  return (
    <section
      aria-label="Canister cycle levels"
      className="rounded-lg border border-border bg-card p-4"
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">Canister levels</h2>
        <p className="text-xs text-muted-foreground">
          Full dial = 5T cycles · red mark = top-up line (1T) · amber below 2T
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
        {emptiestFirst(readings).map((reading) => (
          <Dial key={reading.name} reading={reading} />
        ))}
      </div>
    </section>
  );
};

export default CanisterDials;
