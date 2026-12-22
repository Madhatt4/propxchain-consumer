// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { Principal } from '@propxchain/core-client';
import { supabase } from '@/lib/supabase';
import { icpService } from './icp.service';

export interface ErasureBlocker {
  code: string;
  items?: string[];
}

export interface ErasureHit {
  table: string;
  column: string;
  rows: number;
  rule: string;
}

export interface ErasurePreview {
  principals: string[];
  confirmWith: string;
  blockers: ErasureBlocker[];
  hits: ErasureHit[];
  files: number;
}

export type ErasureStage = 'on-chain' | 'off-chain';

export class ErasureError extends Error {
  readonly code: string;
  readonly stage: ErasureStage;
  constructor(code: string, stage: ErasureStage) {
    super(code);
    this.name = 'ErasureError';
    this.code = code;
    this.stage = stage;
  }
}

async function callFunction<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('admin-erase-user', { body });
  if (error) {
    const response = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
    const detail = await response?.json?.().catch(() => undefined);
    throw new ErasureError(detail?.error ?? 'unreachable', 'off-chain');
  }
  if (!data) throw new ErasureError('empty_response', 'off-chain');
  return data;
}

export function mentionsPrincipal(value: unknown, principals: ReadonlySet<string>): boolean {
  if (typeof value === 'string') return principals.has(value);
  if (typeof value !== 'object' || value === null || ArrayBuffer.isView(value)) return false;
  if ('toText' in value && typeof value.toText === 'function') return principals.has(String(value.toText()));
  return Object.values(value).some((inner) => mentionsPrincipal(inner, principals));
}

async function dealsOnChain(principals: readonly string[]): Promise<string[]> {
  const wanted = new Set(principals);
  const deals = await (await icpService.requireTransactionManager()).fetchAllTransactions();
  if (!('ok' in deals)) throw new ErasureError('deals_unreadable', 'on-chain');
  return deals.ok.filter((deal) => mentionsPrincipal(deal, wanted)).map((deal) => String(deal.id));
}

async function adminsOnChain(principals: readonly string[]): Promise<boolean> {
  const admins = await (await icpService.requireUserManagement()).listAdmins();
  if (admins.length === 0) throw new ErasureError('admins_unreadable', 'on-chain');
  return admins.some((admin) => principals.includes(admin.principal.toText()));
}

export async function previewErasure(principal: string, ownPrincipal: string | null): Promise<ErasurePreview> {
  const remote = await callFunction<{ plan: Pick<ErasurePreview, 'blockers' | 'hits' | 'files'>; principals: string[]; confirmWith: string }>({
    action: 'preview',
    principal,
  });
  const [deals, isAdmin] = await Promise.all([dealsOnChain(remote.principals), adminsOnChain(remote.principals)]);
  const blockers = remote.plan.blockers.filter((blocker) => blocker.code !== 'in_deal');
  const offChainDeals = remote.plan.blockers.find((blocker) => blocker.code === 'in_deal')?.items ?? [];
  const allDeals = [...new Set([...deals, ...offChainDeals])];
  if (allDeals.length > 0) blockers.unshift({ code: 'in_deal', items: allDeals });
  const has = (code: string): boolean => blockers.some((blocker) => blocker.code === code);
  if (isAdmin && !has('admin')) blockers.push({ code: 'admin' });
  if (ownPrincipal && remote.principals.includes(ownPrincipal) && !has('self')) blockers.push({ code: 'self' });
  return { principals: remote.principals, confirmWith: remote.confirmWith, blockers, hits: remote.plan.hits, files: remote.plan.files };
}

export async function eraseUser(principal: string, ownPrincipal: string | null, confirm: string): Promise<void> {
  const latest = await previewErasure(principal, ownPrincipal);
  if (latest.blockers.length > 0) throw new ErasureError('blocked', 'on-chain');
  if (confirm.trim().toLowerCase() !== latest.confirmWith.toLowerCase()) throw new ErasureError('confirm_mismatch', 'on-chain');
  const users = await icpService.requireUserManagement();
  const token = await icpService.userManagementCsrfToken();
  for (const text of latest.principals) {
    if (!(await users.deleteUserByPrincipal(Principal.fromText(text), token))) throw new ErasureError('canister_refused', 'on-chain');
  }
  await callFunction({ action: 'erase', principal, confirm });
}
