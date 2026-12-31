// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { fetchMemorandum, type DealMemorandum } from '@/services/memorandum.service';

export const memorandumKey = (transactionId: string): readonly unknown[] => ['deal-memorandum', transactionId];

export function useMemorandum(transactionId: string): UseQueryResult<DealMemorandum> {
  return useQuery({ queryKey: memorandumKey(transactionId), enabled: transactionId !== '', queryFn: () => fetchMemorandum(transactionId) });
}
