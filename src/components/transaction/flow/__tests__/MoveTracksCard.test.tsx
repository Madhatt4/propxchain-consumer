// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MoveDeal, MovePair } from '@/lib/moveLinks';
import type { StageConfig } from '../../../../types/stage.types';
import type { ReactElement } from 'react';

const flow = vi.hoisted(() => ({ useTransactionFlow: vi.fn() }));
vi.mock('@/hooks/useTransactionFlow', () => flow);
vi.mock('@/hooks/usePackReadiness', () => ({ usePackReadiness: () => ({ readiness: { done: 2, total: 9 }, isLoading: false }) }));

vi.mock('@/hooks/useMoveBrief', () => ({ useMoveBrief: () => ({ kind: 'ready', brief: { lines: [], tasks: [], isEverySideChecked: true } }) }));

import { MoveTracksCard } from '../MoveTracksCard';

const PAIR: MovePair<MoveDeal> = {
  sale: { id: 'tx_1', propertyAddress: '1 Sale Road' },
  purchase: { id: 'tx_2', propertyAddress: '2 Purchase Lane' },
};
const BUYER_STAGES: StageConfig[] = [
  { id: 'buyer-1', order: 1, title: 'Property Matched', status: 'completed' } as StageConfig,
  { id: 'buyer-2', order: 2, title: 'Mortgage & Funding', status: 'active' } as StageConfig,
  { id: 'buyer-6', order: 6, title: 'Contract & Exchange', status: 'locked' } as StageConfig,
];
const SELLER_STAGES: StageConfig[] = [
  { id: 'seller-1', order: 1, title: 'List Property', status: 'completed' } as StageConfig,
  { id: 'seller-4', order: 4, title: 'Buyer Progress', status: 'watching' } as StageConfig,
];

function WhereAmI(): ReactElement {
  return <span data-testid="current-path">{useLocation().pathname}</span>;
}

function renderCard(currentDealId: string, pair: MovePair<MoveDeal> = PAIR): void {
  render(
    <MemoryRouter initialEntries={[`/transaction/${currentDealId}/flow`]}>
      <MoveTracksCard pair={pair} currentDealId={currentDealId} ownRoute={<div data-testid="own-route" />} />
      <WhereAmI />
    </MemoryRouter>,
  );
}

const loaded = (stages: StageConfig[], activeJourney: 'seller' | 'buyer'): object => ({
  stages, activeJourney, isLoading: false, error: null, accessDenied: false,
});

describe('MoveTracksCard', () => {
  beforeEach(() => {
    flow.useTransactionFlow.mockReset().mockReturnValue(loaded(BUYER_STAGES, 'buyer'));
  });

  it('should show the sale first and the purchase second, each named by its home', () => {
    renderCard('tx_1');

    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings[0]).toHaveTextContent('Your sale · 1 Sale Road · on this page');
    expect(headings[1]).toHaveTextContent('Your purchase · 2 Purchase Lane');
    expect(headings[1]).not.toHaveTextContent('on this page');
  });

  it('should keep the page\'s own route under its own heading and load the other deal for the second', () => {
    renderCard('tx_1');

    expect(screen.getByTestId('own-route')).toBeInTheDocument();
    expect(flow.useTransactionFlow).toHaveBeenCalledWith('tx_2');
    const other = screen.getByRole('group', { name: 'Your purchase, 2 Purchase Lane' });
    expect(within(other).getByText('Stage 2 · You are here')).toBeInTheDocument();
  });

  it('should load the sale as the second route when the page is the purchase', () => {
    flow.useTransactionFlow.mockReturnValue(loaded(SELLER_STAGES, 'seller'));

    renderCard('tx_2');

    expect(flow.useTransactionFlow).toHaveBeenCalledWith('tx_1');
    const other = screen.getByRole('group', { name: 'Your sale, 1 Sale Road' });
    expect(within(other).getByText('Stage 0 · 2 of 9')).toBeInTheDocument();
    expect(within(other).getByText('Stage 4 · Buyer side')).toBeInTheDocument();
    expect(within(other).queryByText('Buyer Progress')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })[1]).toHaveTextContent('Your purchase · 2 Purchase Lane · on this page');
  });

  it('should mark the home being viewed in the switch and link to the other', () => {
    renderCard('tx_1');

    const homes = within(screen.getByRole('navigation', { name: 'Switch between your sale and your purchase' }));
    expect(homes.getByRole('link', { name: 'Your sale' })).toHaveAttribute('aria-current', 'page');
    expect(homes.getByRole('link', { name: 'Your purchase' })).not.toHaveAttribute('aria-current');
    expect(homes.getByRole('link', { name: 'Your purchase' })).toHaveAttribute('href', '/transaction/tx_2/flow');
  });

  it('should open the other deal when a step on its route is pressed', () => {
    renderCard('tx_1');

    fireEvent.click(screen.getByRole('button', { name: /Mortgage & Funding/ }));

    expect(screen.getByTestId('current-path')).toHaveTextContent('/transaction/tx_2/flow');
  });

  it('should not present the other route as tabs of this page', () => {
    renderCard('tx_1');

    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Contract & Exchange/ })).toBeDisabled();
  });

  it('should say the other route is loading until it arrives', () => {
    flow.useTransactionFlow.mockReturnValue({ ...loaded([], 'buyer'), isLoading: true });

    renderCard('tx_1');

    expect(screen.getByRole('status')).toHaveTextContent('Loading this route');
  });

  it.each([
    ['fails to load', { error: 'boom' }],
    ['is refused', { accessDenied: true }],
  ])('should point at the switch when the other route %s', (_label, problem) => {
    flow.useTransactionFlow.mockReturnValue({ ...loaded(BUYER_STAGES, 'buyer'), ...problem });

    renderCard('tx_1');

    expect(screen.getByText('This route could not be loaded here. Use the switch above to open it.')).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('should say so when a home has no address yet', () => {
    renderCard('tx_1', { sale: { id: 'tx_1' }, purchase: PAIR.purchase });

    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('Your sale · address not set yet');
  });
});
