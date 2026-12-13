// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MoveDeal } from '@/lib/moveLinks';

const service = vi.hoisted(() => ({ linkSaleToPurchase: vi.fn(), unlinkSale: vi.fn() }));
vi.mock('@/services/moveLink.service', () => service);

import { MoveLinkPanel } from '../MoveLinkPanel';

const ME = 'me-principal';
const SALE: MoveDeal = { id: 'tx_1', status: 'active', seller: ME, buyer: 'them', propertyAddress: '1 Sale Road', linkToTransaction: null };
const PURCHASE: MoveDeal = { id: 'tx_2', status: 'active', seller: 'them', buyer: ME, propertyAddress: '2 Purchase Lane', linkToTransaction: null };
const LINKED_SALE: MoveDeal = { ...SALE, linkToTransaction: 'tx_2' };

function renderPanel(deals: MoveDeal[], onChanged = vi.fn(), onOpen = vi.fn()): { onChanged: typeof onChanged; onOpen: typeof onOpen } {
  render(<MoveLinkPanel deals={deals} principalId={ME} onChanged={onChanged} onOpen={onOpen} />);
  return { onChanged, onOpen };
}

describe('MoveLinkPanel', () => {
  beforeEach(() => {
    localStorage.clear();
    service.linkSaleToPurchase.mockReset().mockResolvedValue(undefined);
    service.unlinkSale.mockReset().mockResolvedValue(undefined);
  });

  it('should show nothing when there is no sale and purchase to link', () => {
    const { container } = render(<MoveLinkPanel deals={[SALE]} principalId={ME} onChanged={vi.fn()} onOpen={vi.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('should ask whether an unlinked sale and purchase are one move, naming both homes', () => {
    renderPanel([SALE, PURCHASE]);

    const question = screen.getByRole('region', { name: 'Link your sale and purchase' });
    expect(question).toHaveTextContent('Are you selling 1 Sale Road to buy 2 Purchase Lane?');
    expect(question).toHaveTextContent('recorded on both audit trails');
  });

  it('should link the pair and refresh the list when the person says yes', async () => {
    const { onChanged } = renderPanel([SALE, PURCHASE]);

    fireEvent.click(screen.getByRole('button', { name: 'Yes, link them' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(service.linkSaleToPurchase).toHaveBeenCalledWith('tx_1', 'tx_2');
  });

  it('should show the reason and not refresh when linking is refused', async () => {
    service.linkSaleToPurchase.mockRejectedValue(new Error('Only the seller of the sale can link it to a purchase'));
    const { onChanged } = renderPanel([SALE, PURCHASE]);

    fireEvent.click(screen.getByRole('button', { name: 'Yes, link them' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only the seller of the sale can link it to a purchase');
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('should stop asking about a pair once the person says they are separate, and remember it', () => {
    renderPanel([SALE, PURCHASE]);

    fireEvent.click(screen.getByRole('button', { name: 'No, they are separate' }));

    expect(screen.queryByRole('region', { name: 'Link your sale and purchase' })).not.toBeInTheDocument();
    expect(localStorage.getItem('pxc.moveLinkDismissed')).toBe('["tx_1>tx_2"]');
    expect(service.linkSaleToPurchase).not.toHaveBeenCalled();
  });

  it('should show a linked pair as one move with a way into each deal', () => {
    const { onOpen } = renderPanel([LINKED_SALE, PURCHASE]);

    expect(screen.getByRole('region', { name: 'Linked move' })).toHaveTextContent('you are selling 1 Sale Road to buy 2 Purchase Lane');
    fireEvent.click(screen.getByRole('button', { name: 'Open the sale' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open the purchase' }));

    expect(onOpen).toHaveBeenNthCalledWith(1, LINKED_SALE);
    expect(onOpen).toHaveBeenNthCalledWith(2, PURCHASE);
  });

  it('should not ask again about a pair that is already linked', () => {
    renderPanel([LINKED_SALE, PURCHASE]);

    expect(screen.queryByRole('region', { name: 'Link your sale and purchase' })).not.toBeInTheDocument();
  });

  it('should unlink only after the person confirms', async () => {
    const { onChanged } = renderPanel([LINKED_SALE, PURCHASE]);

    fireEvent.click(screen.getByRole('button', { name: 'Unlink' }));
    expect(service.unlinkSale).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, unlink' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(service.unlinkSale).toHaveBeenCalledWith('tx_1');
  });

  it('should keep the link when the person backs out of unlinking', () => {
    renderPanel([LINKED_SALE, PURCHASE]);

    fireEvent.click(screen.getByRole('button', { name: 'Unlink' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep them linked' }));

    expect(service.unlinkSale).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Open the sale' })).toBeInTheDocument();
  });
});
