// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import MemorandumPage from '../MemorandumPage';

const listing = vi.hoisted(() => ({ sync: vi.fn() }));
vi.mock('@/components/navigation/UserPageFrame', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/utils/rightmoveStorage', () => ({ syncListingFromChain: listing.sync }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: async () => ({
        data: {
          route: 'direct', role: 'conveyancer', stage: 'ready', isExchanged: false, memorandumId: null, version: null, issuedAt: null, isOnLedger: false, signatures: [], signAs: [],
          canSend: false, canSign: false, hasNewTerms: false, myDetails: null,
          content: {
            agency: null, property: { address: '4 Goldfinch Drive, Sandy', tenure: null, titleNumber: null, leaseYears: null, epc: null }, price: 250000, deposit: null, sellers: [], buyers: [],
            sellerConveyancer: null, buyerConveyancer: null, sellerIsBuying: null, funding: null, position: null, conditions: null, notes: null, targetExchange: null, targetCompletion: null,
          },
        },
        error: null,
      }),
    },
  },
}));

function renderPage(): void {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/transaction/tx_1/memorandum']}><Routes><Route path="/transaction/:id/memorandum" element={<MemorandumPage />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MemorandumPage', () => {
  it('should show the property details on a draft before it is sent', async () => {
    listing.sync.mockResolvedValue({ tenure: 'leasehold', leaseYearsRemaining: 99, epcRating: 'c' });
    renderPage();
    expect(await screen.findByText('Leasehold, 99 years left')).toBeInTheDocument();
    expect(screen.getByText('C')).toBeInTheDocument();
    expect(screen.getByText('Draft, not sent yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the deal' })).toHaveAttribute('href', '/transaction/tx_1/flow');
  });

  it('should still open when the property details cannot be read', async () => {
    listing.sync.mockRejectedValue(new Error('offline'));
    renderPage();
    expect(await screen.findByText('4 Goldfinch Drive, Sandy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print or save as PDF' })).toBeInTheDocument();
  });
});
