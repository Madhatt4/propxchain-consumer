// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useBuyerInviteState } from '../useBuyerInviteState';

const mock = vi.hoisted(() => ({ parties: {} as Record<string, unknown>, sale: {} as Record<string, unknown> }));
vi.mock('@/hooks/useDealSide', () => ({ useDealParties: () => mock.parties }));
vi.mock('@/hooks/useDirectSale', () => ({ useDirectSale: () => mock.sale }));

const view = (): string => renderHook(() => useBuyerInviteState('tx_1')).result.current;

describe('useBuyerInviteState', () => {
  beforeEach(() => {
    mock.parties = { parties: { seller: 'p-seller', buyer: 'p-seller' }, principal: 'p-seller', isPending: false, isError: false };
    mock.sale = { data: { runBy: 'seller' }, isPending: false, isError: false };
  });

  it('should send a seller with no agency to the offer card', () => {
    expect(view()).toBe('acceptOffer');
  });

  it('should share the code only where an agency or a reservation runs the sale', () => {
    mock.sale = { ...mock.sale, data: { runBy: 'others' } };
    expect(view()).toBe('share');
  });

  it.each(['unknown', 'nobody'])('should not point to an offer card that will not be there (%s)', (runBy) => {
    mock.sale = { ...mock.sale, data: { runBy } };
    expect(view()).toBe('unavailable');
  });

  it('should never show the code when either read fails', () => {
    mock.sale = { data: undefined, isPending: false, isError: true };
    expect(view()).toBe('unavailable');
    mock.parties = { ...mock.parties, isError: true };
    expect(view()).toBe('unavailable');
  });
});
