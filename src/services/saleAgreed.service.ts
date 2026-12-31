// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '@/lib/supabase';
import { recordDealAttestation } from '@/services/dealAttestation.service';

export interface SaleAgreed {
  agreedOn: string | null;
  enteredBy: string | null;
  canRecord: boolean;
  isSetByBuyer: boolean;
  isWaitingForBuyer: boolean;
  unanchored: string[];
  history: SaleAgreedChange[];
}

export interface SaleAgreedChange {
  action: 'entered' | 'corrected' | 'removed';
  agreedOn: string | null;
  enteredBy: string;
  isSetByBuyer: boolean;
  recordedAt: string;
}

const BUYER_JOINED = 'buyer_joined';
const WAITING = ['offer', 'no_buyer'];
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function enteredBy(role: unknown, firm: unknown): string | null {
  const name = typeof firm === 'string' && firm.trim() ? firm.trim() : null;
  if (role === 'seller') return 'the seller';
  if (role === 'seller_conveyancer') return name ? `${name}, the seller's conveyancer` : "the seller's conveyancer";
  if (role === 'estate_agent') return name ? `${name}, the estate agent` : 'the estate agent';
  return null;
}

function toHistory(value: unknown): SaleAgreedChange[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const { action } = r;
    if ((action !== 'entered' && action !== 'corrected' && action !== 'removed') || typeof r.recorded_at !== 'string') return [];
    return [{
      action,
      agreedOn: typeof r.agreed_on === 'string' && ISO_DAY.test(r.agreed_on) ? r.agreed_on : null,
      enteredBy: enteredBy(r.recorded_role, r.firm_name) ?? 'someone on the deal',
      isSetByBuyer: r.recorded_role === BUYER_JOINED,
      recordedAt: r.recorded_at,
    }];
  });
}

export function toSaleAgreed(data: unknown): SaleAgreed | null {
  const row: unknown = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  if (typeof r.can_record !== 'boolean') return null;
  const agreedOn = typeof r.agreed_on === 'string' && ISO_DAY.test(r.agreed_on) ? r.agreed_on : null;
  const history = toHistory(r.history);
  return {
    agreedOn,
    enteredBy: agreedOn ? enteredBy(r.recorded_role, r.firm_name) : null,
    canRecord: r.can_record,
    isSetByBuyer: history[0]?.isSetByBuyer === true,
    isWaitingForBuyer: !agreedOn && WAITING.includes(String(r.locked_by)),
    unanchored: Array.isArray(r.unanchored) ? r.unanchored.filter((id): id is string => typeof id === 'string') : [],
    history,
  };
}

export function saleAgreedDay(iso: string): string {
  return DAY.format(new Date(`${iso}T00:00:00Z`));
}

const CHANGE_LABELS: Readonly<Record<SaleAgreedChange['action'], string>> = { entered: 'Entered', corrected: 'Corrected', removed: 'Removed' };
const WHEN = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });

export function describeSaleAgreedChange(change: SaleAgreedChange): string {
  const day = change.agreedOn ? `: ${saleAgreedDay(change.agreedOn)}` : '';
  const when = WHEN.format(new Date(change.recordedAt));
  if (change.isSetByBuyer) return change.action === 'removed' ? `Cleared: the buyer left or the sale ended (${when})` : `Set when the buyer joined${day} (${when})`;
  return `${CHANGE_LABELS[change.action]} by ${change.enteredBy}${day} (${when})`;
}

export function londonToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function attestSaleAgreed(recordId: string): void {
  recordDealAttestation({ kind: 'sale_agreed', recordId });
}

export async function fetchSaleAgreed(transactionId: string): Promise<SaleAgreed | null> {
  const { data, error } = await supabase.rpc('sale_agreed_for_deal', { p_transaction_id: transactionId });
  if (error) throw new Error(`Could not load the sale agreed date: ${error.message}`);
  const sale = toSaleAgreed(data);
  sale?.unanchored.forEach(attestSaleAgreed);
  return sale;
}

export async function saveSaleAgreed(transactionId: string, agreedOn: string | null): Promise<void> {
  const { data, error } = await supabase.rpc('record_sale_agreed', { p_transaction_id: transactionId, p_agreed_on: agreedOn });
  if (error) throw new Error(error.message);
  if (typeof data === 'string') attestSaleAgreed(data);
}
