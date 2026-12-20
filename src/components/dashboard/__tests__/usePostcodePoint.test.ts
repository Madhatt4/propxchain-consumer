// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePostcodePoint } from '../usePostcodePoint';

const svc = vi.hoisted(() => ({ isFullPostcode: vi.fn(), lookupPostcode: vi.fn() }));

vi.mock('@/services/postcodeService', () => ({ postcodeService: svc }));

describe('usePostcodePoint', () => {
  beforeEach(() => {
    svc.isFullPostcode.mockReset().mockReturnValue(true);
    svc.lookupPostcode.mockReset();
  });

  it('should return the coordinates for a full postcode', async () => {
    svc.lookupPostcode.mockResolvedValue({ latitude: 52.1, longitude: -0.3 });
    const { result } = renderHook(() => usePostcodePoint('AB1 2CD'));

    await waitFor(() => expect(result.current).toEqual({ lat: 52.1, lng: -0.3 }));
  });

  it('should not look anything up for an empty or partial postcode', () => {
    svc.isFullPostcode.mockReturnValue(false);
    const { result } = renderHook(() => usePostcodePoint('AB1'));

    expect(result.current).toBeNull();
    expect(svc.lookupPostcode).not.toHaveBeenCalled();
  });

  it('should return null when the postcode has no coordinates', async () => {
    svc.lookupPostcode.mockResolvedValue({ latitude: null, longitude: null });
    const { result } = renderHook(() => usePostcodePoint('AB1 2CD'));

    await waitFor(() => expect(svc.lookupPostcode).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it('should return null when the lookup fails', async () => {
    svc.lookupPostcode.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => usePostcodePoint('AB1 2CD'));

    await waitFor(() => expect(svc.lookupPostcode).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });
});
