// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const deps = vi.hoisted(() => ({
  loadSaleChoices: vi.fn(),
  linkSaleToPurchase: vi.fn(),
  declareBuyerPack: vi.fn(),
  refreshLinkedMoves: vi.fn(),
}));
vi.mock('@/services/moveLink.service', () => ({
  loadSaleChoices: deps.loadSaleChoices,
  linkSaleToPurchase: deps.linkSaleToPurchase,
}));
vi.mock('@/services/buyerPack.service', () => ({ declareBuyerPack: deps.declareBuyerPack }));
vi.mock('@/services/chainEntitlement.service', () => ({ isChainUnlocked: () => Promise.resolve(false) }));
vi.mock('@/stores/authStore', () => ({ usePrincipalId: () => 'me-principal' }));
vi.mock('@/hooks/useLinkedMove', () => ({ refreshLinkedMoves: deps.refreshLinkedMoves }));

import { ChainDeclaration } from '../ChainDeclaration';

import type { BuyerPackDetail } from '@/services/buyerPack.service';

const PURCHASE_ID = 'tx_2';
const SALE = { id: 'tx_1', propertyAddress: '1 Sale Road' };
const OTHER_SALE = { id: 'tx_3', propertyAddress: '3 Other Street' };
const UPDATED = [{ item: 'chain', status: 'ready', detail: {}, onLedger: false, pending: false }];

function show(detail: BuyerPackDetail = {}): ReturnType<typeof vi.fn> {
  const onUpdated = vi.fn();
  render(
    <MemoryRouter>
      <ChainDeclaration transactionId={PURCHASE_ID} detail={detail} onUpdated={onUpdated} />
    </MemoryRouter>,
  );
  return onUpdated;
}

const save = (): boolean => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('ChainDeclaration', () => {
  beforeEach(() => {
    deps.loadSaleChoices.mockReset().mockResolvedValue({ linkedSale: null, candidates: [SALE, OTHER_SALE] });
    deps.linkSaleToPurchase.mockReset().mockResolvedValue(undefined);
    deps.declareBuyerPack.mockReset().mockResolvedValue(UPDATED);
    deps.refreshLinkedMoves.mockReset().mockResolvedValue(undefined);
  });

  it('should offer my own sales by address, with no box to type a deal id into', async () => {
    show({ chain_position: 'selling_linked' });

    expect(await screen.findByLabelText('1 Sale Road')).toBeInTheDocument();
    expect(screen.getByLabelText('3 Other Street')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(deps.loadSaleChoices).toHaveBeenCalledWith(PURCHASE_ID, 'me-principal');
  });

  it('should link the chosen sale to this purchase and declare it on save', async () => {
    const onUpdated = show({ chain_position: 'selling_linked' });
    fireEvent.click(await screen.findByLabelText('1 Sale Road'));

    save();

    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(UPDATED));
    expect(deps.linkSaleToPurchase).toHaveBeenCalledWith('tx_1', PURCHASE_ID);
    expect(deps.refreshLinkedMoves).toHaveBeenCalled();
    expect(deps.declareBuyerPack).toHaveBeenCalledWith(PURCHASE_ID, { chainPosition: 'selling_linked', linkedTransactionId: 'tx_1' });
  });

  it('should show the sale the purchase is already linked to and declare it without linking again', async () => {
    deps.loadSaleChoices.mockResolvedValue({ linkedSale: SALE, candidates: [OTHER_SALE] });
    show({ chain_position: 'selling_linked' });

    expect(await screen.findByText('1 Sale Road')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the sale' })).toHaveAttribute('href', '/transaction/tx_1/flow');
    expect(screen.queryByLabelText('3 Other Street')).not.toBeInTheDocument();
    save();

    await waitFor(() => expect(deps.declareBuyerPack).toHaveBeenCalledWith(PURCHASE_ID, { chainPosition: 'selling_linked', linkedTransactionId: 'tx_1' }));
    expect(deps.linkSaleToPurchase).not.toHaveBeenCalled();
  });

  it('should save the declaration with no link when no sale is chosen', async () => {
    show({ chain_position: 'selling_linked' });
    await screen.findByLabelText('None of these');

    save();

    await waitFor(() => expect(deps.declareBuyerPack).toHaveBeenCalledWith(PURCHASE_ID, { chainPosition: 'selling_linked', linkedTransactionId: null }));
    expect(deps.linkSaleToPurchase).not.toHaveBeenCalled();
  });

  it('should not allow saving while my sales are still being looked up', async () => {
    let finish: (value: unknown) => void = () => undefined;
    deps.loadSaleChoices.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    show({ chain_position: 'selling_linked' });

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    finish({ linkedSale: null, candidates: [SALE] });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
  });

  it('should say the sale is not here yet when I have none to link', async () => {
    deps.loadSaleChoices.mockResolvedValue({ linkedSale: null, candidates: [] });
    show({ chain_position: 'selling_linked' });

    expect(await screen.findByText(/Your sale is not on PropXchain yet/)).toBeInTheDocument();
  });

  it('should show why linking failed and not save the declaration', async () => {
    deps.linkSaleToPurchase.mockRejectedValue(new Error('Only the seller of the sale can link it to a purchase'));
    show({ chain_position: 'selling_linked' });
    fireEvent.click(await screen.findByLabelText('1 Sale Road'));

    save();

    expect(await screen.findByRole('alert')).toHaveTextContent('Only the seller of the sale can link it to a purchase');
    expect(deps.declareBuyerPack).not.toHaveBeenCalled();
  });

  it('should leave the saved link alone when my sales cannot be loaded', async () => {
    deps.loadSaleChoices.mockRejectedValue(new Error('canister down'));
    show({ chain_position: 'selling_linked' });
    await screen.findByText(/could not load your sales/);

    save();

    await waitFor(() => expect(deps.declareBuyerPack).toHaveBeenCalledWith(PURCHASE_ID, { chainPosition: 'selling_linked' }));
  });

  it('should clear the link and not look for sales when there is no chain', async () => {
    show({ chain_position: 'selling_linked', linked_transaction_id: 'tx_1' });
    await screen.findByLabelText('1 Sale Road');
    deps.loadSaleChoices.mockClear();
    fireEvent.click(screen.getByLabelText('No chain'));

    save();

    await waitFor(() => expect(deps.declareBuyerPack).toHaveBeenCalledWith(PURCHASE_ID, { chainPosition: 'none', linkedTransactionId: null }));
    expect(screen.queryByLabelText('1 Sale Road')).not.toBeInTheDocument();
    expect(deps.loadSaleChoices).not.toHaveBeenCalled();
  });

  it('should not look for sales for a first-time buyer', () => {
    show({ chain_position: 'first_time_buyer' });

    expect(deps.loadSaleChoices).not.toHaveBeenCalled();
  });
});
