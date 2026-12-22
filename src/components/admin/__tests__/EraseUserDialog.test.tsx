// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ preview: vi.fn(), erase: vi.fn() }));
vi.mock('@/services/userErasure.service', async (load) => ({
  ...(await load<typeof import('@/services/userErasure.service')>()),
  previewErasure: h.preview,
  eraseUser: h.erase,
}));
vi.mock('@/stores/authStore', () => ({ useAuthStore: (pick: (s: { principalId: string }) => unknown) => pick({ principalId: 'me' }) }));

import { ErasureError } from '@/services/userErasure.service';
import { EraseUserDialog } from '../EraseUserDialog';

const CLEAR = {
  principals: ['p'], confirmWith: 'ann@example.com', blockers: [], files: 2,
  hits: [{ table: 'support_tickets', column: 'user_id', rows: 3, rule: 'delete' }, { table: 'support_tickets', column: 'email', rows: 3, rule: 'delete' }, { table: 'Payment', column: 'customer_email', rows: 1, rule: 'keep_payment' }],
};
const onErased = vi.fn();
const open = (): void => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EraseUserDialog target={{ principal: 'p', displayName: 'Ann' }} onClose={vi.fn()} onErased={onErased} />
    </QueryClientProvider>,
  );
};

describe('EraseUserDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.preview.mockResolvedValue(CLEAR);
  });

  it('should list what goes and stays, and wait for the typed confirmation', async () => {
    h.erase.mockResolvedValue(undefined);
    open();
    expect(await screen.findByText('Support tickets and replies: 3')).toBeInTheDocument();
    expect(screen.getByText('Uploaded files: 2')).toBeInTheDocument();
    expect(screen.getByText(/Payment records/)).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Delete completely' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'ANN@example.com' } });
    fireEvent.click(button);
    await waitFor(() => expect(onErased).toHaveBeenCalled());
  });

  it('should offer no delete button when something blocks it', async () => {
    h.preview.mockResolvedValue({ ...CLEAR, blockers: [{ code: 'in_deal', items: ['tx_7'] }] });
    open();
    expect(await screen.findByText(/part of a deal/)).toBeInTheDocument();
    expect(screen.getByText('tx_7')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete completely' })).not.toBeInTheDocument();
  });

  it('should say when it stopped part way', async () => {
    h.erase.mockRejectedValue(new ErasureError('failed', 'off-chain'));
    open();
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'ann@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete completely' }));
    expect(await screen.findByText(/safe to press delete again/)).toBeInTheDocument();
    expect(onErased).not.toHaveBeenCalled();
  });
});
