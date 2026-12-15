// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const user = { id: 'user-1', user_metadata: {} as Record<string, unknown> };
vi.mock('@/stores/authStore', () => ({
  useAuthStore: <T,>(selector: (s: { supabaseUser: typeof user }) => T): T => selector({ supabaseUser: user }),
}));

const memberships = { data: [] as Array<{ organisationType: string }>, isLoading: false };
vi.mock('@/router/useMembershipsQuery', () => ({ useMembershipsQuery: () => memberships }));

const panel = { data: false as boolean | undefined, isLoading: false };
vi.mock('@/router/useConveyancerPanelQuery', () => ({ useConveyancerPanelQuery: () => panel }));

import { usePortalKindsQuery } from '../usePortalSections';

describe('usePortalKindsQuery', () => {
  beforeEach(() => {
    memberships.data = [];
    panel.data = false;
    panel.isLoading = false;
    user.user_metadata = {};
  });

  it('should count a firm on the conveyancer panel as a conveyancer with no role or organisation', () => {
    panel.data = true;
    const { result } = renderHook(() => usePortalKindsQuery());
    expect(result.current.kinds).toEqual(['conveyancer']);
  });

  it('should give a roleless user with no panel row and no firm no portal', () => {
    const { result } = renderHook(() => usePortalKindsQuery());
    expect(result.current.kinds).toEqual([]);
  });

  it('should stay loading until the panel read answers', () => {
    panel.isLoading = true;
    panel.data = undefined;
    const { result } = renderHook(() => usePortalKindsQuery());
    expect(result.current.isLoading).toBe(true);
  });
});
