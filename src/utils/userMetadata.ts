// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { User as SupabaseUser } from '@supabase/supabase-js';

export function metadataString(user: SupabaseUser | null, key: string): string | null {
  const value: unknown = user?.user_metadata?.[key];
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}
