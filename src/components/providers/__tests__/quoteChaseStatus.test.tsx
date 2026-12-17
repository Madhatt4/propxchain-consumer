// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2025 PropXchain Ltd

import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { showCallLine, waitingText, workingDaysSince } from '../quoteChaseStatus';
import type { ConveyancerQuote } from '../types';

vi.mock('../../../services/conveyancerQuote.service', () => ({ conveyancerQuoteService: { acceptQuote: vi.fn() } }));

import { QuoteComparisonView } from '../QuoteComparisonView';

const MONDAY = '2026-12-14T09:00:00Z';

function quote(over: Partial<ConveyancerQuote> = {}): ConveyancerQuote {
  return {
    id: 'q1', transactionId: 'tx', conveyancerId: 'c1', conveyancerName: 'Acme Conveyancing', status: 'requested',
    propertyAddress: '1 Test Lane', transactionType: 'purchase', createdAt: MONDAY, remindersSent: 0,
    conveyancerTelephone: '01234 567890', ...over,
  };
}

describe('quote chase status', () => {
  it('counts working days and skips weekends', () => {
    expect(workingDaysSince(MONDAY, new Date('2026-12-16T09:00:00Z'))).toBe(2);
    expect(workingDaysSince('2026-12-11T09:00:00Z', new Date('2026-12-14T10:00:00Z'))).toBe(1);
    expect(workingDaysSince(MONDAY, new Date('2026-12-14T17:00:00Z'))).toBe(0);
  });

  it('says how long a request has waited and whether the firm was reminded', () => {
    expect(waitingText(quote(), new Date('2026-12-14T12:00:00Z'))).toBe('Sent today.');
    expect(waitingText(quote({ remindersSent: 1 }), new Date('2026-12-16T12:00:00Z'))).toBe('Sent 2 working days ago. We have sent the firm a reminder.');
    expect(waitingText(quote({ remindersSent: 2 }), new Date('2026-12-18T12:00:00Z'))).toBe('Sent 4 working days ago. We have sent the firm two reminders.');
  });

  it('says a lapsed request had no reply', () => {
    expect(waitingText(quote({ status: 'expired', expiredAt: '2026-12-21T09:15:00Z' }), new Date())).toBe('No reply. This request expired on 21 December.');
  });

  it('shows nothing extra once the firm has replied', () => {
    expect(waitingText(quote({ status: 'quoted' }), new Date())).toBeNull();
    expect(showCallLine(quote({ status: 'quoted' }), new Date())).toBe(false);
  });

  it('offers the phone number from working day 2, and never without one', () => {
    expect(showCallLine(quote(), new Date('2026-12-15T12:00:00Z'))).toBe(false);
    expect(showCallLine(quote(), new Date('2026-12-16T12:00:00Z'))).toBe(true);
    expect(showCallLine(quote({ status: 'expired' }), new Date('2026-12-15T12:00:00Z'))).toBe(true);
    expect(showCallLine(quote({ conveyancerTelephone: undefined, status: 'expired' }), new Date())).toBe(false);
  });

  it('shows a firm that never replied as No reply with a call link', () => {
    render(<QuoteComparisonView quotes={[quote({ status: 'expired', expiredAt: '2026-12-21T09:15:00Z' })]} />);
    expect(screen.getByText('No reply')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '01234 567890' })).toHaveAttribute('href', 'tel:01234567890');
  });

  it('shows an estimate whose firm was replaced on the deal, with no accept button', () => {
    render(<QuoteComparisonView quotes={[quote({ status: 'replaced' })]} />);
    expect(screen.getByText('Replaced by another firm')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /accept|instruct/i })).toBeNull();
  });
});
