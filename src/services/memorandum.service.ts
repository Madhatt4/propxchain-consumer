// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '@/lib/supabase';

const FUNCTION = 'deal-memorandum';

export interface MemorandumParty {
  name: string;
  address: string | null;
  email: string | null;
  phone: string | null;
  isWithheld?: boolean;
}

export interface MemorandumConveyancer {
  firm: string | null;
  person: string;
  email: string | null;
  phone: string | null;
}

export interface MemorandumContent {
  agency: { name: string; negotiator: string | null; email: string | null } | null;
  property: { address: string; tenure: string | null; titleNumber: string | null; leaseYears: number | null; epc: string | null };
  price: number;
  deposit: number | null;
  sellers: MemorandumParty[];
  buyers: MemorandumParty[];
  sellerConveyancer: MemorandumConveyancer | null;
  buyerConveyancer: MemorandumConveyancer | null;
  sellerIsBuying: boolean | null;
  funding: string | null;
  position: string | null;
  conditions: string | null;
  notes: string | null;
  targetExchange: string | null;
  targetCompletion: string | null;
}

export interface MemorandumSignature {
  role: 'seller' | 'buyer';
  name: string;
  signedAt: string;
}

export interface OwnDetails {
  fullName: string | null;
  suggestedName?: string | null;
  address: string | null;
  phone: string | null;
  funding: string | null;
  position: string | null;
  isBuying: boolean | null;
  deposit: number | null;
}

export interface DealMemorandum {
  route: 'agency' | 'direct' | 'none';
  role: string;
  stage: 'none' | 'waiting' | 'ready' | 'issued';
  isExchanged: boolean;
  memorandumId: string | null;
  version: number | null;
  issuedAt: string | null;
  isOnLedger: boolean;
  content: MemorandumContent | null;
  signatures: MemorandumSignature[];
  canSend: boolean;
  canSign: boolean;
  signAs: string[];
  hasNewTerms: boolean;
  myDetails: OwnDetails | null;
}

export interface MemorandumTerms {
  notes: string;
  conditions: string;
  targetExchange: string;
  targetCompletion: string;
  tenure: string | null;
  leaseYears: number | null;
  epc: string | null;
}

interface InvokeError {
  context?: { json?: () => Promise<unknown> };
}

const TRY_AGAIN = 'That didn’t go through. Please try again in a minute.';
const REFUSALS: Readonly<Record<string, string>> = {
  forbidden: 'You’re not on this deal.',
  not_party: 'Only the seller and the buyer on this deal can do that.',
  not_seller: 'Only the seller can do that.',
  agency: 'Your estate agent sends the memorandum on this deal.',
  buyer_not_joined: 'This can go out once your buyer has joined.',
  exchanged: 'Contracts have been exchanged, so this can no longer change.',
  no_offer: 'There’s no accepted offer on this deal. Refresh the page to see where it’s up to.',
  busy: 'It was changed at the same moment. Refresh the page and try again.',
  unchanged: 'Nothing has changed since the last version, so there’s nothing to send.',
  superseded: 'This isn’t the latest version any more. Check the new one, then sign that.',
  already_signed: 'This version has already been signed. Refresh the page to see it.',
  nothing_to_sign: 'There’s nothing waiting to be signed. Refresh the page to see where it’s up to.',
  name_mismatch: 'Type your name exactly as it’s shown on the memorandum.',
  invalid: 'Check what you’ve typed and try again.',
  rate_limited: 'You’ve done that a lot in the last hour. Please try again later.',
};

async function refusalOf(error: InvokeError): Promise<string> {
  try {
    const body = (await error.context?.json?.()) as { error?: unknown } | undefined;
    return REFUSALS[String(body?.error)] ?? TRY_AGAIN;
  } catch {
    return TRY_AGAIN;
  }
}

async function call<T>(transactionId: string, action: string, fields: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(FUNCTION, { body: { action, transactionId, ...fields } });
  if (error) throw new Error(await refusalOf(error as InvokeError));
  if (!data) throw new Error(TRY_AGAIN);
  return data;
}

export const fetchMemorandum = (transactionId: string): Promise<DealMemorandum> => call(transactionId, 'view');
export const saveMemorandumDetails = (transactionId: string, details: OwnDetails): Promise<DealMemorandum> => {
  const { suggestedName: _unsent, ...fields } = details;
  return call(transactionId, 'save_details', fields);
};
export const sendMemorandum = (transactionId: string, terms: MemorandumTerms): Promise<DealMemorandum> => call(transactionId, 'send', { ...terms });
export const signMemorandum = (transactionId: string, memorandumId: string, name: string): Promise<DealMemorandum> => call(transactionId, 'sign', { memorandumId, name });
export const changeAgreedPrice = (transactionId: string, amount: number): Promise<DealMemorandum> => call(transactionId, 'change_price', { amount });

export async function remindToSign(transactionId: string): Promise<boolean> {
  return (await call<{ reminded?: boolean }>(transactionId, 'remind')).reminded === true;
}
