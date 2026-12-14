// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StageTabs } from '../StageTabs';

import type { StageConfig } from '../../../../types/stage.types';

const stages: StageConfig[] = [
  { id: 'seller-1', order: 1, title: 'List Property', status: 'completed' } as StageConfig,
  { id: 'seller-2', order: 2, title: 'Property Searches', status: 'active' } as StageConfig,
  { id: 'seller-3', order: 3, title: 'Property Info Forms', status: 'watching' } as StageConfig,
  { id: 'seller-5', order: 5, title: 'Conveyancer Review', status: 'locked' } as StageConfig,
];

function renderRoute(salesPackSummary?: string): HTMLElement[] {
  render(
    <StageTabs
      stages={stages}
      buyerSideOrder={4}
      salesPackSummary={salesPackSummary}
      activeStageId="seller-2"
      onSelect={() => undefined}
    />,
  );
  return screen.getAllByRole('tab');
}

const filledLinks = (tab: HTMLElement): number => tab.querySelectorAll('[aria-hidden="true"].bg-teal-600').length;

describe('StageTabs route strip', () => {
  it('should tell the person where they are in plain words', () => {
    const tabs = renderRoute();

    expect(tabs[0]).toHaveTextContent('Stage 1 · Completed');
    expect(tabs[1]).toHaveTextContent('Stage 2 · You are here');
    expect(tabs[2]).toHaveTextContent('Stage 3 · Waiting');
    expect(tabs[3]).toHaveTextContent('Stage 4 · Buyer side');
    expect(tabs[4]).toHaveTextContent('Stage 5 · To come');
  });

  it('should fill the line only after stages that are finished', () => {
    const tabs = renderRoute();

    expect(tabs.map(filledLinks)).toEqual([1, 0, 0, 0, 0]);
  });

  it('should draw no line after the last stage', () => {
    const tabs = renderRoute();

    expect(tabs[4].querySelector('[aria-hidden="true"]')).toBeNull();
  });

  it('should fill the line after the sales pack only once the pack is complete', () => {
    const partDone = renderRoute('6 of 9');
    expect(filledLinks(partDone[0])).toBe(0);
  });

  it('should fill the line after a complete sales pack', () => {
    const done = renderRoute('Complete');

    expect(filledLinks(done[0])).toBe(1);
  });

  it('should keep a stage that is still to come from being opened', () => {
    const tabs = renderRoute();

    expect(tabs[4]).toBeDisabled();
    expect(tabs[1]).toBeEnabled();
  });
});

describe('StageTabs sharing a card', () => {
  it('should drop its own card frame when another card holds it', () => {
    const { container } = render(
      <StageTabs stages={stages} activeStageId="seller-2" onSelect={() => undefined} isFrameless />,
    );

    expect(container.firstElementChild).not.toHaveClass('rounded-2xl');
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });

  it('should keep its card frame and its name by default', () => {
    const { container } = render(<StageTabs stages={stages} activeStageId="seller-2" onSelect={() => undefined} />);

    expect(container.firstElementChild).toHaveClass('rounded-2xl');
    expect(screen.getByRole('tablist', { name: 'Transaction stages' })).toBeInTheDocument();
  });

  it('should say You are here only on the first open stage when several are open', () => {
    const severalOpen = stages.map((stage) => (stage.id === 'seller-3' ? { ...stage, status: 'active' as const } : stage));
    render(<StageTabs stages={severalOpen} activeStageId="seller-2" onSelect={() => undefined} />);
    const tabs = screen.getAllByRole('tab');

    expect(tabs[1]).toHaveTextContent('Stage 2 · You are here');
    expect(tabs[2]).toHaveTextContent('Stage 3 · Also open');
    expect(screen.getAllByText(/You are here/)).toHaveLength(1);
  });

  it('should call the first step the seller’s pack when told the route is a purchase', () => {
    render(
      <StageTabs stages={stages} salesPackSummary="0 of 8" salesPackTitle="Seller’s pack" activeStageId={null} onSelect={() => undefined} />,
    );

    expect(screen.getAllByRole('tab')[0]).toHaveTextContent('Seller’s pack');
    expect(screen.queryByText('Sales pack')).not.toBeInTheDocument();
  });
});
