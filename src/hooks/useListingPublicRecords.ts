// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useCallback, useEffect, useRef, useState } from 'react';

import { lookupBroadband } from '@/services/broadband.service';
import { getPropertyIntelligence } from '@/services/propertyIntelligenceService';
import { normalizeMaterialInfo } from '@/utils/materialInfo';
import { publicRecordFacts, seedRecords } from '@/utils/materialInfoFromRecords';
import type { AgentListingRow } from '@/types/estateAgentListing.types';
import type { PublicRecordFacts } from '@/types/materialInfo.types';

export type PublicRecordsStatus = 'idle' | 'checking' | 'found' | 'none' | 'failed';

export interface UseListingPublicRecordsResult {
  records: PublicRecordFacts;
  status: PublicRecordsStatus;
  checkPublicRecords: () => Promise<void>;
}

function homeKey(row: AgentListingRow | null): string | null {
  return row ? [row.id, row.listing?.postcode, row.listing?.address].join('|') : null;
}

export function useListingPublicRecords(row: AgentListingRow | null): UseListingPublicRecordsResult {
  const [records, setRecords] = useState<PublicRecordFacts>({});
  const [status, setStatus] = useState<PublicRecordsStatus>('idle');
  const key = homeKey(row);
  const currentKey = useRef(key);

  useEffect(() => {
    currentKey.current = key;
    if (row) setRecords(seedRecords(normalizeMaterialInfo(row.material_info)));
    setStatus('idle');
    return (): void => { currentKey.current = null; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const checkPublicRecords = useCallback(async (): Promise<void> => {
    const listing = row?.listing;
    if (!listing || !listing.postcode.trim()) {
      setStatus('none');
      return;
    }
    const isStale = (): boolean => currentKey.current !== key;
    setStatus('checking');
    try {
      const addressLine = listing.addressLine1 ?? listing.address;
      const uprn = listing.uprn ?? undefined;
      const [report, broadband] = await Promise.all([
        getPropertyIntelligence(listing.postcode, addressLine, uprn),
        lookupBroadband({ postcode: listing.postcode, address: listing.address, uprn }),
      ]);
      const facts = publicRecordFacts(report, addressLine, broadband);
      if (isStale()) return;
      setRecords((previous) => ({ ...previous, ...facts }));
      setStatus(Object.keys(facts).length > 0 ? 'found' : 'none');
    } catch {
      if (!isStale()) setStatus('failed');
    }
  }, [row, key]);

  return { records, status, checkPublicRecords };
}
