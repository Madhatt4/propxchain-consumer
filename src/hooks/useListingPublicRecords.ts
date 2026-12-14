// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { lookupBroadband } from '@/services/broadband.service';
import { getPropertyIntelligence } from '@/services/propertyIntelligenceService';
import { homeAddressKey } from '@/utils/homeAddress';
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
  return row ? `${row.id}|${homeAddressKey(row.listing)}` : null;
}

interface HomeRecords {
  key: string | null;
  records: PublicRecordFacts;
  status: PublicRecordsStatus;
}

export function useListingPublicRecords(row: AgentListingRow | null): UseListingPublicRecordsResult {
  const key = homeKey(row);
  const saved = useMemo(() => (row ? seedRecords(normalizeMaterialInfo(row.material_info)) : {}), [row]);
  const [checked, setChecked] = useState<HomeRecords | null>(null);
  const openKey = useRef(key);
  const { records, status } = checked?.key === key ? checked : { records: saved, status: 'idle' as const };

  useEffect(() => {
    openKey.current = key;
    return (): void => { openKey.current = null; };
  }, [key]);

  const checkPublicRecords = useCallback(async (): Promise<void> => {
    const listing = row?.listing;
    const settle = (next: PublicRecordsStatus, change: (held: PublicRecordFacts) => PublicRecordFacts = (held) => held): void => {
      if (openKey.current !== key) return;
      setChecked((held) => ({ key, records: change(held?.key === key ? held.records : saved), status: next }));
    };
    if (!listing || !listing.postcode.trim()) {
      settle('none');
      return;
    }
    settle('checking');
    try {
      const addressLine = listing.addressLine1 ?? listing.address;
      const [report, broadband] = await Promise.all([
        getPropertyIntelligence(listing.postcode, addressLine, listing.uprn ?? undefined),
        lookupBroadband({ postcode: listing.postcode, address: listing.address }),
      ]);
      const facts = publicRecordFacts(report, addressLine, broadband);
      const isSavedSpeedWrong = broadband === 'no-match' && saved.broadband !== undefined;
      settle(Object.keys(facts).length > 0 || isSavedSpeedWrong ? 'found' : 'none', ({ broadband: heldSpeed, ...others }) => ({
        ...others,
        ...(broadband === 'unavailable' && heldSpeed !== undefined ? { broadband: heldSpeed } : {}),
        ...facts,
      }));
    } catch {
      settle('failed');
    }
  }, [row, key, saved]);

  return { records, status, checkPublicRecords };
}
