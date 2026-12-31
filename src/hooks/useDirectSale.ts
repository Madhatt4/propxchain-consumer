// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { fetchDirectSale, type DirectSale } from '@/services/directOffer.service';

export const directSaleKey = (transactionId: string | null | undefined): readonly unknown[] => ['direct-sale', transactionId];

export function useDirectSale(transactionId: string | null | undefined, isEnabled = true): UseQueryResult<DirectSale> {
  return useQuery({
    queryKey: directSaleKey(transactionId),
    enabled: Boolean(transactionId) && isEnabled,
    queryFn: () => fetchDirectSale(transactionId as string),
  });
}
