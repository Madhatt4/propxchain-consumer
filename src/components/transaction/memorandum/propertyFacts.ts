// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { PropertyListing } from '@/types/listing.types';
import type { PropertyFacts } from './memorandumForms';
import { tenureCode } from './memorandumWords';

const RATING = /^[A-G]$/;

export function factsOf(listing: PropertyListing | null): PropertyFacts {
  const years = listing?.leaseYearsRemaining ?? 0;
  const rating = listing?.epcRating?.trim().toUpperCase() ?? '';
  return { tenure: tenureCode(listing?.tenure), leaseYears: Number.isInteger(years) && years > 0 ? years : null, epc: RATING.test(rating) ? rating : null };
}
