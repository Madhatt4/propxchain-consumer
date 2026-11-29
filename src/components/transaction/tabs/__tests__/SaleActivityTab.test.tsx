// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

const { mockLoad } = vi.hoisted(() => ({ mockLoad: vi.fn() }));
vi.mock('@/services/saleActivity.service', () => ({ loadSaleActivity: (...a: unknown[]) => mockLoad(...a) }));

import { SaleActivityTab } from '../SaleActivityTab';

const VIEWING = { startsAt: '2026-12-01T10:00:00.000Z', durationMinutes: 30, viewingType: 'accompanied', status: 'done', viewer: 'Jane Smith', feedback: 'Loved the garden', feedbackReleasedAt: '2026-12-01T15:00:00.000Z' };
const OFFER = { amount: 310000, receivedAt: '2026-12-02T09:00:00.000Z', status: 'received', buyer: 'Jane Smith', funding: 'cash', position: 'nothing_to_sell' };

describe('SaleActivityTab', () => {
  beforeEach(() => {
    mockLoad.mockReset();
  });

  it('should list each viewing with who came, how it went and the feedback the agent has released', async () => {
    const upcoming = { ...VIEWING, startsAt: '2026-12-05T14:00:00.000Z', status: 'booked', viewer: 'Sam Jones', feedback: null, feedbackReleasedAt: null };
    const unreported = { ...VIEWING, startsAt: '2026-11-20T14:00:00.000Z', viewer: null, feedback: null, feedbackReleasedAt: null };
    mockLoad.mockResolvedValue({ outcome: 'ok', agency: 'Hatton Estates', viewings: [VIEWING, upcoming, unreported], offers: [] });
    render(<SaleActivityTab transactionId="tx_1" />);
    const viewings = await screen.findByRole('list', { name: 'Viewings' });
    expect(mockLoad).toHaveBeenCalledWith('tx_1');
    const rows = within(viewings).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText('Jane Smith')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Took place')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Loved the garden')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Booked')).toBeInTheDocument();
    expect(within(rows[1]).queryByText(/No feedback/)).not.toBeInTheDocument();
    expect(within(rows[2]).getByText('A buyer')).toBeInTheDocument();
    expect(within(rows[2]).getByText('No feedback from Hatton Estates yet')).toBeInTheDocument();
    expect(screen.getByText(/A buyer is named only once you have accepted their offer/)).toBeInTheDocument();
    expect(screen.getByText('No offers yet.')).toBeInTheDocument();
  });

  it('should list each offer with its amount, the buyer, how they are paying, their position and where it stands', async () => {
    mockLoad.mockResolvedValue({ outcome: 'ok', agency: 'Hatton Estates', viewings: [], offers: [OFFER, { ...OFFER, amount: 300000, status: 'rejected', buyer: null, funding: null, position: null }] });
    render(<SaleActivityTab transactionId="tx_1" />);
    const rows = within(await screen.findByRole('list', { name: 'Offers' })).getAllByRole('listitem');
    expect(within(rows[0]).getByText('£310,000')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Jane Smith')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Waiting for your decision')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Cash buyer · Nothing to sell')).toBeInTheDocument();
    expect(within(rows[1]).getByText('£300,000')).toBeInTheDocument();
    expect(within(rows[1]).getByText('A buyer')).toBeInTheDocument();
    expect(within(rows[1]).getByText('You declined it')).toBeInTheDocument();
    expect(screen.getByText('No viewings yet.')).toBeInTheDocument();
  });

  it('should say who to speak to about an offer, and never show a way to accept one here', async () => {
    mockLoad.mockResolvedValue({ outcome: 'ok', agency: 'Hatton Estates', viewings: [], offers: [OFFER] });
    render(<SaleActivityTab transactionId="tx_1" />);
    expect(await screen.findByText(/To accept or decline an offer, tell Hatton Estates/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('should announce that it is loading', () => {
    mockLoad.mockReturnValue(new Promise(() => undefined));
    render(<SaleActivityTab transactionId="tx_1" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading viewings and offers...');
  });

  it('should explain a sale with no estate agent on PropXchain', async () => {
    mockLoad.mockResolvedValue({ outcome: 'no_agent' });
    render(<SaleActivityTab transactionId="tx_1" />);
    expect(await screen.findByText(/No estate agent is running this sale on PropXchain/)).toBeInTheDocument();
  });

  it('should tell anyone not on the seller side that this section is the seller\'s', async () => {
    mockLoad.mockResolvedValue({ outcome: 'forbidden' });
    render(<SaleActivityTab transactionId="tx_1" />);
    expect(await screen.findByText("Viewings and offers are shown to the seller's side only.")).toBeInTheDocument();
  });

  it('should show a failure in plain words', async () => {
    mockLoad.mockRejectedValue(new Error('Viewings and offers could not be loaded. Try again.'));
    render(<SaleActivityTab transactionId="tx_1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Viewings and offers could not be loaded. Try again.');
  });
});
