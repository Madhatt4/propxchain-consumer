// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

const homes = (count: number): string => (count === 1 ? '1 home' : `${count} homes`);

export function myMovesSummary(sellingCount: number, buyingCount: number): string {
  const parts = [
    sellingCount > 0 ? `selling ${homes(sellingCount)}` : null,
    buyingCount > 0 ? `buying ${homes(buyingCount)}` : null,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) return '';
  return `You are ${parts.join(' and ')}. Each one has its own page.`;
}
