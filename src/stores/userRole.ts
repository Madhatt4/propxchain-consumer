// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { User as SupabaseUser } from '@supabase/supabase-js';
import { useAuthStore } from './authStore';

interface RoleSource {
  selectedRole: string | null;
  supabaseUser: SupabaseUser | null;
}

interface NameSource {
  supabaseUser: SupabaseUser | null;
  userProfile: { name: string } | null;
}

export function metadataString(user: SupabaseUser | null, key: string): string | null {
  const value: unknown = user?.user_metadata?.[key];
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

export function deriveUserRole(state: RoleSource): string | null {
  return state.selectedRole ?? metadataString(state.supabaseUser, 'role');
}

export function deriveUserName(state: NameSource): string | null {
  return (
    metadataString(state.supabaseUser, 'name') ??
    metadataString(state.supabaseUser, 'full_name') ??
    (state.userProfile?.name || null)
  );
}

export const useUserRole = (): string | null => useAuthStore(deriveUserRole);

export const useUserName = (): string | null => useAuthStore(deriveUserName);

export const useSelectRole = (): ((role: string) => void) => useAuthStore((state) => state.selectRole);

export const useClearSelectedRole = (): (() => void) => useAuthStore((state) => state.clearSelectedRole);
