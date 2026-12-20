// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useMemo, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';

import NextStepCard from '@/components/common/NextStepCard';
import { useTransactionFlow } from '@/hooks/useTransactionFlow';
import { useAuthStore } from '@/stores/authStore';

import type { RouteMove } from './DashboardRoute';
import { changesSince, snapshotOf } from './moveSnapshot';
import { MovePropertyPanel } from './MovePropertyPanel';
import { SinceLastLooked, WaitingOnPanel } from './MovePanels';
import { MoveRouteStrip } from './MoveRouteStrip';
import { useMoveSnapshot } from './useMoveSnapshot';
import { useMoveStalls } from './useMoveStalls';
import { waitingOnOthers } from './waitingOn';

export function ActiveMove({ move }: { move: RouteMove }): ReactElement {
  const navigate = useNavigate();
  const { principalId } = useAuthStore();
  const flow = useTransactionFlow(move.id);
  const { stalls, stage, isReady } = useMoveStalls(move.id);
  const side = flow.dealSide;
  const isSideKnown = !flow.isLoading && !flow.error && !flow.accessDenied && (side === 'buyer' || side === 'seller');
  const current = useMemo(
    () => (isReady && isSideKnown ? snapshotOf(stalls, stage, Date.now()) : null),
    [isReady, isSideKnown, stalls, stage],
  );
  const previous = useMoveSnapshot(principalId ?? null, move.id, current);
  const waiting = isSideKnown ? waitingOnOthers(stalls, side) : { shown: [], hidden: 0 };
  const changes = isSideKnown && previous && current ? changesSince(previous, current, side) : [];
  return (
    <>
      <MoveRouteStrip flow={flow} />
      <div>
        <h2 className="m-0 mb-2 text-base font-semibold text-[var(--text-main)]">One thing to do today</h2>
        <NextStepCard
          txId={move.id}
          variant="compact"
          dismissible={false}
          onAction={() => navigate(`/transaction/${move.id}/flow`)}
        />
      </div>
      <SinceLastLooked changes={changes} since={previous?.at ?? 0} />
      <WaitingOnPanel shown={waiting.shown} hidden={waiting.hidden} />
      <MovePropertyPanel txId={move.id} address={move.address} postcode={move.postcode ?? ''} />
    </>
  );
}
