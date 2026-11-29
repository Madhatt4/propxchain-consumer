// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

const MAX_CLEARED = 30;
const REFUSED = 'invalid';
const STEP_WORDS: Readonly<Record<string, string>> = {
  mos_sent: 'memorandum of sale sent',
  buyer_conveyancer_instructed: "buyer's conveyancer instructed",
  buyer_id_done: 'buyer ID and AML done',
  survey_done: 'valuation or survey done',
  enquiries_raised: 'enquiries raised',
  searches_ordered: 'searches ordered',
  searches_received: 'searches received',
  mortgage_applied: 'mortgage application submitted',
  mortgage_offer_issued: 'mortgage offer issued',
};

function field(metadata: string, key: string): string | null {
  const pair = metadata.split(';').find((part) => part.startsWith(`${key}=`));
  return pair ? pair.slice(key.length + 1) : null;
}

function buyersPhrase(count: string): { subject: string; verb: string } {
  const total = /^[1-9]\d*$/.test(count) ? Number(count) : 1;
  return total > 1 ? { subject: `the ${total} buyers`, verb: 'were' } : { subject: 'the buyer', verb: 'was' };
}

function capitalise(text: string): string {
  return text[0].toUpperCase() + text.slice(1);
}

const NOBODY_ON_IT = 'no buyer was on it at the time';
const NOBODY_LEADS: Readonly<Record<string, string>> = {
  buyer_cancelled: 'The buyer pulled out of the sale',
  seller_withdrew: 'The seller pulled out of the sale',
  other: 'The sale fell through',
};

export function buyersReleasedSentence([cause, count]: string[]): string {
  if (count === '0') return `${NOBODY_LEADS[cause] ?? 'The sale was reset'}; ${NOBODY_ON_IT}`;
  const { subject, verb } = buyersPhrase(count ?? '');
  if (cause === 'buyer_cancelled') return `${capitalise(subject)} pulled out of the sale and ${verb} removed from it`;
  if (cause === 'seller_withdrew') return `The seller pulled out of the sale; ${subject} ${verb} removed from it`;
  if (cause === 'other') return `The sale fell through; ${subject} ${verb} removed from it`;
  if (cause === 'platform_reset') return `PropXchain support reset the sale; ${subject} ${verb} removed from it`;
  return `${capitalise(subject)} ${verb} removed from the sale`;
}

export function clearedProgressSentence(metadata: string | null | undefined): string | null {
  if (!metadata) return null;
  const count = Math.min(Number(field(metadata, 'cleared') ?? '0') || 0, MAX_CLEARED);
  const steps: string[] = [];
  for (let position = 1; position <= count; position += 1) {
    const key = field(metadata, `cleared_${position}`);
    if (key && key !== REFUSED) steps.push(STEP_WORDS[key] ?? key.replace(/_/g, ' '));
  }
  return steps.length > 0 ? `Buyer's progress cleared: ${steps.join(', ')}` : null;
}
