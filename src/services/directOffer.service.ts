// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '@/lib/supabase';
import { logger } from '@/utils/logger';

const DIRECT_OFFER_FUNCTION = 'direct-offer';

export interface AcceptedOffer {
  buyerName: string;
  buyerEmail: string;
  amount: number;
}

export type SaleRunner = 'seller' | 'others' | 'unknown' | 'nobody';

export interface DirectSale {
  runBy: SaleRunner;
  offer: AcceptedOffer | null;
  hasBuyerJoined: boolean;
}

export interface NewOffer {
  buyerName: string;
  buyerEmail: string;
  amount: number;
}

export interface OfferOutcome {
  hasBuyerJoined: boolean;
  isInvited: boolean;
  isPriceRecorded: boolean;
  isPlaceTaken: boolean;
}

type DirectOfferRequest =
  | ({ action: 'accept'; transactionId: string } & NewOffer)
  | { action: 'resend' | 'withdraw' | 'end' | 'left'; transactionId: string };

interface FunctionsInvokeError {
  message: string;
  context?: { json?: () => Promise<unknown> };
}

const TRY_AGAIN = 'That didn’t go through. Please try again in a minute.';
const REFUSALS: Readonly<Record<string, string>> = {
  not_seller: 'Only the seller on this deal can do that.',
  agency: 'Your estate agent accepts offers on this deal.',
  plot: 'New-build plots are sold by reservation, so offers aren’t accepted here.',
  exchanged: 'Contracts have been exchanged, so this can no longer change.',
  already_on_deal: 'That email address already belongs to someone else on this deal. Check your buyer’s email address.',
  already_accepted: 'You’ve already accepted an offer on this deal. Refresh the page to see it.',
  different_buyer: 'A different buyer is already on this deal. Remove them first, or use their email address.',
  buyer_joined: 'Your buyer has already joined. Refresh the page to see it.',
  none: 'There’s no accepted offer on this deal. Refresh the page to see where it’s up to.',
  invalid: 'Check your buyer’s name, email address and the price.',
  rate_limited: 'You’ve sent a lot of invites in the last hour. Please try again later.',
};

async function refusalOf(error: FunctionsInvokeError): Promise<string> {
  try {
    const body = (await error.context?.json?.()) as { error?: unknown } | undefined;
    return REFUSALS[String(body?.error)] ?? TRY_AGAIN;
  } catch {
    return TRY_AGAIN;
  }
}

async function send(request: DirectOfferRequest): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.functions.invoke<Record<string, unknown>>(DIRECT_OFFER_FUNCTION, { body: request });
  if (error) throw new Error(await refusalOf(error as FunctionsInvokeError));
  return data ?? {};
}

function toOutcome(data: Record<string, unknown>): OfferOutcome {
  return { hasBuyerJoined: data.buyerJoined === true, isInvited: data.invited === true, isPriceRecorded: data.priceRecorded === true, isPlaceTaken: data.placeTaken === true };
}

const NOT_RUN_HERE: DirectSale = { runBy: 'nobody', offer: null, hasBuyerJoined: false };

export function toDirectSale(data: unknown): DirectSale {
  const row: unknown = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return NOT_RUN_HERE;
  const r = row as Record<string, unknown>;
  if (r.answer === 'agency' || r.answer === 'plot') return { ...NOT_RUN_HERE, runBy: 'others' };
  if (r.answer === 'not_seller') return { ...NOT_RUN_HERE, runBy: 'unknown' };
  if (r.answer !== 'ok') return NOT_RUN_HERE;
  const offer = typeof r.buyer_email !== 'string' ? null : { buyerName: String(r.buyer_name ?? ''), buyerEmail: r.buyer_email, amount: Number(r.amount) };
  return { runBy: 'seller', offer, hasBuyerJoined: r.buyer_joined === true };
}

export async function fetchDirectSale(transactionId: string): Promise<DirectSale> {
  const { data, error } = await supabase.rpc('direct_offer_for_deal', { p_transaction_id: transactionId });
  if (error) throw new Error(`Could not load the offer: ${error.message}`);
  return toDirectSale(data);
}

export async function acceptDirectOffer(transactionId: string, offer: NewOffer): Promise<OfferOutcome> {
  return toOutcome(await send({ action: 'accept', transactionId, ...offer }));
}

export async function resendOfferInvite(transactionId: string): Promise<OfferOutcome> {
  return toOutcome(await send({ action: 'resend', transactionId }));
}

export async function withdrawDirectOffer(transactionId: string): Promise<void> {
  await send({ action: 'withdraw', transactionId });
}

export async function endDirectSale(transactionId: string): Promise<void> {
  await send({ action: 'end', transactionId });
}

export async function tidyAfterBuyerLeft(transactionId: string): Promise<void> {
  const request: DirectOfferRequest = { action: 'left', transactionId };
  await send(request).catch(() => send(request)).catch((error: unknown) => logger.warn('[directOffer] the buyer left but the sale was not cleared', error));
}
