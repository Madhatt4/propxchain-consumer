// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { formatCanisterName } from '../CanistersTableDialogs';
import { AMBER_BELOW_T, RED_BELOW_T, formatBalance, type GaugeReading } from '../canisterGauge';
import type { CanisterHealth } from '@/services/cyclesHealth';
import type { AdminTicketSummary } from '@/services/supportAdmin.service';
import type { BudgetData, LRCredentialStatus } from '@/types/adminDashboard.types';
import { TRANSACTION_STATUSES, TRANSACTION_STATUS_LABEL } from '@/types/transactionStatus';

const DAY_MS = 86_400_000;
const DAYS_LEFT_CRITICAL = 7;
const DAYS_LEFT_WARNING = 30;
const LOW_BUDGET_SHARE = 0.1;

export interface ChartBar {
  key: string;
  label: string;
  value: number;
  detail: string;
}

export interface AttentionItem {
  id: string;
  severity: 'critical' | 'warning';
  title: string;
  detail: string;
  to: string;
}

const shortDate = (ms: number): string =>
  new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;

export function bucketByPeriod(
  timestamps: readonly number[],
  { now, periods, daysPerPeriod, noun }: { now: number; periods: number; daysPerPeriod: number; noun: string },
): ChartBar[] {
  const endOfToday = new Date(now).setHours(24, 0, 0, 0);
  const span = daysPerPeriod * DAY_MS;
  const counts = new Array<number>(periods).fill(0);
  for (const time of timestamps) {
    const age = endOfToday - time;
    if (!Number.isFinite(age) || age < 0) continue;
    const index = periods - 1 - Math.floor(age / span);
    if (index >= 0) counts[index] += 1;
  }
  return counts.map((value, index) => {
    const start = endOfToday - (periods - index) * span;
    const label = shortDate(start + DAY_MS / 2);
    const when = daysPerPeriod === 1 ? label : `Week of ${label}`;
    return { key: String(index), label, value, detail: `${when}: ${plural(value, noun)}` };
  });
}

export function dealsByStage(statuses: readonly string[]): ChartBar[] {
  return TRANSACTION_STATUSES.map((status) => {
    const value = statuses.filter((s) => s === status).length;
    const label = TRANSACTION_STATUS_LABEL[status];
    return { key: status, label, value, detail: `${label}: ${plural(value, 'deal')}` };
  });
}

export interface AttentionInput {
  readings: readonly GaugeReading[];
  cycleHealth: readonly CanisterHealth[];
  openTickets: readonly Pick<AdminTicketSummary, 'blocks_transaction'>[] | null;
  unprocessedEmails: number;
  agenciesAwaiting: number | null;
  credential: LRCredentialStatus | null;
  requisitions: number;
  expiringSearches: number;
  budget: BudgetData | null;
  failedVerifications: number;
}

function canisterItems(readings: readonly GaugeReading[], cycleHealth: readonly CanisterHealth[]): AttentionItem[] {
  const daysLeft = new Map(cycleHealth.map((h) => [h.canisterName, h.daysLeft]));
  return readings.flatMap((reading): AttentionItem[] => {
    if (reading.balanceT === null) return [];
    const days = daysLeft.get(reading.name) ?? null;
    const isCritical = reading.balanceT < RED_BELOW_T || (days !== null && days <= DAYS_LEFT_CRITICAL);
    const isWarning = reading.balanceT < AMBER_BELOW_T || (days !== null && days <= DAYS_LEFT_WARNING);
    if (!isCritical && !isWarning) return [];
    const runway = days === null ? '' : `, about ${plural(Math.floor(days), 'day')} left`;
    return [{
      id: `cycles-${reading.name}`,
      severity: isCritical ? 'critical' : 'warning',
      title: `${formatCanisterName(reading.name)} needs a top-up${isCritical ? '' : ' soon'}`,
      detail: `${formatBalance(reading.balanceT)} cycles${runway}`,
      to: '/admin/canisters',
    }];
  });
}

export function attentionItems(input: AttentionInput): AttentionItem[] {
  const items = canisterItems(input.readings, input.cycleHealth);
  const add = (when: boolean, item: AttentionItem): void => {
    if (when) items.push(item);
  };

  const tickets = input.openTickets ?? [];
  const blocking = tickets.filter((ticket) => ticket.blocks_transaction).length;
  add(tickets.length > 0, {
    id: 'tickets',
    severity: blocking > 0 ? 'critical' : 'warning',
    title: `${plural(tickets.length, 'support ticket')} waiting for a reply`,
    detail: blocking > 0 ? `${blocking} holding up a transaction` : 'None holding up a transaction',
    to: '/admin/support',
  });
  add(input.unprocessedEmails > 0, {
    id: 'emails',
    severity: 'warning',
    title: `${plural(input.unprocessedEmails, 'contact message')} not dealt with`,
    detail: 'Sent through the website contact forms',
    to: '/admin/emails',
  });
  add((input.agenciesAwaiting ?? 0) > 0, {
    id: 'agencies',
    severity: 'warning',
    title: `${plural(input.agenciesAwaiting ?? 0, 'agency website')} to approve`,
    detail: 'They cannot import listings until you do',
    to: '/admin/agency-websites',
  });
  add(input.credential?.status === 'expired' || input.credential?.status === 'invalid', {
    id: 'credential',
    severity: 'critical',
    title: `HM Land Registry sign-in is ${input.credential?.status}`,
    detail: 'Title lookups and submissions will fail',
    to: '/admin/land-registry',
  });
  add(input.requisitions > 0, {
    id: 'requisitions',
    severity: 'critical',
    title: `${plural(input.requisitions, 'HM Land Registry requisition')} to answer`,
    detail: 'Each one has a deadline',
    to: '/admin/land-registry',
  });
  add(input.expiringSearches > 0, {
    id: 'searches',
    severity: 'warning',
    title: `${plural(input.expiringSearches, 'search', 'searches')} expiring within 30 days`,
    detail: 'May need ordering again before completion',
    to: '/admin/land-registry',
  });
  const { budget } = input;
  const isBudgetLow = Boolean(
    budget?.budgetTotal && budget.budgetRemaining !== null && budget.budgetRemaining < budget.budgetTotal * LOW_BUDGET_SHARE,
  );
  add(isBudgetLow, {
    id: 'budget',
    severity: 'warning',
    title: 'Land Registry budget nearly used',
    detail: `£${(budget?.budgetRemaining ?? 0).toFixed(2)} left of £${(budget?.budgetTotal ?? 0).toFixed(2)}`,
    to: '/admin/budget',
  });
  add(input.failedVerifications > 0, {
    id: 'verifications',
    severity: 'warning',
    title: `${plural(input.failedVerifications, 'document')} failed verification`,
    detail: 'Counted since the canister was set up',
    to: '/admin/documents',
  });
  return items.sort((a, b) => Number(b.severity === 'critical') - Number(a.severity === 'critical'));
}
