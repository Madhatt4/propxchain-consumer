// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { ListingStatusBadge, STATUS_LABELS } from '../ListingStatusBadge';
import { PUBLIC_STATUSES } from '@/types/estateAgentListing.types';

describe('ListingStatusBadge', () => {
  it.each([
    ['sold_stc', 'Sold STC'],
    ['sold_stcm', 'Sold STCM'],
    ['reserved', 'Reserved'],
    ['under_offer', 'Under offer'],
    ['let_agreed', 'Let agreed'],
  ] as const)('should label %s as %s, matching Rightmove', (status, label) => {
    render(<ListingStatusBadge status={status} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('should have no exchanged status, which Rightmove does not carry', () => {
    expect(Object.keys(STATUS_LABELS)).not.toContain('exchanged');
    expect(PUBLIC_STATUSES).not.toContain('exchanged');
  });

  it('should show sold STCM and reserved listings publicly, like sold STC', () => {
    expect(PUBLIC_STATUSES).toEqual(expect.arrayContaining(['sold_stc', 'sold_stcm', 'reserved']));
  });
});
