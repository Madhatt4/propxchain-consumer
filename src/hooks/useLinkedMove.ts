// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useQuery } from '@tanstack/react-query';

import { queryClient } from '@/lib/queryClient';
import { loadLinkedMove } from '@/services/moveLink.service';
import { usePrincipalId } from '@/stores/authStore';

import type { MoveDeal, MovePair } from '@/lib/moveLinks';

const NEVER_SERVE_A_REMEMBERED_ANSWER_AS_FRESH = 0;
const LINKED_MOVE_QUERY = 'linked-move';

export function refreshLinkedMoves(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: [LINKED_MOVE_QUERY] });
}

export function useLinkedMove(dealId: string | undefined): MovePair<MoveDeal> | null {
  const principalId = usePrincipalId();
  const query = useQuery({
    queryKey: [LINKED_MOVE_QUERY, dealId, principalId],
    queryFn: () => loadLinkedMove(dealId as string, principalId),
    enabled: Boolean(dealId && principalId),
    staleTime: NEVER_SERVE_A_REMEMBERED_ANSWER_AS_FRESH,
  });
  return query.data ?? null;
}
