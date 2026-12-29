// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '@/lib/supabase';

const ENQUIRY_FN = 'estate-agent-enquiry';
const TOO_MANY_REQUESTS = 429;
const CONFLICT = 409;
const LONDON = 'Europe/London';
export const SLOT_TAKEN_MESSAGE = 'Someone has just picked that time. Please pick another.';

export interface ViewingRequestInput {
  slug: string;
  name: string;
  email: string;
  phone: string;
  preferredTimes: string;
  message: string;
  marketingConsent: boolean;
  website: string;
  slotStartsAt: string;
  turnstileToken?: string;
}

export interface SlotDay {
  day: string;
  times: Array<{ value: string; label: string }>;
}

export type ViewingRequestErrors = Partial<Record<'name' | 'email' | 'phone', string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+() -]{6,30}$/;

export function validateViewingRequest(input: Pick<ViewingRequestInput, 'name' | 'email' | 'phone'>): ViewingRequestErrors {
  const errors: ViewingRequestErrors = {};
  if (input.name.trim() === '') errors.name = 'Enter your name';
  if (!EMAIL_PATTERN.test(input.email.trim())) errors.email = 'Enter your email address';
  if (input.phone.trim() !== '' && !PHONE_PATTERN.test(input.phone.trim())) errors.phone = 'Enter a phone number, or leave this blank';
  return errors;
}

export async function sendViewingRequest(input: ViewingRequestInput): Promise<void> {
  const { turnstileToken, ...fields } = input;
  const body = turnstileToken ? { ...fields, turnstileToken } : fields;
  const { data, error } = await supabase.functions.invoke<{ ok?: boolean }>(ENQUIRY_FN, { body });
  if (!error && data?.ok) return;
  const status = (error as { context?: { status?: number } } | null)?.context?.status ?? 0;
  if (status === TOO_MANY_REQUESTS) throw new Error('Too many requests have been sent. Please try again in an hour.');
  if (status === CONFLICT) throw new Error(SLOT_TAKEN_MESSAGE);
  throw new Error('Your request could not be sent. Please try again.');
}

export async function fetchViewingSlots(slug: string): Promise<string[]> {
  const { data, error } = await supabase.functions.invoke<{ slots?: unknown }>(ENQUIRY_FN, { body: { action: 'slots', slug } });
  if (error || !Array.isArray(data?.slots)) return [];
  return data.slots.filter((slot): slot is string => typeof slot === 'string' && !Number.isNaN(new Date(slot).getTime()));
}

const DAY = new Intl.DateTimeFormat('en-GB', { timeZone: LONDON, weekday: 'long', day: 'numeric', month: 'long' });
const TIME = new Intl.DateTimeFormat('en-GB', { timeZone: LONDON, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function slotLabel(slot: string): string {
  return `${DAY.format(new Date(slot))} at ${TIME.format(new Date(slot))}`;
}

export function slotsByDay(slots: readonly string[]): SlotDay[] {
  const days: SlotDay[] = [];
  for (const slot of slots) {
    const day = DAY.format(new Date(slot));
    const last = days[days.length - 1];
    const time = { value: slot, label: TIME.format(new Date(slot)) };
    if (last?.day === day) last.times.push(time);
    else days.push({ day, times: [time] });
  }
  return days;
}
