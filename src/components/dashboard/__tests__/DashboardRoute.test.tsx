// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DashboardRoute, type RouteMove } from '../DashboardRoute';

const flow = vi.hoisted(() => ({ useTransactionFlow: vi.fn() }));
const navigate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useTransactionFlow', () => flow);
vi.mock('../MovePropertyPanel', () => ({
  MovePropertyPanel: ({ txId, postcode }: { txId: string; postcode: string }) => <div>PROPERTY {txId} {postcode}</div>,
}));
vi.mock('@/components/common/NextStepCard', () => ({
  default: ({ txId, onAction }: { txId: string; onAction?: () => void }) => (
    <button type="button" onClick={onAction}>NEXT STEP {txId}</button>
  ),
}));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));

const stageOf = (id: string, order: number, status: 'completed' | 'active' | 'locked') => ({
  id,
  order,
  title: `Stage ${id}`,
  description: '',
  status,
  journeyRole: 'seller' as const,
  prerequisiteStageIds: [],
  hasProviderMarketplace: false,
  serviceMode: 'mock' as const,
});

const SELLING: RouteMove = { id: 'tx-1', address: '1 High Street', role: 'seller', postcode: 'AB1 2CD' };
const BUYING: RouteMove = { id: 'tx-2', address: '2 Low Road', role: 'buyer' };

const renderRoute = (moves: RouteMove[]) => render(<MemoryRouter><DashboardRoute moves={moves} /></MemoryRouter>);

describe('DashboardRoute', () => {
  beforeEach(() => {
    navigate.mockReset();
    flow.useTransactionFlow.mockReset();
    flow.useTransactionFlow.mockReturnValue({
      stages: [stageOf('a', 1, 'completed'), stageOf('b', 2, 'active')],
      isLoading: false,
      error: null,
      accessDenied: false,
    });
  });

  it('should offer a single Add your property step when there are no moves', () => {
    renderRoute([]);

    expect(screen.getByRole('button', { name: /add your property/i })).toBeInTheDocument();
    expect(screen.queryByTestId('move-route-strip')).not.toBeInTheDocument();
  });

  it('should send Add your property to start-transaction', () => {
    renderRoute([]);
    fireEvent.click(screen.getByRole('button', { name: /add your property/i }));

    expect(navigate).toHaveBeenCalledWith('/start-transaction');
  });

  it('should show the route and the next step for a single move without tabs', () => {
    renderRoute([SELLING]);

    expect(screen.getByText('Stage 2 of 2 · Stage b')).toBeInTheDocument();
    expect(screen.getByText('NEXT STEP tx-1')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('should give each move its own tab and switch the route when one is chosen', () => {
    renderRoute([SELLING, BUYING]);

    expect(screen.getAllByRole('tab')).toHaveLength(2);
    fireEvent.click(screen.getByRole('tab', { name: /buying/i }));

    expect(screen.getByText('NEXT STEP tx-2')).toBeInTheDocument();
    expect(flow.useTransactionFlow).toHaveBeenLastCalledWith('tx-2');
  });

  it('should pass the active move to the property panel', () => {
    renderRoute([SELLING, BUYING]);
    expect(screen.getByText('PROPERTY tx-1 AB1 2CD')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /buying/i }));

    expect(screen.getByText('PROPERTY tx-2')).toBeInTheDocument();
  });

  it('should open the deal flow when the next step is chosen', () => {
    renderRoute([SELLING]);
    fireEvent.click(screen.getByText('NEXT STEP tx-1'));

    expect(navigate).toHaveBeenCalledWith('/transaction/tx-1/flow');
  });

  it('should say the route could not load when the flow read fails', () => {
    flow.useTransactionFlow.mockReturnValue({ stages: [], isLoading: false, error: 'boom', accessDenied: false });
    renderRoute([SELLING]);

    expect(screen.getByText(/route could not load/i)).toBeInTheDocument();
  });

  it('should show no route when the viewer is not a party to the deal', () => {
    flow.useTransactionFlow.mockReturnValue({ stages: [], isLoading: false, error: null, accessDenied: true });
    renderRoute([SELLING]);

    expect(screen.queryByTestId('move-route-strip')).not.toBeInTheDocument();
  });
});
