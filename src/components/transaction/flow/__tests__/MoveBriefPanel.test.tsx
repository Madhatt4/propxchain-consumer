// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MoveDeal, MovePair } from '@/lib/moveLinks';
import type { ReactElement } from 'react';

const service = vi.hoisted(() => ({ getNextStep: vi.fn() }));
vi.mock('@/services/next-step.service', () => service);

import { MoveBriefPanel } from '../MoveBriefPanel';

const PAIR: MovePair<MoveDeal> = {
  sale: { id: 'tx_1', propertyAddress: '1 Sale Road' },
  purchase: { id: 'tx_2', propertyAddress: '2 Purchase Lane' },
};
const blocked = (label: string, action: string, displayLabel: string): object => ({
  ok: { blocker: action, blockerLabel: label, why: '', urgency: 'soon', partial: false, options: [{ action, displayLabel, whyThis: 'Why it helps' }] },
});
const UP_TO_DATE = { ok: { blocker: 'none', blockerLabel: "You're up to date", why: '', urgency: 'later', partial: false, options: [] } };

function panel(refreshKey: number): ReactElement {
  return (
    <MemoryRouter>
      <MoveBriefPanel pair={PAIR} currentHome="purchase" refreshKey={refreshKey} />
    </MemoryRouter>
  );
}

function renderPanel(): void {
  render(panel(0));
}

describe('MoveBriefPanel', () => {
  beforeEach(() => {
    service.getNextStep.mockReset();
  });

  it('should show one brief and one task list covering both deals', async () => {
    service.getNextStep.mockImplementation(async (id: string) =>
      id === 'tx_1' ? blocked('Searches not ordered', 'order_searches', 'Order your searches') : blocked('Funding not confirmed', 'confirm_funding', 'Confirm your funding'));

    renderPanel();

    const brief = await screen.findByRole('region', { name: 'Where your move is up to' });
    expect(within(brief).getByText('Searches not ordered.', { exact: false })).toBeInTheDocument();
    expect(within(brief).getByText('Funding not confirmed.', { exact: false })).toBeInTheDocument();
    const tasks = within(screen.getByRole('region', { name: 'What you can do next' })).getAllByRole('listitem');
    expect(tasks).toHaveLength(2);
    expect(within(tasks[0]).getByText('Order your searches')).toBeInTheDocument();
    expect(within(tasks[0]).getByRole('link', { name: 'Open your sale' })).toHaveAttribute('href', '/transaction/tx_1/flow');
    expect(within(tasks[1]).getByText('On this page')).toBeInTheDocument();
    expect(within(tasks[1]).queryByRole('link')).toBeNull();
  });

  it('should say nothing is needed when neither deal is held up', async () => {
    service.getNextStep.mockResolvedValue(UP_TO_DATE);

    renderPanel();

    expect(await screen.findByText('Nothing is needed from you today.')).toBeInTheDocument();
  });

  it('should still show the other side when one deal cannot be read', async () => {
    service.getNextStep.mockImplementation(async (id: string) =>
      id === 'tx_1' ? { err: { code: 'unknown', message: 'down' } } : blocked('Funding not confirmed', 'confirm_funding', 'Confirm your funding'));

    renderPanel();

    expect(await screen.findByText('We could not check this side just now.', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Confirm your funding')).toBeInTheDocument();
  });

  it('should not say nothing is needed when a side could not be read', async () => {
    service.getNextStep.mockImplementation(async (id: string) => (id === 'tx_1' ? { err: { code: 'unknown', message: 'down' } } : UP_TO_DATE));

    renderPanel();

    expect(await screen.findByText('We could not check both sides', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText('Nothing is needed from you today.')).toBeNull();
  });

  it('should read both deals again when the page says something changed, keeping the list up meanwhile', async () => {
    service.getNextStep.mockResolvedValue(blocked('Funding not confirmed', 'confirm_funding', 'Confirm your funding'));
    const view = render(panel(0));
    await screen.findAllByText('Confirm your funding');
    service.getNextStep.mockResolvedValue(UP_TO_DATE);

    view.rerender(panel(1));

    expect(screen.queryByRole('status')).toBeNull();
    expect(await screen.findByText('Nothing is needed from you today.')).toBeInTheDocument();
    expect(service.getNextStep).toHaveBeenCalledTimes(4);
  });

  it('should say it is checking while the two deals load', () => {
    service.getNextStep.mockReturnValue(new Promise(() => undefined));

    renderPanel();

    expect(screen.getByRole('status')).toHaveTextContent('Checking where your move is up to');
  });
});
