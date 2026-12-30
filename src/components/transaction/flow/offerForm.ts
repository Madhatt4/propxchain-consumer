// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { NewOffer } from '@/services/directOffer.service';

export interface OfferDraft {
  buyerName: string;
  buyerEmail: string;
  price: string;
}

export type OfferCheck = { ok: true; offer: NewOffer } | { ok: false; problem: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LINK = /[<>]|https?:|www\.|\//i;
const WHOLE_POUNDS = /^[1-9]\d{0,9}$/;
const MAX_NAME = 100;
const MAX_PRICE = 1_000_000_000;
const POUNDS = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });

export function inPounds(amount: number): string {
  return POUNDS.format(amount);
}

export function checkOffer(draft: OfferDraft): OfferCheck {
  const buyerName = draft.buyerName.trim();
  const buyerEmail = draft.buyerEmail.trim().toLowerCase();
  const price = draft.price.replace(/[£,\s]/g, '').replace(/\.00$/, '');
  if (!buyerName) return { ok: false, problem: 'Add your buyer’s name.' };
  if (buyerName.length > MAX_NAME || LINK.test(buyerName)) return { ok: false, problem: 'Check your buyer’s name.' };
  if (!EMAIL.test(buyerEmail)) return { ok: false, problem: 'Check your buyer’s email address.' };
  if (!WHOLE_POUNDS.test(price) || Number(price) > MAX_PRICE) return { ok: false, problem: 'Add the agreed price in whole pounds.' };
  return { ok: true, offer: { buyerName, buyerEmail, amount: Number(price) } };
}
