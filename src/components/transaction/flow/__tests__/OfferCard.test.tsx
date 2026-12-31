// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { OfferCard } from '../OfferCard';

const db = vi.hoisted(() => ({ row: {} as Record<string, unknown>, loadError: null as { message: string } | null, answer: {} as Record<string, unknown>, refusal: null as string | null, invoke: vi.fn() }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: async () => ({ data: db.loadError ? null : [db.row], error: db.loadError }),
    functions: {
      invoke: async (fn: string, options: { body: unknown }) => {
        db.invoke(fn, options.body);
        return db.refusal ? { data: null, error: { message: 'x', context: { json: async () => ({ error: db.refusal }) } } } : { data: db.answer, error: null };
      },
    },
  },
}));
vi.mock('@/utils/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

const EMPTY = { answer: 'ok', buyer_name: null, buyer_email: null, amount: null, buyer_joined: false };
const OFFER = { ...EMPTY, buyer_name: 'Sam Test', buyer_email: 'sam@offer.test', amount: 250000 };
const onChanged = vi.fn();

function renderCard(isPropertyListed = true, isSeller = true): ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: 1, retryDelay: 1 } } });
  return render(
    <QueryClientProvider client={client}>
      <OfferCard transactionId="tx_1" isPropertyListed={isPropertyListed} isSeller={isSeller} onChanged={onChanged} soldElsewhere={<p>the invite code</p>} />
    </QueryClientProvider>,
  );
}

async function fillIn(price: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'I’ve accepted an offer' }));
  fireEvent.change(screen.getByLabelText('Buyer’s name'), { target: { value: 'Sam Test' } });
  fireEvent.change(screen.getByLabelText('Buyer’s email'), { target: { value: 'Sam@Offer.test' } });
  fireEvent.change(screen.getByLabelText('Agreed price'), { target: { value: price } });
}

describe('OfferCard', () => {
  beforeEach(() => {
    db.row = EMPTY; db.loadError = null; db.refusal = null; db.answer = { ok: true, invited: true, buyerJoined: false, priceRecorded: true };
    db.invoke.mockReset(); onChanged.mockReset();
  });

  it('should wait until the property details are in', async () => {
    const { container } = renderCard(false);
    await new Promise((done) => { setTimeout(done, 20); });
    expect(container).toBeEmptyDOMElement();
  });

  it('should keep the invite code on an agency’s deal, and show nothing to someone who is not the seller', async () => {
    db.row = { ...EMPTY, answer: 'agency' };
    const agency = renderCard();
    expect(await screen.findByText('the invite code')).toBeInTheDocument();
    agency.unmount();
    db.row = { ...EMPTY, answer: 'not_seller' };
    const { container } = renderCard(true, false);
    await new Promise((done) => { setTimeout(done, 20); });
    expect(container).toBeEmptyDOMElement();
  });

  it('should leave a new-build plot to the code its reservation uses', async () => {
    db.row = { ...EMPTY, answer: 'plot' };
    renderCard();
    expect(await screen.findByText('the invite code')).toBeInTheDocument();
    expect(screen.queryByText('Had an offer?')).toBeNull();
  });

  it('should tell a seller whose deal is still being set up, rather than showing nothing', async () => {
    db.row = { ...EMPTY, answer: 'not_seller' };
    renderCard();
    expect(await screen.findByRole('status')).toHaveTextContent('still setting up offers');
  });

  it('should let the seller remove someone who took the place but never opened the deal', async () => {
    db.row = OFFER;
    db.answer = { ok: true, invited: false, buyerJoined: false, placeTaken: true, priceRecorded: true };
    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Send the invite again' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Someone has already joined this deal');
    fireEvent.click(screen.getByRole('button', { name: 'Remove them from the deal' }));
    expect(screen.getByText('Remove whoever joined?')).toBeInTheDocument();
    db.row = EMPTY;
    fireEvent.click(screen.getByRole('button', { name: 'Yes, remove them' }));
    expect(await screen.findByText('Your last sale ended')).toBeInTheDocument();
    expect(db.invoke).toHaveBeenLastCalledWith('direct-offer', { action: 'end', transactionId: 'tx_1' });
  });

  it('should offer the price again once the buyer is in', async () => {
    renderCard();
    await fillIn('250000');
    db.row = { ...OFFER, buyer_joined: true };
    db.answer = { ok: true, invited: false, buyerJoined: true, priceRecorded: false };
    fireEvent.click(screen.getByRole('button', { name: 'Accept and email the buyer' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Try the price again' }));
    await waitFor(() => expect(db.invoke).toHaveBeenLastCalledWith('direct-offer', { action: 'resend', transactionId: 'tx_1' }));
  });

  it('should accept an offer and then wait for the buyer', async () => {
    renderCard();
    await fillIn('£250,000');
    db.row = OFFER;
    fireEvent.click(screen.getByRole('button', { name: 'Accept and email the buyer' }));
    expect(await screen.findByText('Waiting for your buyer to join')).toBeInTheDocument();
    expect(db.invoke).toHaveBeenCalledWith('direct-offer', { action: 'accept', transactionId: 'tx_1', buyerName: 'Sam Test', buyerEmail: 'sam@offer.test', amount: 250000 });
    expect(screen.getByText('£250,000')).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
  });

  it('should not send a price it cannot read', async () => {
    renderCard();
    await fillIn('250k');
    fireEvent.click(screen.getByRole('button', { name: 'Accept and email the buyer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('whole pounds');
    expect(db.invoke).not.toHaveBeenCalled();
  });

  it('should keep what was typed and say why when the server refuses', async () => {
    db.refusal = 'different_buyer';
    renderCard();
    await fillIn('250000');
    fireEvent.click(screen.getByRole('button', { name: 'Accept and email the buyer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A different buyer is already on this deal');
    expect(screen.getByLabelText('Buyer’s name')).toHaveValue('Sam Test');
    expect(db.invoke).toHaveBeenCalledTimes(1);
  });

  it('should keep what was typed when the refresh after a refusal fails', async () => {
    db.refusal = 'invalid';
    renderCard();
    await fillIn('250000');
    db.loadError = { message: 'down' };
    fireEvent.click(screen.getByRole('button', { name: 'Accept and email the buyer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your buyer’s name');
    expect(screen.getByLabelText('Buyer’s name')).toHaveValue('Sam Test');
  });

  it('should say so when the offer is accepted but the invite did not send', async () => {
    db.row = OFFER;
    db.answer = { ok: true, invited: false, buyerJoined: false, priceRecorded: true };
    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Send the invite again' }));
    expect(await screen.findByRole('status')).toHaveTextContent('the invite didn’t send');
  });

  it('should ask before removing a buyer, then offer another sale', async () => {
    db.row = { ...OFFER, buyer_joined: true };
    renderCard();
    expect(await screen.findByText('The sale is agreed. We’ve emailed you both.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'My buyer has pulled out' }));
    expect(db.invoke).not.toHaveBeenCalled();
    db.row = EMPTY;
    fireEvent.click(screen.getByRole('button', { name: 'Yes, remove the buyer' }));
    expect(await screen.findByText('Your last sale ended')).toBeInTheDocument();
    expect(db.invoke).toHaveBeenCalledWith('direct-offer', { action: 'end', transactionId: 'tx_1' });
  });

  it('should not claim a sale is agreed for a buyer who joined without an offer here', async () => {
    db.row = { ...EMPTY, buyer_joined: true };
    renderCard();
    expect(await screen.findByText('Your buyer has joined')).toBeInTheDocument();
    expect(screen.queryByText(/sale is agreed/)).toBeNull();
  });

  it('should never fall back to the code when the offer cannot be loaded', async () => {
    db.loadError = { message: 'down' };
    renderCard();
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t load your offer');
    expect(screen.queryByText('the invite code')).toBeNull();
    db.loadError = null;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('Had an offer?')).toBeInTheDocument());
  });
});
