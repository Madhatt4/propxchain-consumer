// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { MemorandumContent } from '@/services/memorandum.service';

export const FUNDING: Readonly<Record<string, string>> = {
  mortgage_agreed: 'Mortgage, agreed in principle', mortgage_needed: 'Mortgage, not applied for yet', cash: 'Cash',
};
export const POSITION: Readonly<Record<string, string>> = {
  nothing_to_sell: 'No', sold_stc: 'Yes, and it’s under offer', on_market: 'Yes, and it’s for sale', not_on_market: 'Yes, and it’s not for sale yet',
};
export const TO_BE_CONFIRMED = 'To be confirmed';

const TENURE: Readonly<Record<string, string>> = {
  freehold: 'Freehold', leasehold: 'Leasehold', share_of_freehold: 'Share of freehold', shareOfFreehold: 'Share of freehold', commonhold: 'Commonhold',
};
const TENURE_CODE: Readonly<Record<string, string>> = { freehold: 'freehold', leasehold: 'leasehold', shareOfFreehold: 'share_of_freehold' };
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const POUNDS = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const WHOLE_POUNDS = /^\d{1,10}$/;
const MAX_POUNDS = 1_000_000_000;

export function pounds(amount: number): string {
  return POUNDS.format(amount);
}

export function readPounds(typed: string): number | null {
  const plain = typed.replace(/[£,\s]/g, '').replace(/\.00$/, '');
  return WHOLE_POUNDS.test(plain) && Number(plain) <= MAX_POUNDS ? Number(plain) : null;
}

export function tenureCode(tenure: string | null | undefined): string | null {
  return TENURE_CODE[tenure ?? ''] ?? null;
}

export function tenureLine(property: MemorandumContent['property']): string {
  const tenure = TENURE[property.tenure ?? ''];
  if (!tenure) return TO_BE_CONFIRMED;
  return property.leaseYears === null ? tenure : `${tenure}, ${property.leaseYears} years left`;
}

export function longDay(value: string): string {
  const isDay = DATE_ONLY.test(value);
  return new Date(isDay ? `${value}T00:00:00Z` : value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: isDay ? 'UTC' : 'Europe/London' });
}
