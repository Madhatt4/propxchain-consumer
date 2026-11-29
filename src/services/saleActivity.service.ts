// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '../lib/supabase';

const LOAD_FAILED = 'Viewings and offers could not be loaded. Try again.';

export interface SellerViewing {
  startsAt: string;
  durationMinutes: number;
  viewingType: string;
  status: string;
  viewer: string | null;
  feedback: string | null;
  feedbackReleasedAt: string | null;
}

export interface SellerOffer {
  amount: number;
  receivedAt: string;
  status: string;
  buyer: string | null;
  funding: string | null;
  position: string | null;
}

export type SaleActivity =
  | { outcome: 'ok'; agency: string; viewings: SellerViewing[]; offers: SellerOffer[] }
  | { outcome: 'no_agent' }
  | { outcome: 'forbidden' };

interface SellerViewReply {
  outcome?: string;
  agency?: string | null;
  viewings?: SellerViewing[] | null;
  offers?: Array<Omit<SellerOffer, 'amount'> & { amount: number | string }> | null;
}

export async function loadSaleActivity(transactionId: string): Promise<SaleActivity> {
  const { data, error } = await supabase.rpc('estate_agent_seller_view', { p_transaction_id: transactionId });
  const reply = (data ?? {}) as SellerViewReply;
  if (error) throw new Error(LOAD_FAILED);
  if (reply.outcome === 'no_agent' || reply.outcome === 'forbidden') return { outcome: reply.outcome };
  if (reply.outcome !== 'ok') throw new Error(LOAD_FAILED);
  const offers = (reply.offers ?? []).map((offer) => ({ ...offer, amount: Number(offer.amount) }));
  if (offers.some((offer) => !Number.isFinite(offer.amount))) throw new Error(LOAD_FAILED);
  return { outcome: 'ok', agency: reply.agency ?? '', viewings: reply.viewings ?? [], offers };
}
