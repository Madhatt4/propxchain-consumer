// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export class AdminReadRefused extends Error {
  constructor(readonly reason: string) {
    super(`admin_read_refused: ${reason}`);
    this.name = 'AdminReadRefused';
  }
}

export function unwrapAdminRead<T>(result: { ok: T } | { err: string }): T {
  if ('ok' in result) return result.ok;
  throw new AdminReadRefused(result.err);
}

export function adminReadMessage(error: unknown, fallback: string): string {
  return error instanceof AdminReadRefused ? `${fallback}. The blockchain did not accept this account as an admin.` : fallback;
}
