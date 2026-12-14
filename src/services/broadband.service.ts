// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '../lib/supabase';

export interface BroadbandCoverage {
  maxDownMbps: number;
  maxUpMbps: number | null;
}

export interface BroadbandLookup {
  postcode: string;
  addressLine?: string;
  uprn?: string;
}

function isCoverage(value: unknown): value is BroadbandCoverage {
  if (typeof value !== 'object' || value === null) return false;
  const { maxDownMbps, maxUpMbps } = value as Record<string, unknown>;
  return typeof maxDownMbps === 'number' && (maxUpMbps === null || typeof maxUpMbps === 'number');
}

export async function lookupBroadband(lookup: BroadbandLookup): Promise<BroadbandCoverage | null> {
  try {
    const { data, error } = await supabase.functions.invoke<unknown>('broadband-lookup', { body: lookup });
    return !error && isCoverage(data) ? data : null;
  } catch {
    return null;
  }
}
