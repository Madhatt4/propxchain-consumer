// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2025 PropXchain Ltd

import type { ReactElement } from 'react';
import { Check, Eye, HelpCircle, Package } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StageConfig, StageStatus } from '../../../types/stage.types';
import { useJustCompletedIds } from './useJustCompletedIds';

/** Pseudo-tab id for the seller view's "Stage 4 · Buyer side" slot. The real
 *  seller-4 stage is hidden from the seller journey (mortgage/funding is
 *  buyer-controlled) — this tab keeps the stage count reading 1..7 and, when
 *  selected, the page renders a "handled on the buyer's side" note. */
export const BUYER_SIDE_TAB_ID = 'buyer-side-4';

/** Pseudo-tab id for "Stage 0 · Sales pack" — the upfront-information
 *  artefact sits before List Property rather than in the section drawer
 *  (decision amendment on Madhatt4/Propxchain#115, 2026-08-14). Selecting it
 *  renders the pack's readiness card in the main column. */
export const SALES_PACK_TAB_ID = 'sales-pack-0';

const OWN_SALES_PACK_TITLE = 'Sales pack';
const ALSO_OPEN_TEXT = 'Also open';

type TabStatus = StageStatus | 'buyer-side' | 'sales-pack';

interface StageTabItem {
  id: string;
  order: number;
  title: string;
  status: TabStatus;
  /** Badge text for the sales-pack pseudo tab ("6 of 9" / "Complete"), or a
   *  completed stage's basis ("Client-confirmed"). */
  badgeText?: string;
  isFirstOpenStage?: boolean;
}

interface StageTabsProps {
  stages: StageConfig[];
  /** Seller view: insert a selectable "Buyer side" tab at this stage number. */
  buyerSideOrder?: number;
  /** When set, prepend the "Stage 0 · Sales pack" tab with this badge text. */
  salesPackSummary?: string | null;
  salesPackTitle?: string;
  activeStageId: string | null;
  onSelect: (stageId: string) => void;
  onHelpClick?: (stageId: string) => void;
  isFrameless?: boolean;
  isLinkedDealRoute?: boolean;
  routeLabel?: string;
}

function buildItems(
  stages: StageConfig[],
  buyerSideOrder?: number,
  salesPackSummary?: string | null,
  salesPackTitle: string = OWN_SALES_PACK_TITLE,
): StageTabItem[] {
  const items: StageTabItem[] = stages.map((s) => ({
    id: s.id,
    order: s.order,
    title: s.title,
    status: s.status,
    // A stage resting on the client's word must not read as verified.
    badgeText: s.completionBasis === 'client-confirmed' ? 'Client-confirmed' : undefined,
  }));
  if (buyerSideOrder !== undefined) {
    const pseudo: StageTabItem = {
      id: BUYER_SIDE_TAB_ID,
      order: buyerSideOrder,
      title: 'Mortgage & Funding',
      status: 'buyer-side',
    };
    const at = items.findIndex((i) => i.order > buyerSideOrder);
    if (at === -1) items.push(pseudo);
    else items.splice(at, 0, pseudo);
  }
  if (salesPackSummary != null) {
    items.unshift({
      id: SALES_PACK_TAB_ID,
      order: 0,
      title: salesPackTitle,
      status: 'sales-pack',
      badgeText: salesPackSummary,
    });
  }
  const firstOpen = items.find((item) => item.status === 'active');
  if (firstOpen) firstOpen.isFirstOpenStage = true;
  return items;
}

export const ROUTE_CARD_CLASS =
  'mb-5 rounded-2xl border border-gray-200 bg-white p-2 shadow-sm dark:border-slate-700/40 dark:bg-white/[0.03]';

const JUST_COMPLETED_CLASS = 'animate-stage-complete motion-reduce:animate-none';

const DOT_BASE =
  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-extrabold transition-colors';

const DOT_BY_STATUS: Record<TabStatus, string> = {
  completed: 'border-teal-600 bg-teal-600 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-900',
  active:
    'border-white bg-teal-600 text-white shadow-[0_0_16px_rgba(20,184,166,0.3)] animate-[badge-pulse_2s_ease-in-out_infinite] motion-reduce:animate-none dark:border-slate-900 dark:bg-teal-400 dark:text-slate-900',
  locked: 'border-gray-300 bg-transparent text-gray-400 dark:border-slate-600 dark:text-slate-600',
  watching: 'border-gray-300 bg-transparent text-gray-500 dark:border-slate-600 dark:text-slate-500',
  'buyer-side': 'border-[#84A98C] bg-[#DAE5DC] text-[#5F8A68] dark:border-[#5F8A68] dark:bg-[#5F8A68]/25 dark:text-[#84A98C]',
  'sales-pack': 'border-teal-500/40 bg-teal-500/12 text-teal-600 dark:text-teal-400',
};

const STATUS_TEXT: Record<TabStatus, string> = {
  completed: 'Completed',
  active: 'You are here',
  locked: 'To come',
  watching: 'Waiting',
  'buyer-side': 'Buyer side',
  'sales-pack': 'Sales pack',
};

const SALES_PACK_DONE_TEXT = 'Complete';

function statusText(item: StageTabItem): string {
  if (item.status === 'completed' || item.status === 'sales-pack') return item.badgeText ?? STATUS_TEXT[item.status];
  if (item.status === 'active' && !item.isFirstOpenStage) return ALSO_OPEN_TEXT;
  return STATUS_TEXT[item.status];
}

function isBehindTheTraveller(item: StageTabItem): boolean {
  return item.status === 'completed' || (item.status === 'sales-pack' && item.badgeText === SALES_PACK_DONE_TEXT);
}

interface RouteDotProps {
  item: StageTabItem;
  isJustCompleted: boolean;
  onMotionDone: () => void;
}

function RouteDot({ item, isJustCompleted, onMotionDone }: RouteDotProps): ReactElement {
  if (item.status === 'completed') {
    return (
      <span
        data-just-completed={isJustCompleted || undefined}
        onAnimationEnd={isJustCompleted ? onMotionDone : undefined}
        className={cn(DOT_BASE, DOT_BY_STATUS.completed, isJustCompleted && JUST_COMPLETED_CLASS)}
      >
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span className={cn(DOT_BASE, DOT_BY_STATUS[item.status])}>
      {item.status === 'watching' && <Eye className="h-3 w-3" />}
      {item.status === 'sales-pack' && <Package className="h-3 w-3" />}
      {item.status === 'buyer-side' && item.order}
    </span>
  );
}

interface StageHelpProps {
  title: string;
  onHelp: () => void;
}

function StageHelp({ title, onHelp }: StageHelpProps): ReactElement {
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={`Help for ${title}`}
      onClick={(e) => {
        e.stopPropagation();
        onHelp();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onHelp();
        }
      }}
      className="rounded-full p-0.5 text-gray-400 transition-colors hover:bg-teal-50 hover:text-teal-600 dark:text-slate-500 dark:hover:bg-teal-900/20 dark:hover:text-teal-400"
      title={`About ${title}`}
    >
      <HelpCircle className="h-3.5 w-3.5" />
    </span>
  );
}

interface RouteStepProps extends RouteDotProps {
  isTab: boolean;
  isSelected: boolean;
  isLast: boolean;
  onSelect: () => void;
  onHelp?: () => void;
}

function RouteStep({ item, isTab, isSelected, isLast, onSelect, onHelp, ...dot }: RouteStepProps): ReactElement {
  const isLocked = item.status === 'locked';
  const hasHelp = onHelp && !isLocked && item.status !== 'buyer-side' && item.status !== 'sales-pack';
  return (
    <button
      role={isTab ? 'tab' : undefined}
      type="button"
      aria-selected={isTab ? isSelected : undefined}
      disabled={isLocked}
      onClick={onSelect}
      className={cn(
        'flex min-w-[132px] flex-1 flex-col gap-1.5 rounded-xl border pb-2.5 pl-3 pt-3 text-left transition-all duration-150',
        isSelected ? 'glass border-teal-500/40 shadow-[0_4px_20px_rgba(20,184,166,0.12)]' : 'border-transparent',
        isLocked ? 'cursor-not-allowed' : !isSelected && 'hover:-translate-y-0.5 hover:bg-teal-500/5 motion-reduce:hover:translate-y-0',
      )}
    >
      <span className="flex items-center">
        <RouteDot item={item} {...dot} />
        {!isLast && (
          <span
            aria-hidden="true"
            className={cn(
              '-mr-3 h-1 flex-1 rounded-full transition-colors duration-500',
              isBehindTheTraveller(item) ? 'bg-teal-600 dark:bg-teal-400' : 'bg-gray-200 dark:bg-slate-700/40',
            )}
          />
        )}
      </span>
      <span className="flex items-center gap-1 pr-3">
        <span
          className={cn(
            'text-[13px] font-bold leading-tight',
            isLocked ? 'text-gray-400 dark:text-slate-600' : 'text-gray-900 dark:text-slate-100',
            item.status === 'active' && 'text-teal-700 dark:text-teal-300',
          )}
        >
          {item.title}
        </span>
        {hasHelp && <StageHelp title={item.title} onHelp={onHelp} />}
      </span>
      <span className="pr-3 text-[11px] text-gray-500 dark:text-slate-400">
        Stage {item.order} · {statusText(item)}
      </span>
    </button>
  );
}

export function StageTabs({
  stages,
  buyerSideOrder,
  salesPackSummary,
  salesPackTitle,
  activeStageId,
  onSelect,
  onHelpClick,
  isFrameless = false,
  isLinkedDealRoute = false,
  routeLabel = 'Transaction stages',
}: StageTabsProps): ReactElement {
  const items = buildItems(stages, buyerSideOrder, salesPackSummary, salesPackTitle);
  const justCompleted = useJustCompletedIds(items);

  return (
    <div className={cn(!isFrameless && ROUTE_CARD_CLASS)}>
      <div
        role={isLinkedDealRoute ? 'group' : 'tablist'}
        aria-label={routeLabel}
        className="flex overflow-x-auto [scrollbar-width:thin]"
      >
        {items.map((item, index) => (
          <RouteStep
            key={item.id}
            item={item}
            isTab={!isLinkedDealRoute}
            isSelected={item.id === activeStageId}
            isLast={index === items.length - 1}
            isJustCompleted={justCompleted.ids.has(item.id)}
            onMotionDone={() => justCompleted.markDone(item.id)}
            onSelect={() => onSelect(item.id)}
            onHelp={onHelpClick ? () => onHelpClick(item.id) : undefined}
          />
        ))}
      </div>
    </div>
  );
}
