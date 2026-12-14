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
  uprn?: string;
}

function isSpeed(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isCoverage(value: unknown): value is BroadbandCoverage {
  if (typeof value !== 'object' || value === null) return false;
  const { maxDownMbps, maxUpMbps } = value as Record<string, unknown>;
  return isSpeed(maxDownMbps) && (maxUpMbps === null || isSpeed(maxUpMbps));
}

export async function lookupBroadband(lookup: BroadbandLookup): Promise<BroadbandCoverage | null> {
  try {
    const { data, error } = await supabase.functions.invoke<unknown>('broadband-lookup', { body: lookup });
    return !error && isCoverage(data) ? data : null;
  } catch {
    return null;
  }
}
