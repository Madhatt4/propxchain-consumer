// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DashboardRoute, type RouteMove } from '../DashboardRoute';

const navigate = vi.hoisted(() => vi.fn());

vi.mock('../ActiveMove', () => ({
  ActiveMove: ({ move }: { move: RouteMove }) => <div>ACTIVE {move.id} {move.postcode}</div>,
}));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));

const SELLING: RouteMove = { id: 'tx-1', address: '1 High Street', role: 'seller', postcode: 'AB1 2CD' };
const BUYING: RouteMove = { id: 'tx-2', address: '2 Low Road', role: 'buyer' };

const renderRoute = (moves: RouteMove[]) => render(<MemoryRouter><DashboardRoute moves={moves} /></MemoryRouter>);

describe('DashboardRoute', () => {
  beforeEach(() => navigate.mockReset());

  it('should offer a single Add your property step when there are no moves', () => {
    renderRoute([]);

    expect(screen.getByRole('button', { name: /add your property/i })).toBeInTheDocument();
    expect(screen.queryByText(/ACTIVE/)).not.toBeInTheDocument();
  });

  it('should send Add your property to start-transaction', () => {
    renderRoute([]);
    fireEvent.click(screen.getByRole('button', { name: /add your property/i }));

    expect(navigate).toHaveBeenCalledWith('/start-transaction');
  });

  it('should show the one move without tabs', () => {
    renderRoute([SELLING]);

    expect(screen.getByText('ACTIVE tx-1 AB1 2CD')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('should give each move its own tab and switch the active move when one is chosen', () => {
    renderRoute([SELLING, BUYING]);

    expect(screen.getAllByRole('tab')).toHaveLength(2);
    fireEvent.click(screen.getByRole('tab', { name: /buying/i }));

    expect(screen.getByText(/ACTIVE tx-2/)).toBeInTheDocument();
  });
});
