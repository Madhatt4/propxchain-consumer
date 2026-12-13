// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import TransactionListCard from '../TransactionListCard';

const baseProps = {
  id: 'tx-1234567890abcdef',
  address: '1 High Street',
  amount: 250000,
  status: 'active',
  statusLabel: 'Active',
  progress: 40,
  role: 'seller' as const,
  createdDate: '01/10/2026',
  modeLabel: 'Standard',
  typeLabel: 'Sale',
  listing: null,
  onEdit: vi.fn(),
  onRemove: vi.fn(),
  removeAction: 'none' as const,
};

describe('TransactionListCard as a move card', () => {
  it('should mark a sale as Selling and offer to open the sale', () => {
    render(<TransactionListCard {...baseProps} onOpen={vi.fn()} />);

    expect(screen.getByText('Selling')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open this sale' })).toBeInTheDocument();
  });

  it('should mark a purchase as Buying and offer to open the purchase', () => {
    render(<TransactionListCard {...baseProps} role="buyer" onOpen={vi.fn()} />);

    expect(screen.getByText('Buying')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open this purchase' })).toBeInTheDocument();
  });

  it('should open the move once when the open button is pressed', () => {
    const onOpen = vi.fn();
    render(<TransactionListCard {...baseProps} onOpen={onOpen} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open this sale' }));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('should not open the move when the edit button is pressed', () => {
    const onOpen = vi.fn();
    const onEdit = vi.fn();
    render(<TransactionListCard {...baseProps} onOpen={onOpen} onEdit={onEdit} />);

    fireEvent.click(screen.getByLabelText('Edit property details'));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('should report progress to screen readers', () => {
    render(<TransactionListCard {...baseProps} onOpen={vi.fn()} />);

    expect(screen.getByRole('progressbar', { name: 'Progress' })).toHaveAttribute('aria-valuenow', '40');
  });

  it('should show the lead listing photo when there is one', () => {
    const listing = { images: [{ url: 'https://example.test/front.jpg', caption: '' }], bedrooms: 3, bathrooms: 1 };
    render(<TransactionListCard {...baseProps} listing={listing as never} onOpen={vi.fn()} />);

    expect(screen.getByAltText('1 High Street')).toHaveAttribute('src', 'https://example.test/front.jpg');
    expect(screen.getByText('3 bed · 1 bath')).toBeInTheDocument();
  });
});
