// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { SaleAgreedLine } from '../SaleAgreedLine';

const db = vi.hoisted(() => ({ row: null as Record<string, unknown> | null, saveError: null as { message: string } | null, rpc: vi.fn(), invoke: vi.fn() }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: async (name: string, args: unknown) => {
      db.rpc(name, args);
      if (name === 'record_sale_agreed') return { data: db.saveError ? null : NEW_ID, error: db.saveError };
      return { data: db.row ? [db.row] : [], error: null };
    },
    functions: { invoke: async (fn: string, options: unknown) => { db.invoke(fn, options); return { data: { recorded: true }, error: null }; } },
  },
}));

const NEW_ID = 'b7c8d9e0-0000-4000-8000-000000000003';
const OLD_ID = 'b7c8d9e0-0000-4000-8000-000000000004';
const row = (patch: Record<string, unknown> = {}) => ({ agreed_on: '2026-12-01', source: 'seller_side', recorded_role: 'seller_conveyancer', firm_name: 'Smith & Co', can_record: true, locked_by: null, unanchored: [], ...patch });
const saves = () => db.rpc.mock.calls.filter(([name]) => name === 'record_sale_agreed').map(([, args]) => args);

function renderIt() {
  return render(<SaleAgreedLine transactionId="tx-1" />);
}

describe('SaleAgreedLine', () => {
  beforeEach(() => { db.row = row(); db.saveError = null; db.rpc.mockReset(); db.invoke.mockReset(); });

  it('should show everyone the date and who entered it, without a change button for a reader', async () => {
    db.row = row({ can_record: false });
    renderIt();
    expect(await screen.findByText(/1 December 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Smith & Co, the seller's conveyancer/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('should show nothing to a reader when there is no date', async () => {
    db.row = row({ agreed_on: null, recorded_role: null, firm_name: null, can_record: false });
    const { container } = renderIt();
    await waitFor(() => expect(db.rpc).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('should save a first date and send it to the audit trail', async () => {
    db.row = row({ agreed_on: null, recorded_role: null, firm_name: null });
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Add date' }));
    fireEvent.change(screen.getByLabelText('Sale agreed on'), { target: { value: '2026-12-05' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saves()).toEqual([{ p_transaction_id: 'tx-1', p_agreed_on: '2026-12-05' }]));
    await waitFor(() => expect(db.invoke).toHaveBeenCalledWith('deal-attest', { body: { kind: 'sale_agreed', recordId: NEW_ID } }));
  });

  it('should remove the date', async () => {
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove date' }));
    await waitFor(() => expect(saves()).toEqual([{ p_transaction_id: 'tx-1', p_agreed_on: null }]));
  });

  it('should keep the form open and say why when the server refuses', async () => {
    db.saveError = { message: 'The date cannot be in the future' };
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The date cannot be in the future');
    expect(screen.getByLabelText('Sale agreed on')).toBeInTheDocument();
    expect(db.invoke).not.toHaveBeenCalled();
  });

  it('should resend an entry the audit trail is missing', async () => {
    db.row = row({ unanchored: [OLD_ID] });
    renderIt();
    await waitFor(() => expect(db.invoke).toHaveBeenCalledWith('deal-attest', { body: { kind: 'sale_agreed', recordId: OLD_ID } }));
  });
});
