// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';
import { ArrowRight, Check, Clock } from 'lucide-react';

import { isTransactionStatus, type TransactionStatus } from '@/types/transactionStatus';

import { TransactionCardMenu } from './TransactionCardMenu';

import type { RemoveAction } from '@/lib/dealRemoval';
import type { PropertyListing } from '@/types/listing.types';

type StatusTone = 'active' | 'waiting' | 'complete' | 'neutral';
type MoveRole = 'buyer' | 'seller';

const TONE_BY_STATUS: Record<TransactionStatus, StatusTone> = {
  active: 'active',
  exchanged: 'active',
  completion_initiated: 'waiting',
  blockchain_completed: 'complete',
  land_registry_registered: 'complete',
};

const getStatusTone = (status: string): StatusTone => (isTransactionStatus(status) ? TONE_BY_STATUS[status] : 'neutral');

const TONE_STYLES: Record<StatusTone, { pill: string; bar: string }> = {
  active: {
    pill: 'bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300',
    bar: 'bg-teal-600 dark:bg-teal-400',
  },
  waiting: {
    pill: 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    bar: 'bg-amber-600 dark:bg-amber-400',
  },
  complete: {
    pill: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    bar: 'bg-emerald-600 dark:bg-emerald-400',
  },
  neutral: {
    pill: 'bg-stone-200 text-stone-600 dark:bg-slate-700 dark:text-slate-300',
    bar: 'bg-stone-400 dark:bg-slate-500',
  },
};

const ROLE_CHIP: Record<MoveRole, string> = { seller: 'Selling', buyer: 'Buying' };
const OPEN_LABEL: Record<MoveRole, string> = { seller: 'Open this sale', buyer: 'Open this purchase' };

interface TransactionListCardProps {
  id: string;
  address: string;
  amount: number;
  status: string;
  statusLabel: string;
  progress: number;
  role: MoveRole;
  createdDate: string;
  modeLabel: string;
  typeLabel: string;
  listing: PropertyListing | null;
  onOpen: () => void;
  onEdit: () => void;
  onViewAsConveyancer?: () => void;
  removeAction: RemoveAction;
  onRemove: () => void;
}

const StatusPill: React.FC<{ tone: StatusTone; label: string }> = ({ tone, label }) => (
  <span className={`inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold ${TONE_STYLES[tone].pill}`}>
    {tone === 'waiting' && <Clock size={11} strokeWidth={2.5} />}
    {tone === 'complete' && <Check size={11} strokeWidth={3} />}
    {(tone === 'active' || tone === 'neutral') && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    {label}
  </span>
);

const MovePhoto: React.FC<{ listing: PropertyListing | null; address: string; role: MoveRole }> = ({ listing, address, role }) => {
  const leadImage = listing?.images?.[0]?.url;
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[var(--bg-section)]">
      {leadImage ? (
        <img src={leadImage} alt={address} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-2 text-center">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">No listing photos</span>
        </div>
      )}
      <span className="absolute left-2.5 top-2.5 rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
        {ROLE_CHIP[role]}
      </span>
    </div>
  );
};

export const TransactionListCard: React.FC<TransactionListCardProps> = ({
  id,
  address,
  amount,
  status,
  statusLabel,
  progress,
  role,
  createdDate,
  modeLabel,
  typeLabel,
  listing,
  onOpen,
  onEdit,
  onViewAsConveyancer,
  removeAction,
  onRemove,
}) => {
  const tone = getStatusTone(status);

  return (
    <article
      onClick={onOpen}
      className="flex cursor-pointer flex-col gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-3 shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition-transform duration-300 ease-out hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <MovePhoto listing={listing} address={address} role={role} />

      <div className="flex min-w-0 flex-col gap-3 px-1.5">
        <div className="flex items-start justify-between gap-2.5">
          <h3 className="m-0 text-base font-semibold leading-[1.35] text-[var(--text-main)]">{address || 'Property Address'}</h3>
          <StatusPill tone={tone} label={statusLabel} />
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-mono text-xl font-medium tabular-nums text-[var(--text-main)]">£{amount.toLocaleString()}</span>
          {listing && listing.bedrooms > 0 && (
            <span className="text-xs text-[var(--text-muted)]">
              {listing.bedrooms} bed{listing.bathrooms > 0 ? ` · ${listing.bathrooms} bath` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border-light)]"
          >
            <div className={`h-full rounded-full transition-[width] duration-300 ease-out ${TONE_STYLES[tone].bar}`} style={{ width: `${progress}%` }} />
          </div>
          <span className="shrink-0 font-mono text-[11px] text-[var(--text-secondary)]">{progress}%</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-1.5">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border-none bg-[#0D9488] px-4 text-sm font-semibold text-white transition-colors duration-200 ease-out hover:bg-[#0F766E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          {OPEN_LABEL[role]}
          <ArrowRight size={16} strokeWidth={2} aria-hidden />
        </button>
        <div className="flex min-w-0 items-center gap-1">
          <span className="hidden font-mono text-[11px] text-[var(--text-muted)] sm:inline">Started {createdDate}</span>
          <TransactionCardMenu
            id={id}
            modeLabel={modeLabel}
            typeLabel={typeLabel}
            onEdit={onEdit}
            onViewAsConveyancer={onViewAsConveyancer}
            removeAction={removeAction}
            onRemove={onRemove}
          />
        </div>
      </div>
    </article>
  );
};

export default TransactionListCard;
