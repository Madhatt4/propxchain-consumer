// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { PropertyListing } from '@/types/listing.types';

function tidy(text: string | undefined): string {
  return (text ?? '').replace(/[\s,]+/g, ' ').trim().toLowerCase();
}

export function homeAddressKey(listing: Partial<Pick<PropertyListing, 'address' | 'postcode'>> | null | undefined): string {
  return `${tidy(listing?.postcode)}|${tidy(listing?.address)}`;
}
