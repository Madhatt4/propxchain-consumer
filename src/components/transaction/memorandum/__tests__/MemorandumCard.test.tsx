// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import type { DealMemorandum, MemorandumContent } from '@/services/memorandum.service';
import { MemorandumCard } from '../MemorandumCard';
import { MemorandumPaper } from '../MemorandumPaper';

const fn = vi.hoisted(() => ({ view: {} as Record<string, unknown>, answers: {} as Record<string, Record<string, unknown>>, refusal: null as string | null, invoke: vi.fn() }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: async (_name: string, { body }: { body: { action: string } }) => {
        fn.invoke(body);
        if (fn.refusal && body.action !== 'view') return { data: null, error: { context: { json: async () => ({ error: fn.refusal }) } } };
        return { data: fn.answers[body.action] ?? fn.view, error: null };
      },
    },
  },
}));

const CONTENT: MemorandumContent = {
  agency: null, property: { address: '4 Goldfinch Drive, Sandy', tenure: 'leasehold', titleNumber: 'BD000000', leaseYears: 112, epc: null }, price: 250000, deposit: 25000,
  sellers: [{ name: 'Alex James Morgan', address: '4 Goldfinch Drive, Sandy', email: 'alex@memo.test', phone: '01632 960001' }],
  buyers: [{ name: 'Samuel Lee Carter', address: 'somewhere private', email: null, phone: null, isWithheld: true }], sellerConveyancer: null, buyerConveyancer: null,
  sellerIsBuying: true, funding: 'mortgage_agreed', position: 'nothing_to_sell', conditions: null, notes: 'Curtains', targetExchange: '2027-03-12', targetCompletion: null,
};
const MINE = { fullName: 'Alex James Morgan', suggestedName: null, address: null, phone: null, funding: null, position: null, isBuying: null, deposit: null };
const FACTS = { tenure: 'freehold', leaseYears: null, epc: 'C' };

function deal(patch: Partial<DealMemorandum> = {}): DealMemorandum & Record<string, unknown> {
  return {
    route: 'direct', role: 'seller', stage: 'issued', isExchanged: false, memorandumId: 'm1', version: 1, issuedAt: '2026-12-31T10:00:00Z', isOnLedger: true, content: CONTENT,
    signatures: [], canSend: true, canSign: true, signAs: ['Alex James Morgan'], hasNewTerms: false, myDetails: MINE, ...patch,
  };
}
const signed = (role: 'seller' | 'buyer', name: string) => ({ role, name, signedAt: '2026-12-31T10:00:00Z' });

function renderCard(view: DealMemorandum): ReturnType<typeof render> {
  fn.view = view as unknown as Record<string, unknown>;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: 1, retryDelay: 1 } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><MemorandumCard transactionId="tx_1" facts={FACTS} /></MemoryRouter></QueryClientProvider>);
}
const type = (label: string | RegExp, value: string): void => { fireEvent.change(screen.getByLabelText(label), { target: { value } }); };

describe('MemorandumCard', () => {
  beforeEach(() => { fn.answers = {}; fn.refusal = null; fn.invoke.mockReset(); });

  it('should show nothing where there is no accepted offer', async () => {
    const { container } = renderCard(deal({ stage: 'none', content: null }));
    await waitFor(() => expect(fn.invoke).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('should fill itself in before the buyer joins, with nothing to send', async () => {
    renderCard(deal({ stage: 'waiting', version: null, memorandumId: null, canSend: false, canSign: false }));
    expect(await screen.findByText('Waiting to join')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send it for signing' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Open the memorandum' })).toHaveAttribute('href', '/transaction/tx_1/memorandum');
  });

  it('should ask a buyer who has just joined for their details, and let them leave it', async () => {
    renderCard(deal({ role: 'buyer', stage: 'ready', canSend: false, canSign: false, myDetails: { ...MINE, fullName: null, suggestedName: 'Sam Carter' } }));
    expect(await screen.findByText('Welcome to the sale')).toBeInTheDocument();
    expect(screen.getByLabelText('Full name, with middle names')).toHaveValue('Sam Carter');
    fireEvent.click(screen.getByRole('button', { name: 'I’ll do this later' }));
    expect(screen.getByText(/The seller is checking this/)).toBeInTheDocument();
  });

  it('should save what the buyer tells us', async () => {
    renderCard(deal({ role: 'buyer', stage: 'ready', canSend: false, canSign: false, myDetails: { ...MINE, fullName: null } }));
    await screen.findByText('Welcome to the sale');
    type('Full name, with middle names', 'Samuel Lee Carter');
    type('Deposit on exchange', 'lots');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toHaveTextContent('whole pounds');
    type('Deposit on exchange', '£25,000');
    type('How are you paying?', 'cash');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fn.invoke).toHaveBeenLastCalledWith({
      action: 'save_details', transactionId: 'tx_1', fullName: 'Samuel Lee Carter', address: null, phone: null, funding: 'cash', position: null, isBuying: null, deposit: 25000,
    }));
  });

  it('should let the seller check it, then send it with the property’s own facts', async () => {
    fn.answers.send = deal();
    renderCard(deal({ stage: 'ready', version: null, memorandumId: null, canSign: false, content: { ...CONTENT, notes: null, targetExchange: null } }));
    expect(await screen.findByText('Your memorandum is ready')).toBeInTheDocument();
    type('What’s included, and anything else agreed', 'Shed');
    type('Target exchange', '2027-03-20');
    type('Target completion', '2027-03-01');
    fireEvent.click(screen.getByRole('button', { name: 'Send it for signing' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Completion can’t be before exchange');
    type('Target completion', '2027-03-27');
    fireEvent.click(screen.getByRole('button', { name: 'Send it for signing' }));
    expect(await screen.findByText('Sign the memorandum')).toBeInTheDocument();
    expect(fn.invoke).toHaveBeenLastCalledWith({ action: 'send', transactionId: 'tx_1', notes: 'Shed', conditions: '', targetExchange: '2027-03-20', targetCompletion: '2027-03-27', ...FACTS });
  });

  it('should sign once with a typed name, and say when the name is not the one shown', async () => {
    fn.refusal = 'name_mismatch';
    renderCard(deal());
    fireEvent.click(await screen.findByRole('button', { name: 'Sign' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Type your full name to sign');
    expect(screen.getByText('Signing confirms these details are correct. It doesn’t commit you to buy or sell.')).toBeInTheDocument();
    type(/Type your full name: Alex James Morgan/, 'Alex');
    fireEvent.click(screen.getByRole('button', { name: 'Sign' }));
    expect(await screen.findByText('Type your name exactly as it’s shown on the memorandum.')).toBeInTheDocument();
    expect(fn.invoke.mock.calls.filter(([body]) => body.action === 'sign')).toEqual([[{ action: 'sign', transactionId: 'tx_1', memorandumId: 'm1', name: 'Alex' }]]);
  });

  it('should offer a reminder while the other side has not signed, and none once both have', async () => {
    fn.answers.remind = { ok: true, reminded: true };
    const waiting = renderCard(deal({ canSign: false, signatures: [signed('seller', 'Alex James Morgan')] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remind them' }));
    expect(await screen.findByText('Reminder sent.')).toBeInTheDocument();
    waiting.unmount();
    renderCard(deal({ canSign: false, signatures: [signed('seller', 'Alex James Morgan'), signed('buyer', 'Samuel Lee Carter')] }));
    expect(await screen.findByText('Signed by both sides')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remind them' })).toBeNull();
  });

  it('should send a new version when the price changes, but not for the same price', async () => {
    renderCard(deal());
    fireEvent.click(await screen.findByRole('button', { name: 'The price has changed' }));
    type('New agreed price', '250,000');
    fireEvent.click(screen.getByRole('button', { name: 'Save and send for signing' }));
    expect(screen.getByRole('alert')).toHaveTextContent('already agreed');
    type('New agreed price', '£245,000');
    fireEvent.click(screen.getByRole('button', { name: 'Save and send for signing' }));
    await waitFor(() => expect(fn.invoke).toHaveBeenLastCalledWith({ action: 'change_price', transactionId: 'tx_1', amount: 245000 }));
  });

  it('should tell each side when the price or a name has moved on', async () => {
    const seller = renderCard(deal({ hasNewTerms: true, canSign: false }));
    expect(await screen.findByText(/Send a new version so you can both sign/)).toBeInTheDocument();
    seller.unmount();
    renderCard(deal({ role: 'buyer', hasNewTerms: true, canSend: false, canSign: false }));
    expect(await screen.findByText(/The seller needs to send a new version/)).toBeInTheDocument();
  });

  it('should ask for nothing once contracts are exchanged', async () => {
    renderCard(deal({ role: 'buyer', stage: 'issued', isExchanged: true, canSend: false, canSign: false, myDetails: { ...MINE, fullName: null } }));
    expect(await screen.findByText(/nothing left to sign/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save|Sign|Remind them/ })).toBeNull();
  });

  it('should keep what was typed, and look again, when an action fails', async () => {
    fn.refusal = 'superseded';
    renderCard(deal());
    await screen.findByLabelText(/Type your full name/);
    type(/Type your full name/, 'Alex James Morgan');
    fireEvent.click(screen.getByRole('button', { name: 'Sign' }));
    expect(await screen.findByText(/isn’t the latest version/)).toBeInTheDocument();
    await waitFor(() => expect(fn.invoke.mock.calls.filter(([body]) => body.action === 'view')).toHaveLength(2));
    expect(screen.getByLabelText(/Type your full name/)).toHaveValue('Alex James Morgan');
  });

  it('should keep the tenure already on it when the property details are not to hand', async () => {
    fn.view = deal({ canSign: false }) as unknown as Record<string, unknown>;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><MemorandumCard transactionId="tx_1" facts={{ tenure: null, leaseYears: null, epc: null }} /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'Change what’s on it' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send it for signing' }));
    await waitFor(() => expect(fn.invoke).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'send', tenure: 'leasehold', leaseYears: 112 })));
  });

  it('should leave the sending to the agent on an agency’s deal', async () => {
    renderCard(deal({ route: 'agency', stage: 'ready', content: null, canSend: false, canSign: false }));
    expect(await screen.findByText(/The estate agent is getting this ready/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open the memorandum' })).toBeNull();
  });
});

describe('MemorandumPaper', () => {
  it('should set out the terms, what is missing, and what is kept back from the other side', () => {
    render(<MemorandumPaper memorandum={deal({ signatures: [signed('seller', 'Alex James Morgan')] })} />);
    expect(screen.getByText('Subject to contract')).toBeInTheDocument();
    expect(screen.getByText('Version 1, 31 December 2026')).toBeInTheDocument();
    expect(screen.getByText('Leasehold, 112 years left')).toBeInTheDocument();
    expect(screen.getByText('£25,000')).toBeInTheDocument();
    expect(screen.getByText('01632 960001, alex@memo.test')).toBeInTheDocument();
    expect(screen.getAllByText('Given to the conveyancers only')).toHaveLength(2);
    expect(screen.queryByText('somewhere private')).toBeNull();
    expect(screen.getAllByText('To be confirmed').length).toBeGreaterThan(2);
    expect(screen.getByText('Signed on PropXchain, 31 December 2026')).toBeInTheDocument();
    expect(screen.getByText('Not signed yet')).toBeInTheDocument();
    expect(screen.getByText(/It is not a contract/)).toBeInTheDocument();
  });
});
