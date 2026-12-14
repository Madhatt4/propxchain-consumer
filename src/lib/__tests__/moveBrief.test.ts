// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { moveBriefOf } from '../moveBrief';

import type { NextStepRecommendation } from '@/services/next-step.service';

const step = (extra: Partial<NextStepRecommendation> = {}): NextStepRecommendation => ({
  blocker: 'no_solicitor',
  blockerLabel: 'Solicitor not yet assigned',
  why: 'Contract drafting cannot proceed without a solicitor.',
  urgency: 'soon',
  partial: false,
  options: [{ action: 'browse_conveyancer_panel', displayLabel: 'Browse the conveyancer panel', whyThis: 'Firms ready to quote' }],
  ...extra,
});
const UP_TO_DATE = step({ blocker: 'none', blockerLabel: "You're up to date", why: '', options: [] });

describe('moveBriefOf', () => {
  it('should say what is holding each side up, sale first', () => {
    const brief = moveBriefOf({ sale: step(), purchase: step({ blockerLabel: 'Searches not ordered', why: '' }) });

    expect(brief.lines).toEqual([
      { home: 'sale', text: 'Solicitor not yet assigned. Contract drafting cannot proceed without a solicitor.' },
      { home: 'purchase', text: 'Searches not ordered.' },
    ]);
  });

  it('should say a side with no blocker is not held up and give it no tasks', () => {
    const brief = moveBriefOf({ sale: UP_TO_DATE, purchase: UP_TO_DATE });

    expect(brief.lines.map((line) => line.text)).toEqual(['Nothing is holding this side up.', 'Nothing is holding this side up.']);
    expect(brief.tasks).toEqual([]);
    expect(brief.isEverySideChecked).toBe(true);
  });

  it('should say so when a side could not be read, and keep the other side', () => {
    const brief = moveBriefOf({ sale: null, purchase: step() });

    expect(brief.lines[0]).toEqual({ home: 'sale', text: 'We could not check this side just now.' });
    expect(brief.tasks.map((task) => task.home)).toEqual(['purchase']);
    expect(brief.isEverySideChecked).toBe(false);
  });

  it('should put both sides in one list with the most urgent first', () => {
    const brief = moveBriefOf({
      sale: step({ urgency: 'later' }),
      purchase: step({ urgency: 'blocking', options: [{ action: 'confirm_funding', displayLabel: 'Confirm your funding', whyThis: 'Needed before exchange' }] }),
    });

    expect(brief.tasks).toEqual([
      { key: 'purchase:confirm_funding', home: 'purchase', label: 'Confirm your funding', why: 'Needed before exchange', urgency: 'blocking' },
      { key: 'sale:browse_conveyancer_panel', home: 'sale', label: 'Browse the conveyancer panel', why: 'Firms ready to quote', urgency: 'later' },
    ]);
  });

  it('should keep the sale before the purchase when both are equally urgent', () => {
    const brief = moveBriefOf({ sale: step(), purchase: step() });

    expect(brief.tasks.map((task) => task.home)).toEqual(['sale', 'purchase']);
  });
});
