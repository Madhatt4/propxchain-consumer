// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryClient';
import { isAwaitingApproval, listAgencyWebsites } from '@/services/agencyWebsites.service';
import { loadJevSpend, type SpendSummary } from '@/services/jevSpend.service';
import { fetchPortfolioAudit, type PortfolioAudit } from '@/services/portfolioAudit';
import { MAX_LIST_LIMIT, listAdminTickets, type AdminTicketSummary } from '@/services/supportAdmin.service';

export interface AdminOverviewExtras {
  audit: PortfolioAudit | null;
  isAuditLoading: boolean;
  openTickets: AdminTicketSummary[] | null;
  agenciesTotal: number | null;
  agenciesAwaiting: number | null;
  aiSpend: SpendSummary | null;
  isAiSpendLoading: boolean;
}

export function useAdminOverview(): AdminOverviewExtras {
  const audit = useQuery({ queryKey: queryKeys.admin.portfolioAudit(), queryFn: fetchPortfolioAudit });
  const tickets = useQuery({
    queryKey: queryKeys.admin.openTickets(),
    queryFn: () => listAdminTickets({ status: 'open', limit: MAX_LIST_LIMIT }),
  });
  const agencies = useQuery({ queryKey: queryKeys.admin.agencies(), queryFn: listAgencyWebsites });
  const spend = useQuery({ queryKey: queryKeys.admin.aiSpend(), queryFn: loadJevSpend });
  return {
    audit: audit.data ?? null,
    isAuditLoading: audit.isLoading,
    openTickets: tickets.data ?? null,
    agenciesTotal: agencies.data?.length ?? null,
    agenciesAwaiting: agencies.data?.filter(isAwaitingApproval).length ?? null,
    aiSpend: spend.data ?? null,
    isAiSpendLoading: spend.isLoading,
  };
}
