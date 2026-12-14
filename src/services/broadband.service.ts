// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '../lib/supabase';

export interface BroadbandCoverage {
  maxDownMbps: number;
  maxUpMbps: number | null;
}

export interface BroadbandLookup {
  postcode: string;
  address: string;
}

export type BroadbandAnswer = BroadbandCoverage | 'no-match' | 'unavailable';

function isSpeed(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isCoverage(value: unknown): value is BroadbandCoverage {
  if (typeof value !== 'object' || value === null) return false;
  const { maxDownMbps, maxUpMbps } = value as Record<string, unknown>;
  return isSpeed(maxDownMbps) && (maxUpMbps === null || isSpeed(maxUpMbps));
}

export async function lookupBroadband(lookup: BroadbandLookup): Promise<BroadbandAnswer> {
  try {
    const { data, error } = await supabase.functions.invoke<unknown>('broadband-lookup', { body: lookup });
    if (error) return 'unavailable';
    if (data === null) return 'no-match';
    return isCoverage(data) ? data : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
