// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { FAQ_GROUPS } from '@/pages/marketing/faqData';

export const LANDING_FAQ_QUESTIONS: readonly string[] = [
  'Is PropXchain really free?',
  'Is PropXchain a conveyancer or a law firm?',
  'How long does a transaction take?',
  'Is my data safe? What actually goes on the blockchain?',
  'Can I use PropXchain from Claude, ChatGPT or another AI assistant?',
];

export function landingFaqItems(): { q: string; a: string }[] {
  const all = FAQ_GROUPS.flatMap((group) => group.items);
  return LANDING_FAQ_QUESTIONS.map((question) => {
    const item = all.find((candidate) => candidate.q === question);
    if (!item) throw new Error(`Landing FAQ question missing from faqData: ${question}`);
    return { q: item.q, a: item.a };
  });
}
