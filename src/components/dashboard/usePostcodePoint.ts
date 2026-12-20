// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useState } from 'react';

import { postcodeService } from '@/services/postcodeService';

export interface PostcodePoint {
  lat: number;
  lng: number;
}

export function usePostcodePoint(postcode: string | null | undefined): PostcodePoint | null {
  const [point, setPoint] = useState<PostcodePoint | null>(null);
  useEffect(() => {
    setPoint(null);
    const code = postcode?.trim();
    if (!code || !postcodeService.isFullPostcode(code)) return undefined;
    let cancelled = false;
    postcodeService
      .lookupPostcode(code)
      .then((result) => {
        if (cancelled || result?.latitude == null || result.longitude == null) return;
        setPoint({ lat: result.latitude, lng: result.longitude });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [postcode]);
  return point;
}
