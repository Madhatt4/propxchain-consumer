// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect } from 'vitest';
import { resolveActiveStageId } from '../resolveActiveStageId';
import { BUYER_SIDE_TAB_ID, SALES_PACK_TAB_ID } from '../StageTabs';

const SELLER_STAGES = [
  { id: 'seller-1', status: 'completed' as const },
  { id: 'seller-2', status: 'active' as const },
];
const BUYER_STAGES = [
  { id: 'buyer-1', status: 'completed' as const },
  { id: 'buyer-2', status: 'active' as const },
];

describe('resolveActiveStageId', () => {
  it('should open a seller on the sales pack when they have not chosen a stage', () => {
    expect(resolveActiveStageId(null, 'seller', SELLER_STAGES)).toBe(SALES_PACK_TAB_ID);
  });

  it('should keep the stage a seller clicked', () => {
    expect(resolveActiveStageId('seller-2', 'seller', SELLER_STAGES)).toBe('seller-2');
  });

  it('should keep the buyer side tab for a seller who clicked it', () => {
    expect(resolveActiveStageId(BUYER_SIDE_TAB_ID, 'seller', SELLER_STAGES)).toBe(BUYER_SIDE_TAB_ID);
  });

  it('should open a buyer on their first active stage', () => {
    expect(resolveActiveStageId(null, 'buyer', BUYER_STAGES)).toBe('buyer-2');
  });

  it('should open a buyer on the first stage when none is active', () => {
    expect(resolveActiveStageId(null, 'buyer', [{ id: 'buyer-1', status: 'locked' }])).toBe('buyer-1');
  });

  it('should keep the sales pack for a buyer who clicked it', () => {
    expect(resolveActiveStageId(SALES_PACK_TAB_ID, 'buyer', BUYER_STAGES)).toBe(SALES_PACK_TAB_ID);
  });

  it('should fall back to the journey default when the chosen stage is no longer shown', () => {
    expect(resolveActiveStageId('seller-9', 'seller', SELLER_STAGES)).toBe(SALES_PACK_TAB_ID);
    expect(resolveActiveStageId(BUYER_SIDE_TAB_ID, 'buyer', BUYER_STAGES)).toBe('buyer-2');
  });

  it('should return nothing for a buyer with no stages', () => {
    expect(resolveActiveStageId(null, 'buyer', [])).toBeNull();
  });
});
