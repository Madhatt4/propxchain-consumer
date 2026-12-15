// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

const FIVE_MINUTES = 5 * 60 * 1000;

export function useConveyancerPanelQuery(userId: string | undefined): UseQueryResult<boolean, Error> {
  return useQuery<boolean, Error>({
    queryKey: ['conveyancer-panel-row', userId],
    enabled: userId != null,
    staleTime: FIVE_MINUTES,
    queryFn: async () => {
      if (!userId) return false;
      const { data, error } = await supabase
        .from('conveyancer_panel')
        .select('id')
        .eq('auth_user_id', userId)
        .limit(1);
      if (error) throw new Error(`conveyancer panel query failed: ${error.message}`);
      return (data ?? []).length > 0;
    },
  });
}
