// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});
vi.mock('@/components/admin/AdminPageFrame', () => ({
  default: ({ title, children }: { title: string; children: ReactNode }) => (
    <div>
      <header>{title}</header>
      {children}
    </div>
  ),
}));
const useIsAdmin = vi.fn();
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => useIsAdmin() }));
const resetBuyer = vi.fn();
vi.mock('@/services/buyerReset.service', () => ({ resetBuyer: (...args: unknown[]) => resetBuyer(...args) }));

import BuyerResetPage from '../BuyerResetPage';

const confirmMock = vi.fn();

function renderPage(): void {
  render(<MemoryRouter><BuyerResetPage /></MemoryRouter>);
}

function submit(transactionId: string): void {
  fireEvent.change(screen.getByLabelText('Sale ID'), { target: { value: transactionId } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove the buyer' }));
}

describe('BuyerResetPage', () => {
  beforeEach(() => {
    [mockNavigate, useIsAdmin, resetBuyer, confirmMock].forEach((m) => m.mockReset());
    useIsAdmin.mockReturnValue({ isAdmin: true, isLoading: false });
    resetBuyer.mockResolvedValue({ ok: true, isPending: false });
    confirmMock.mockReturnValue(true);
    vi.stubGlobal('confirm', confirmMock);
  });

  it('should send anyone who is not an admin away without showing the form', async () => {
    useIsAdmin.mockReturnValue({ isAdmin: false, isLoading: false });
    renderPage();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/dashboard'));
    expect(screen.queryByLabelText('Sale ID')).not.toBeInTheDocument();
  });

  it('should remove the buyer once the admin confirms, and say what happened', async () => {
    renderPage();
    submit('tx_1');
    expect(confirmMock.mock.calls[0][0]).toContain('tx_1');
    await waitFor(() => expect(resetBuyer).toHaveBeenCalledWith('tx_1'));
    expect(await screen.findByRole('status')).toHaveTextContent('The buyer has been removed from tx_1. The sale is open to a new buyer.');
  });

  it('should do nothing without a sale ID or without confirmation', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Remove the buyer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the sale ID');
    confirmMock.mockReturnValue(false);
    submit('tx_1');
    expect(resetBuyer).not.toHaveBeenCalled();
  });

  it('should show why the server refused', async () => {
    resetBuyer.mockResolvedValue({ ok: false, message: 'No buyer has joined this sale, so there is nobody to remove.' });
    renderPage();
    submit('tx_1');
    expect(await screen.findByRole('alert')).toHaveTextContent('No buyer has joined this sale');
  });

  it('should say when the fall-through is recorded but the buyer is still being removed', async () => {
    resetBuyer.mockResolvedValue({ ok: true, isPending: true });
    renderPage();
    submit('tx_1');
    expect(await screen.findByRole('status')).toHaveTextContent('recorded as fallen through, but the buyer has not been removed yet');
  });
});
