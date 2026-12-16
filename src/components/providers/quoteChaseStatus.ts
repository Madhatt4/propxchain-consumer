// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2025 PropXchain Ltd

import type { ConveyancerQuote } from './types';

export const CALL_AFTER_WORKING_DAYS = 2;

export function workingDaysSince(fromIso: string, now: Date): number {
  const from = new Date(fromIso);
  if (Number.isNaN(from.getTime())) return 0;
  let count = 0;
  const d = new Date(from.getTime());
  for (;;) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day === 0 || day === 6) continue;
    if (d.getTime() > now.getTime()) return count;
    count += 1;
  }
}

function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/London' });
}

export function waitingText(quote: ConveyancerQuote, now: Date): string | null {
  if (quote.status === 'expired') {
    return quote.expiredAt ? `No reply. This request expired on ${longDate(quote.expiredAt)}.` : 'No reply. This request has expired.';
  }
  if (quote.status !== 'requested') return null;
  const days = workingDaysSince(quote.createdAt, now);
  const sent = days === 0 ? 'Sent today' : `Sent ${days} working day${days === 1 ? '' : 's'} ago`;
  const reminders = quote.remindersSent ?? 0;
  if (reminders >= 2) return `${sent}. We have sent the firm two reminders.`;
  if (reminders === 1) return `${sent}. We have sent the firm a reminder.`;
  return `${sent}.`;
}

export function showCallLine(quote: ConveyancerQuote, now: Date): boolean {
  if (!quote.conveyancerTelephone) return false;
  if (quote.status === 'expired') return true;
  return quote.status === 'requested' && workingDaysSince(quote.createdAt, now) >= CALL_AFTER_WORKING_DAYS;
}
