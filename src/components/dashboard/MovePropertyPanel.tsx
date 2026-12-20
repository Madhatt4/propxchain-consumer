// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactElement } from 'react';

import { ListingGallery } from '@/components/transaction/flow/ListingGallery';
import { ReportMap } from '@/components/transaction/report/ReportMap';
import { cn } from '@/lib/utils';
import { getRightmoveData } from '@/utils/rightmoveStorage';

import { usePostcodePoint } from './usePostcodePoint';

interface MovePropertyPanelProps {
  txId: string;
  address: string;
  postcode: string;
}

const MAP_CAPTION = 'Approximate location, from the postcode';

export function MovePropertyPanel({ txId, address, postcode }: MovePropertyPanelProps): ReactElement | null {
  const listing = getRightmoveData(txId);
  const point = usePostcodePoint(postcode.trim() || listing?.postcode);
  const hasMedia = (listing?.images?.length ?? 0) > 0 || Boolean(listing?.floorplanUrl);
  if (!hasMedia && !point) return null;
  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-3', hasMedia && point && 'md:grid-cols-2')} data-testid="move-property-panel">
      {hasMedia && listing && (
        <div className="min-w-0" data-testid="move-gallery">
          <ListingGallery images={listing.images ?? []} floorplanUrl={listing.floorplanUrl} address={listing.address || address} isCompact />
        </div>
      )}
      {point && (
        <ReportMap
          lat={point.lat}
          lng={point.lng}
          label={address}
          geometry={null}
          datasets={[]}
          variant="street"
          caption={MAP_CAPTION}
          heightClass="h-44"
        />
      )}
    </div>
  );
}
