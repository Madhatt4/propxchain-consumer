// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useNavigate } from 'react-router-dom';

import { usePackReadiness } from '@/hooks/usePackReadiness';
import { useTransactionFlow } from '@/hooks/useTransactionFlow';

import { BUYER_SIDE_STAGE_ORDER, routeStagesOf, salesPackSummaryOf, salesPackTitleFor } from './routeStages';
import { StageTabs } from './StageTabs';

import type { ReactElement } from 'react';

const NOTE_CLASS = 'm-0 px-3 py-4 text-sm text-gray-500 dark:text-slate-400';

interface LinkedDealRouteProps {
  dealId: string;
  dealPath: string;
  label: string;
}

export function LinkedDealRoute({ dealId, dealPath, label }: LinkedDealRouteProps): ReactElement {
  const navigate = useNavigate();
  const { stages, activeJourney, isLoading, error, accessDenied } = useTransactionFlow(dealId);
  const { readiness } = usePackReadiness(dealId);

  if (isLoading) return <p role="status" className={NOTE_CLASS}>Loading this route…</p>;
  if (error || accessDenied) {
    return <p className={NOTE_CLASS}>This route could not be loaded here. Use the switch above to open it.</p>;
  }

  return (
    <StageTabs
      stages={routeStagesOf(stages)}
      buyerSideOrder={activeJourney === 'seller' ? BUYER_SIDE_STAGE_ORDER : undefined}
      salesPackSummary={salesPackSummaryOf(readiness)}
      salesPackTitle={salesPackTitleFor(activeJourney)}
      activeStageId={null}
      onSelect={() => navigate(dealPath)}
      isFrameless
      isLinkedDealRoute
      routeLabel={label}
    />
  );
}
