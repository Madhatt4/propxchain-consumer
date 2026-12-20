// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useState, type ReactElement } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import NextStepCard from '@/components/common/NextStepCard';
import { cn } from '@/lib/utils';

import { MovePropertyPanel } from './MovePropertyPanel';
import { MoveRouteStrip } from './MoveRouteStrip';

export interface RouteMove {
  id: string;
  address: string;
  role: 'buyer' | 'seller';
  postcode?: string;
}

const ROLE_LABEL: Record<RouteMove['role'], string> = { seller: 'Selling', buyer: 'Buying' };

function AddYourProperty(): ReactElement {
  const navigate = useNavigate();
  return (
    <section className="flex flex-col items-start gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5" data-testid="route-empty">
      <h2 className="m-0 text-lg font-semibold text-[var(--text-main)]">Your move starts here</h2>
      <p className="m-0 text-sm text-[var(--text-secondary)]">Add your property and we will show you the route and the one thing to do next.</p>
      <button
        type="button"
        onClick={() => navigate('/start-transaction')}
        className="inline-flex h-11 items-center gap-2 rounded-lg border-none bg-[#0D9488] px-[18px] text-sm font-medium text-white hover:bg-[#0F766E]"
      >
        <Plus size={18} strokeWidth={2} /> Add your property
      </button>
    </section>
  );
}

function MoveTabs({ moves, activeId, onSelect }: { moves: RouteMove[]; activeId: string; onSelect: (id: string) => void }): ReactElement {
  return (
    <div role="tablist" aria-label="Your moves" className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
      {moves.map((move) => (
        <button
          key={move.id}
          type="button"
          role="tab"
          aria-selected={move.id === activeId}
          onClick={() => onSelect(move.id)}
          className={cn(
            'inline-flex h-9 max-w-[16rem] shrink-0 items-center gap-2 rounded-full border px-3 text-[13px] transition-colors',
            move.id === activeId
              ? 'border-transparent bg-[var(--text-main)] text-[var(--bg-card)]'
              : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-main)]',
          )}
        >
          <span className="shrink-0 font-medium">{ROLE_LABEL[move.role]}</span>
          <span className="truncate">{move.address}</span>
        </button>
      ))}
    </div>
  );
}

export function DashboardRoute({ moves }: { moves: RouteMove[] }): ReactElement {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (moves.length === 0) return <AddYourProperty />;
  const active = moves.find((move) => move.id === selectedId) ?? moves[0];
  return (
    <section aria-label="Your route" className="flex flex-col gap-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5" data-testid="dashboard-route">
      {moves.length > 1 && <MoveTabs moves={moves} activeId={active.id} onSelect={setSelectedId} />}
      <MoveRouteStrip key={active.id} txId={active.id} />
      <MovePropertyPanel key={`property-${active.id}`} txId={active.id} address={active.address} postcode={active.postcode ?? ''} />
      <div>
        <h2 className="m-0 mb-2 text-base font-semibold text-[var(--text-main)]">One thing to do today</h2>
        <NextStepCard
          key={active.id}
          txId={active.id}
          variant="compact"
          dismissible={false}
          onAction={() => navigate(`/transaction/${active.id}/flow`)}
        />
      </div>
    </section>
  );
}
