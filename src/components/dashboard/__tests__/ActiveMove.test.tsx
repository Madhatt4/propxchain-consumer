// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ActiveMove } from '../ActiveMove';

import type { DealStall } from '@/services/stall.service';

const mocks = vi.hoisted(() => ({
  useTransactionFlow: vi.fn(),
  useMoveStalls: vi.fn(),
  useMoveSnapshot: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('@/hooks/useTransactionFlow', () => ({ useTransactionFlow: mocks.useTransactionFlow }));
vi.mock('../useMoveStalls', () => ({ useMoveStalls: mocks.useMoveStalls }));
vi.mock('../useMoveSnapshot', () => ({ useMoveSnapshot: mocks.useMoveSnapshot }));
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => ({ principalId: 'principal-1' }) }));
vi.mock('../MovePropertyPanel', () => ({ MovePropertyPanel: ({ txId }: { txId: string }) => <div>PROPERTY {txId}</div> }));
vi.mock('@/components/common/NextStepCard', () => ({
  default: ({ txId, onAction }: { txId: string; onAction?: () => void }) => (
    <button type="button" onClick={onAction}>NEXT STEP {txId}</button>
  ),
}));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => mocks.navigate,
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

const stall = (owner: DealStall['owner'], days: number, label = 'enquiries waiting for an answer'): DealStall => ({
  signal: `sig-${owner}`,
  owner,
  since: '2026-12-01T00:00:00Z',
  days,
  label,
  detail: {},
});

const MOVE = { id: 'tx-1', address: '1 High Street', role: 'seller' as const, postcode: 'AB1 2CD' };

const flowOf = (over: Record<string, unknown> = {}) => ({
  stages: [stageOf('a', 1, 'completed'), stageOf('b', 2, 'active')],
  isLoading: false,
  error: null,
  accessDenied: false,
  dealSide: 'seller',
  ...over,
});

const renderMove = () => render(<MemoryRouter><ActiveMove move={MOVE} /></MemoryRouter>);

describe('ActiveMove', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.useTransactionFlow.mockReset().mockReturnValue(flowOf());
    mocks.useMoveStalls.mockReset().mockReturnValue({ stalls: [], stage: null, isReady: true });
    mocks.useMoveSnapshot.mockReset().mockReturnValue(null);
  });

  it('should show the route, the next step and the property for the move', () => {
    renderMove();

    expect(screen.getByText('Stage 2 of 2 · Stage b')).toBeInTheDocument();
    expect(screen.getByText('NEXT STEP tx-1')).toBeInTheDocument();
    expect(screen.getByText('PROPERTY tx-1')).toBeInTheDocument();
  });

  it('should open the deal flow when the next step is chosen', () => {
    renderMove();
    fireEvent.click(screen.getByText('NEXT STEP tx-1'));

    expect(mocks.navigate).toHaveBeenCalledWith('/transaction/tx-1/flow');
  });

  it('should say the route could not load when the flow read fails', () => {
    mocks.useTransactionFlow.mockReturnValue(flowOf({ stages: [], error: 'boom' }));
    renderMove();

    expect(screen.getByText(/route could not load/i)).toBeInTheDocument();
  });

  it('should show no route when the viewer is not a party to the deal', () => {
    mocks.useTransactionFlow.mockReturnValue(flowOf({ stages: [], accessDenied: true }));
    renderMove();

    expect(screen.queryByTestId('move-route-strip')).not.toBeInTheDocument();
  });

  it('should list who the deal is waiting on, longest first, leaving out what is owed by the viewer', () => {
    mocks.useMoveStalls.mockReturnValue({
      stalls: [stall('seller', 20), stall('buyer_conveyancer', 4), stall('estate_agent', 9)],
      stage: null,
      isReady: true,
    });
    renderMove();

    const lines = screen.getByTestId('waiting-on').querySelectorAll('li');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveTextContent("Waiting on the estate agent: enquiries waiting for an answer, 9 days");
    expect(lines[1]).toHaveTextContent("Waiting on the buyer's conveyancer");
  });

  it('should show nothing about waiting when nobody else is holding the deal up', () => {
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('seller', 3)], stage: null, isReady: true });
    renderMove();

    expect(screen.queryByTestId('waiting-on')).not.toBeInTheDocument();
  });

  it('should show what changed since the last visit', () => {
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('buyer', 2)], stage: null, isReady: true });
    mocks.useMoveSnapshot.mockReturnValue({ at: Date.parse('2026-12-18T10:00:00Z'), stage: null, stalls: [] });
    renderMove();

    expect(screen.getByTestId('since-last-looked')).toHaveTextContent('New: Waiting on the buyer: enquiries waiting for an answer');
  });

  it('should hold back both panels until the viewer side is known', () => {
    mocks.useTransactionFlow.mockReturnValue(flowOf({ dealSide: 'other' }));
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('buyer', 2)], stage: null, isReady: true });
    mocks.useMoveSnapshot.mockReturnValue({ at: Date.parse('2026-12-18T10:00:00Z'), stage: null, stalls: [] });
    renderMove();

    expect(screen.queryByTestId('waiting-on')).not.toBeInTheDocument();
    expect(screen.queryByTestId('since-last-looked')).not.toBeInTheDocument();
  });

  it('should hold back both panels when the flow errored or access was denied', () => {
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('buyer', 2)], stage: null, isReady: true });
    mocks.useMoveSnapshot.mockReturnValue({ at: Date.parse('2026-12-18T10:00:00Z'), stage: null, stalls: [] });
    mocks.useTransactionFlow.mockReturnValue(flowOf({ error: 'boom' }));
    const { unmount } = renderMove();
    expect(screen.queryByTestId('waiting-on')).not.toBeInTheDocument();
    expect(screen.queryByTestId('since-last-looked')).not.toBeInTheDocument();
    unmount();

    mocks.useTransactionFlow.mockReturnValue(flowOf({ accessDenied: true }));
    renderMove();
    expect(screen.queryByTestId('waiting-on')).not.toBeInTheDocument();
    expect(screen.queryByTestId('since-last-looked')).not.toBeInTheDocument();
  });

  it('should not record a snapshot while the flow is errored or access is denied', () => {
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('buyer', 2)], stage: null, isReady: true });
    mocks.useTransactionFlow.mockReturnValue(flowOf({ accessDenied: true }));
    renderMove();

    expect(mocks.useMoveSnapshot).toHaveBeenLastCalledWith('principal-1', 'tx-1', null);
  });

  it('should record a snapshot once the side is known and the stalls have loaded', () => {
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('buyer', 2)], stage: null, isReady: true });
    renderMove();

    expect(mocks.useMoveSnapshot.mock.lastCall?.[2]).toMatchObject({ stalls: [{ owner: 'buyer' }] });
  });

  it('should hold back both panels while the flow is still loading', () => {
    mocks.useTransactionFlow.mockReturnValue(flowOf({ isLoading: true }));
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('buyer', 2)], stage: null, isReady: true });
    renderMove();

    expect(screen.queryByTestId('waiting-on')).not.toBeInTheDocument();
  });

  it('should show nothing on a first visit', () => {
    mocks.useMoveStalls.mockReturnValue({ stalls: [stall('buyer', 2)], stage: null, isReady: true });
    renderMove();

    expect(screen.queryByTestId('since-last-looked')).not.toBeInTheDocument();
  });
});
