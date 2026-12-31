// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useCallback, useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarCheck } from 'lucide-react';

import { describeSaleAgreedChange, fetchSaleAgreed, londonToday, saleAgreedDay, saveSaleAgreed, type SaleAgreed } from '@/services/saleAgreed.service';
import { logger } from '@/utils/logger';

const TEXT = 'text-sm text-stone-800 dark:text-slate-200';
const MUTED = 'text-xs text-stone-500 dark:text-slate-400';
const LINK = 'text-sm font-medium text-teal-700 underline disabled:opacity-50 dark:text-teal-300';
const INPUT = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const SAVE = 'rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';

interface SaleAgreedLineProps {
  transactionId: string;
  refreshKey?: number | string;
  className?: string;
}

interface SaleAgreedFormProps {
  transactionId: string;
  agreedOn: string | null;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

function SaleAgreedForm({ transactionId, agreedOn, onSaved, onCancel }: SaleAgreedFormProps): JSX.Element {
  const id = useId();
  const [draft, setDraft] = useState(agreedOn ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async (value: string | null): Promise<void> => {
    setIsSaving(true);
    setProblem(null);
    try {
      await saveSaleAgreed(transactionId, value);
      await onSaved();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Could not save the date');
      setIsSaving(false);
    }
  };
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (draft) void save(draft);
  };

  return (
    <form className="space-y-2" onSubmit={submit}>
      <label htmlFor={id} className={`block ${TEXT}`}>Sale agreed on</label>
      <div className="flex flex-wrap items-center gap-3">
        <input id={id} type="date" required max={londonToday()} className={INPUT} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" disabled={isSaving || !draft} className={SAVE}>{isSaving ? 'Saving…' : 'Save'}</button>
        {agreedOn && <button type="button" disabled={isSaving} className={LINK} onClick={() => void save(null)}>Remove date</button>}
        <button type="button" disabled={isSaving} className={LINK} onClick={onCancel}>Cancel</button>
      </div>
      <p className={MUTED}>Everyone on the deal sees this, and each change goes on the audit trail.</p>
      {problem && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{problem}</p>}
    </form>
  );
}

function lineOf({ agreedOn, enteredBy, canRecord, isSetByBuyer, isWaitingForBuyer, history }: SaleAgreed): [string, string] {
  if (agreedOn) return [`Sale agreed on ${saleAgreedDay(agreedOn)}`, isSetByBuyer ? 'Set when the buyer joined' : `Entered by ${enteredBy ?? 'someone on the deal'}`];
  if (canRecord) return ['When was the sale agreed?', 'Add the date the offer was accepted. Everyone on the deal will see it.'];
  if (history[0]?.isSetByBuyer) return ['No sale agreed date', 'Cleared when the buyer left. See the audit trail for the history.'];
  if (isWaitingForBuyer) return ['No sale agreed yet', 'This is set when your buyer joins.'];
  return ['No sale agreed date', 'The last entry was removed or replaced.'];
}

export function SaleAgreedLine({ transactionId, refreshKey, className = '' }: SaleAgreedLineProps): JSX.Element | null {
  const [sale, setSale] = useState<SaleAgreed | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSaleAgreed(transactionId)
      .then((loaded) => { if (active) setSale(loaded); })
      .catch((error: unknown) => logger.warn('Sale agreed date unavailable', error));
    return () => {
      active = false;
    };
  }, [transactionId, refreshKey]);

  const handleSaved = useCallback(async () => {
    try {
      setSale(await fetchSaleAgreed(transactionId));
    } catch (error) {
      setSale(null);
      logger.warn('Sale agreed date saved but not reloaded', error);
    }
    setIsEditing(false);
  }, [transactionId]);

  if (!sale || (!sale.agreedOn && !sale.canRecord && !sale.isWaitingForBuyer && sale.history.length === 0)) return null;
  const { agreedOn, canRecord, history } = sale;
  const [title, hint] = lineOf(sale);
  return (
    <section aria-label="Sale agreed" className={`rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60 ${className}`}>
      {isEditing ? (
        <SaleAgreedForm transactionId={transactionId} agreedOn={agreedOn} onSaved={handleSaved} onCancel={() => setIsEditing(false)} />
      ) : (
        <div className="flex items-start gap-3">
          <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden />
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className={`font-medium ${TEXT}`}>{title}</p>
            <p className={MUTED}>{hint}</p>
          </div>
          {canRecord && <button type="button" className={LINK} onClick={() => setIsEditing(true)}>{agreedOn ? 'Change' : 'Add date'}</button>}
        </div>
      )}
      {history.length > 1 && (
        <details className={`mt-2 pl-7 ${MUTED}`}>
          <summary className="cursor-pointer">Changes ({history.length})</summary>
          <ul className="mt-1 space-y-1">{history.map((change) => <li key={change.recordedAt}>{describeSaleAgreedChange(change)}</li>)}</ul>
        </details>
      )}
    </section>
  );
}
