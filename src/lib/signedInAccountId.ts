// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

interface SignedInAccount {
  supabaseUser: { id: string } | null;
  principalId: string | null;
}

export function signedInAccountId({ supabaseUser, principalId }: SignedInAccount): string | null {
  return supabaseUser?.id ?? principalId;
}
