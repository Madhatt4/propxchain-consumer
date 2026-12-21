// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { AlertTriangle, CheckCircle2, ChevronRight, CircleAlert } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAdminOverview } from '@/hooks/useAdminOverview';
import { useCyclesHealth } from '@/hooks/useCyclesHealth';
import type { UseAdminDashboardReturn } from '@/types/adminDashboard.types';
import { isCompletedStatus } from '@/types/transactionStatus';
import { formatCanisterName } from '../CanistersTableDialogs';
import { GAUGE_FULL_SCALE_T, TOP_UP_LINE_T, emptiestFirst, formatBalance, fuelState, mergeReadings } from '../canisterGauge';
import { BarList, ColumnChart, Panel, PanelNote, type BarRow } from './charts';
import { attentionItems, bucketByPeriod, dealsByStage, type AttentionItem } from './overviewData';
import { SystemMap, type MapLane, type NodeState } from './SystemMap';

const FUEL_TONE = { critical: 'critical', warning: 'warning', ok: 'normal', unknown: 'normal' } as const;

const count = (value: number | null | undefined, noun: string): string | null =>
  value === null || value === undefined ? null : `${value.toLocaleString('en-GB')} ${noun}`;

const dollars = (value: number): string => (value > 0 && value < 0.01 ? 'under $0.01' : `$${value.toFixed(2)}`);

function megabytes(bytes: number): string {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${(bytes / 1e6).toFixed(1)} MB`;
}

function Attention({ items, isChecking }: { items: AttentionItem[]; isChecking: boolean }): JSX.Element {
  return (
    <Panel title="Needs you" source="Worked out from every source below, most urgent first" className="lg:col-span-2">
      {items.length === 0 && isChecking && <PanelNote>Checking…</PanelNote>}
      {items.length === 0 && !isChecking && (
        <p className="flex items-center gap-2 py-2 text-sm text-[var(--text-main)]">
          <CheckCircle2 className="h-5 w-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          Nothing needs you right now.
        </p>
      )}
      <ul className="divide-y divide-[var(--border-color)]">
        {items.map((item) => (
          <li key={item.id}>
            <Link to={item.to} className="flex min-h-14 items-center gap-3 py-2 hover:underline">
              {item.severity === 'critical' ? (
                <CircleAlert className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-label="Urgent" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Soon" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-[var(--text-main)]">{item.title}</span>
                <span className="block text-xs text-[var(--text-secondary)]">{item.detail}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Tile({ label, value, note, to }: { label: string; value: number | null; note: string; to: string }): JSX.Element {
  return (
    <Link to={to} className="ov-panel block transition-transform hover:-translate-y-0.5 motion-reduce:transform-none">
      <span className="block text-sm text-[var(--text-secondary)]">{label}</span>
      <span className="mt-1 block text-3xl font-semibold text-[var(--text-main)]">{value === null ? '–' : value.toLocaleString('en-GB')}</span>
      <span className="mt-1 block text-xs text-[var(--text-secondary)]">{value === null ? 'No reading' : note}</span>
    </Link>
  );
}

export function OverviewPanel({ dashboard }: { dashboard: UseAdminDashboardReturn }): JSX.Element {
  const extras = useAdminOverview();
  const { list: cycleHealth } = useCyclesHealth();
  const { transactions, users, errors } = dashboard;

  const readings = useMemo(
    () => emptiestFirst(mergeReadings(dashboard.summary?.canisters ?? [], cycleHealth)),
    [dashboard.summary, cycleHealth],
  );
  const daysLeft = new Map(cycleHealth.map((h) => [h.canisterName, h.daysLeft]));
  const items = attentionItems({
    readings,
    cycleHealth,
    openTickets: extras.openTickets,
    unprocessedEmails: dashboard.unprocessedEmailCount,
    agenciesAwaiting: extras.agenciesAwaiting,
    credential: dashboard.lrCredentialStatus,
    requisitions: dashboard.lrRequisitions.length,
    expiringSearches: dashboard.lrExpiringSearches.length,
    budget: dashboard.budget,
    failedVerifications: dashboard.verificationStats?.failed ?? 0,
  });

  const signUps = useMemo(
    () => bucketByPeriod(users.map((u) => Date.parse(u.createdAt)), { now: Date.now(), periods: 12, daysPerPeriod: 7, noun: 'sign-up' }),
    [users],
  );
  const auditEvents = useMemo(() => (extras.audit?.transactions ?? []).flatMap((group) => group.events), [extras.audit]);
  const activity = useMemo(
    () => bucketByPeriod(auditEvents.map((e) => e.timestamp), { now: Date.now(), periods: 30, daysPerPeriod: 1, noun: 'event' }),
    [auditEvents],
  );

  const hasDeals = !dashboard.isTransactionsLoading && !errors.transactions;
  const hasUsers = !dashboard.isUsersLoading && !errors.users;
  const hasProperties = !dashboard.isPropertiesLoading && !errors.properties;
  const completed = transactions.filter((tx) => isCompletedStatus(tx.status)).length;
  const emailUsers = users.filter((u) => u.authMethod !== 'II').length;

  const cycleRows: BarRow[] = readings.map((reading) => {
    const days = daysLeft.get(reading.name);
    return {
      key: reading.name,
      label: formatCanisterName(reading.name),
      value: reading.balanceT,
      display: formatBalance(reading.balanceT),
      note: days ? `about ${Math.floor(days)} days left` : undefined,
      tone: FUEL_TONE[fuelState(reading.balanceT, days ?? null)],
    };
  });
  const spendRows: BarRow[] = (extras.aiSpend?.functions ?? []).flatMap((fn) => {
    const month = fn.windows['30d'];
    return month ? [{ key: fn.fn, label: fn.label, value: month.costUsd, display: dollars(month.costUsd), note: `${month.calls.toLocaleString('en-GB')} checks` }] : [];
  }).sort((a, b) => b.value - a.value).slice(0, 6);

  const stateOf = (name: string): NodeState => {
    const reading = readings.find((r) => r.name === name);
    return fuelState(reading?.balanceT ?? null, daysLeft.get(name) ?? null);
  };
  const verified = dashboard.verificationStats?.verified;
  const lanes: MapLane[] = [
    {
      title: 'People',
      caption: 'Who is using it',
      nodes: [
        { name: 'Email sign-in', holds: 'Accounts using email', figure: hasUsers ? count(emailUsers, 'people') : null, state: hasUsers ? 'ok' : 'unknown', to: '/admin/users' },
        { name: 'Internet Identity', holds: 'Accounts using a passkey', figure: hasUsers ? count(users.length - emailUsers, 'people') : null, state: hasUsers ? 'ok' : 'unknown', to: '/admin/users' },
      ],
    },
    {
      title: 'On chain',
      caption: 'The canisters, and what each one tells admin',
      isWide: true,
      nodes: [
        { name: 'User Management', holds: 'Accounts, roles, admins', figure: hasUsers ? count(users.filter((u) => u.isVerified).length, 'verified') : null, state: stateOf('user_management'), to: '/admin/users' },
        { name: 'Transaction Manager', holds: 'Every deal and its stage', figure: hasDeals ? count(transactions.length, 'deals') : null, state: stateOf('transaction_manager'), to: '/admin/transactions' },
        { name: 'Property Registry', holds: 'Property records', figure: hasProperties ? count(dashboard.properties.length, 'properties') : null, state: stateOf('property_registry'), to: '/admin/properties' },
        { name: 'Ledger Manager', holds: 'Audit trail and budget', figure: count(extras.audit?.totalEvents, 'events'), state: stateOf('ledger_manager'), to: '/admin/audit' },
        { name: 'Document Storage', holds: 'Uploaded files', figure: dashboard.storageStats ? megabytes(dashboard.storageStats.totalStorageBytes) : null, state: stateOf('document_storage'), to: '/admin/documents' },
        { name: 'Document Verification', holds: 'Document checks', figure: count(verified, 'verified'), state: stateOf('document_verification'), to: '/admin/documents' },
        { name: 'Message Manager', holds: 'Encrypted messages', figure: count(dashboard.messageStats?.threadCount, 'threads'), state: stateOf('message_manager'), to: '/admin/messages' },
        { name: 'Email Service', holds: 'Contact form messages', figure: dashboard.isEmailsLoading || errors.emails ? null : count(dashboard.emailNotifications.length, 'received'), state: stateOf('email_service'), to: '/admin/emails' },
        { name: 'Land Registry', holds: 'Submissions and searches', figure: dashboard.isLandRegistryLoading || errors['land-registry'] ? null : count(dashboard.lrPendingApplications.length, 'pending'), state: stateOf('land_registry_integration'), to: '/admin/land-registry' },
        { name: 'Entitlement', holds: 'Which chains are paid for. Admin only reads its fuel', figure: `${formatBalance(readings.find((r) => r.name === 'entitlement')?.balanceT ?? null)} cycles`, state: stateOf('entitlement'), to: '/admin/canisters' },
        { name: 'Website', holds: 'The site itself. Fuel comes from the daily log', figure: `${formatBalance(readings.find((r) => r.name === 'frontend')?.balanceT ?? null)} cycles`, state: stateOf('frontend'), to: '/admin/canisters' },
      ],
    },
    {
      title: 'Database and outside',
      caption: 'Everything not on chain',
      nodes: [
        { name: 'Support desk', holds: 'Customer tickets', figure: count(extras.openTickets?.length, 'open'), state: extras.openTickets ? 'ok' : 'unknown', to: '/admin/support' },
        { name: 'Agencies', holds: 'Estate agent websites', figure: count(extras.agenciesTotal, 'agencies'), state: extras.agenciesTotal === null ? 'unknown' : 'ok', to: '/admin/agency-websites' },
        {
          name: 'HM Land Registry',
          holds: 'Title and search service',
          figure: dashboard.lrApiHealth?.isConfigured ? dashboard.lrApiHealth.environment === 'production' ? 'Live service' : 'Test service' : null,
          state: dashboard.lrCredentialStatus?.status === 'active' ? 'ok' : ['expired', 'invalid'].includes(dashboard.lrCredentialStatus?.status ?? '') ? 'critical' : 'unknown',
          to: '/admin/land-registry',
        },
        { name: 'AI checks', holds: 'Document and form checks', figure: count(extras.aiSpend?.totals['30d'].calls, 'in 30 days'), state: extras.aiSpend ? 'ok' : 'unknown', to: '/admin/budget' },
      ],
    },
  ];

  const isChecking = dashboard.isSummaryLoading || dashboard.isEmailsLoading || dashboard.isLandRegistryLoading;
  const { budget } = dashboard;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Attention items={items} isChecking={isChecking} />

      <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:grid-cols-3 xl:grid-cols-6">
        <Tile label="Open deals" value={hasDeals ? transactions.length - completed : null} note={`${completed} completed`} to="/admin/transactions" />
        <Tile label="People" value={hasUsers ? users.length : null} note={`${signUps[signUps.length - 1].value} in the last week`} to="/admin/users" />
        <Tile label="Properties" value={hasProperties ? dashboard.properties.length : null} note="On the registry" to="/admin/properties" />
        <Tile label="Documents" value={dashboard.storageStats?.totalDocuments ?? null} note="Stored on chain" to="/admin/documents" />
        <Tile label="Messages" value={dashboard.messageStats?.messageCount ?? null} note="Sent between parties" to="/admin/messages" />
        <Tile label="Audit events" value={extras.audit?.totalEvents ?? null} note="Recorded on chain" to="/admin/audit" />
      </div>

      <Panel title="Deals by stage" source="Transaction Manager canister" link={{ label: 'All deals', to: '/admin/transactions' }}>
        {hasDeals ? (
          <BarList rows={dealsByStage(transactions.map((tx) => tx.status)).map((bar) => ({ key: bar.key, label: bar.label, value: bar.value, display: String(bar.value) }))} />
        ) : (
          <PanelNote>{errors.transactions ?? 'Loading…'}</PanelNote>
        )}
      </Panel>

      <Panel title="Sign-ups by week" source="User Management canister and email sign-ups, last 12 weeks" link={{ label: 'All users', to: '/admin/users' }}>
        {hasUsers ? <ColumnChart bars={signUps} label="Sign-ups by week" period="12 weeks" /> : <PanelNote>{errors.users ?? 'Loading…'}</PanelNote>}
      </Panel>

      <Panel title="Activity on chain" source="Ledger Manager audit trail, events a day for 30 days" link={{ label: 'Audit', to: '/admin/audit' }}>
        {extras.audit ? <ColumnChart bars={activity} label="Audit events by day" period="30 days" /> : <PanelNote>{extras.isAuditLoading ? 'Reading every deal…' : 'The audit trail could not be read'}</PanelNote>}
      </Panel>

      <Panel title="Running costs" source="Ledger Manager budget, and the AI spend log for 30 days" link={{ label: 'Budget', to: '/admin/budget' }}>
        <dl className="mb-4 grid grid-cols-3 gap-3 text-sm">
          {([['Land Registry today', budget?.dailySpend], ['This month', budget?.monthlySpend], ['Budget left', budget?.budgetRemaining]] as const).map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
              <dd className="font-medium text-[var(--text-main)]">{value === null || value === undefined ? 'Not set' : `£${value.toFixed(2)}`}</dd>
            </div>
          ))}
        </dl>
        {spendRows.length > 0 ? <BarList rows={spendRows} /> : <PanelNote>{extras.isAiSpendLoading ? 'Loading…' : extras.aiSpend ? 'No AI checks in the last 30 days' : 'AI spend could not be read'}</PanelNote>}
      </Panel>

      <Panel title="Canister fuel" source={`Cycles left in each canister. Dashed line: top up below ${TOP_UP_LINE_T}T. Full bar: ${GAUGE_FULL_SCALE_T}T or more`} link={{ label: 'Canisters', to: '/admin/canisters' }} className="lg:col-span-2">
        {cycleRows.length > 0 ? (
          <div className="grid gap-x-8 gap-y-3 lg:grid-cols-2">
            <BarList rows={cycleRows.slice(0, Math.ceil(cycleRows.length / 2))} scaleMax={GAUGE_FULL_SCALE_T} marker={TOP_UP_LINE_T} />
            <BarList rows={cycleRows.slice(Math.ceil(cycleRows.length / 2))} scaleMax={GAUGE_FULL_SCALE_T} marker={TOP_UP_LINE_T} />
          </div>
        ) : (
          <PanelNote>{dashboard.isSummaryLoading ? 'Loading…' : 'Balances could not be read'}</PanelNote>
        )}
      </Panel>

      <Panel title="Where it all comes from" source="What admin reads, and from where. Tap any box to open it" className="lg:col-span-2">
        <SystemMap lanes={lanes} />
      </Panel>
    </div>
  );
}
