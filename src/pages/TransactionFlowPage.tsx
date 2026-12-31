// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2025 PropXchain Ltd

import { useCallback, useRef, useState, useEffect, useMemo } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { useAuthStore } from '../stores/authStore';
// Note: React.ReactElement used in BuyerSideStagePlaceholder return type below
// is provided via the ReactElement named import.
import { useParams, Link, Navigate } from 'react-router-dom';
import { useTransactionFlow } from '../hooks/useTransactionFlow';
import { useMoveNarrator } from '../hooks/useMoveNarrator';
import { TopBar } from '../components/transaction/flow/TopBar';
import UserPageFrame from '@/components/navigation/UserPageFrame';
import { StageCard } from '../components/transaction/flow/StageCard';
import { StageTabs, BUYER_SIDE_TAB_ID, SALES_PACK_TAB_ID } from '../components/transaction/flow/StageTabs';
import { resolveActiveStageId } from '../components/transaction/flow/resolveActiveStageId';
import { MoveTracksCard } from '../components/transaction/flow/MoveTracksCard';
import { BUYER_SIDE_STAGE_ORDER, routeStagesOf, salesPackSummaryOf, salesPackTitleFor } from '../components/transaction/flow/routeStages';
import { useLinkedMove } from '../hooks/useLinkedMove';
import { tidyPlotName } from '../lib/plotLabel';
import { ConveyancerDirectConfirm } from '../components/transaction/flow/ConveyancerDirectConfirm';
import { OtherPartyProgressCard } from '../components/transaction/flow/OtherPartyProgressCard';
import { CostFooterMobile } from '../components/transaction/flow/CostFooterMobile';
import { PropertyListingCard } from '../components/transaction/flow/PropertyListingCard';
import { MemorandumCard } from '../components/transaction/memorandum/MemorandumCard';
import { factsOf } from '../components/transaction/memorandum/propertyFacts';
import { StageHelpPanel } from '../components/transaction/flow/StageHelpPanel';
import type { SearchAreaInfo } from '../components/transaction/flow/searchAreaHelp';
import { ListPropertyStage } from '../components/transaction/flow/stages/ListPropertyStage';
import { PropertyInfoStage } from '../components/transaction/flow/stages/PropertyInfoStage';
import { PropertyMatchedStage } from '../components/transaction/flow/stages/PropertyMatchedStage';
import { MortgageFundingStage } from '../components/transaction/flow/stages/MortgageFundingStage';
import { ReviewSellerPackStage } from '../components/transaction/flow/stages/ReviewSellerPackStage';
import { ContractExchangeStage } from '../components/transaction/flow/stages/ContractExchangeStage';
import { CompletionStage } from '../components/transaction/flow/stages/CompletionStage';
import { isDealParty, keysRoleOf, type KeysRole } from '@/lib/completionRoles';
import { SearchesPanel } from '../components/providers/SearchesPanel';
import { ConveyancerQuotesStage } from '../components/transaction/flow/stages/ConveyancerQuotesStage';
import { SurveyPanel } from '../components/providers/SurveyPanel';
import { SurveyReferralStatusCard } from '../components/providers/SurveyReferralStatusCard';
import { BuyerInviteCard } from '../components/transaction/flow/BuyerInviteCard';
import { useQueryClient } from '@tanstack/react-query';
import { directSaleKey } from '@/hooks/useDirectSale';
import { memorandumKey } from '@/hooks/useMemorandum';
import { OfferCard } from '../components/transaction/flow/OfferCard';
import BotPanelCard from '../components/transaction/BotPanelCard';
import { conveyancerMatterPath, NO_CONVEYANCERS, type DealConveyancers } from '@/lib/dealConveyancers';
import { OfferExpiryLine } from '../components/transaction/flow/OfferExpiryLine';
import { SearchAgeLine } from '../components/transaction/flow/SearchAgeLine';
import { SaleAgreedLine } from '../components/transaction/flow/SaleAgreedLine';
import { MandateBanners } from '../components/transaction/flow/MandateBanners';
import { AddEstateAgentPanel } from '../components/transaction/flow/AddEstateAgentPanel';
import MoveNarratorBanner from '../components/transaction/MoveNarratorBanner';
import { SalesPackTab } from '../components/transaction/tabs/SalesPackTab';
import { usePackReadiness, useRefreshPackReadiness } from '../hooks/usePackReadiness';
import { useTitlePullResumeRedirect } from '../hooks/useTitlePullResumeRedirect';
import MoveNarratorPreviewButton from '../components/transaction/MoveNarratorPreviewButton';
import RestorePill from '../components/common/RestorePill';
import { ConfirmEditDialog } from '../components/common/ConfirmEditDialog';
import { icpService } from '../services/icp.service';
import { partyRoleService } from '../services/partyRole.service';
import { declareBuyerPack } from '../services/buyerPack.service';
import { logger } from '../utils/logger';
import { useDismiss } from '../hooks/useDismiss';
import { TransactionTabs } from '../components/transaction/tabs/TransactionTabs';
import { useProviderFlow } from '../hooks/useProviderFlow';
import {
  searchProviders,
  conveyancerProviders,
  surveyProviders,
} from '../components/providers/providerData';
import type { Provider } from '../components/providers/types';
import type { ProviderCategory } from '../services/providerDataSource';

const ALL_PROVIDERS: Provider[] = [
  ...searchProviders,
  ...conveyancerProviders,
  ...surveyProviders,
];

const STAGE_CATEGORY_MAP: Record<string, ProviderCategory> = {
  'seller-2': 'searches',
  'seller-5': 'conveyancer',
  'buyer-5': 'conveyancer',
  'buyer-3': 'survey',
};
import { SiteContextBanner } from '../components/buyer/SiteContextBanner';
import { fireConfetti } from '../utils/confetti';
import { syncListingFromChain } from '../utils/rightmoveStorage';
import { resolvePropertyPostcode } from '../utils/propertyFields';
import type { RightmovePropertyListing } from '../types/rightmove.types';
import type { Tenure } from '../types/listing.types';
import type { StructuredAddress } from '../services/pafAddress';
import type { StageConfig, JourneyRole } from '../types/stage.types';
import type { DealSide } from '../lib/dealAccess';
import { accessFor, accessForId, canAct } from '@/lib/dealAccess';
import { ViewOnlyFrame } from '@/components/transaction/ViewOnlyFrame';
import { canReopenStage, reopenNeedsConfirm } from '@/components/transaction/flow/stageReopen';
import type { ServiceProvider, ProviderSelection } from '../types/provider.types';

// Which completed stages reopen (and which confirm first): flow/stageReopen.

/** Non-interactive card showing where a buyer-only stage fits in the seller
 *  timeline. Avoids the previous "Stage 3 → Stage 5" jump in the seller view
 *  which read as a missing stage. */
function BuyerSideStagePlaceholder({ stageNumber }: { stageNumber: number }): ReactElement {
  return (
    <div
      className="rounded-lg border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/30 px-4 py-3"
      aria-label={`Stage ${stageNumber} is handled by the buyer`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 dark:bg-gray-800 font-[DM_Sans] text-sm font-semibold text-gray-500 dark:text-gray-400">
            {stageNumber}
          </span>
          <div>
            <p className="font-[DM_Sans] text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Stage {stageNumber}
            </p>
            <p className="font-[DM_Sans] text-sm font-semibold text-gray-700 dark:text-gray-200">
              Mortgage &amp; funding
            </p>
          </div>
        </div>
        <span className="inline-flex items-center rounded-full bg-gray-200 dark:bg-gray-800 px-2.5 py-0.5 font-[DM_Sans] text-xs font-medium text-gray-600 dark:text-gray-300">
          Buyer side
        </span>
      </div>
    </div>
  );
}

interface StageComponentProps {
  stage: StageConfig;
  onSelectProvider?: (stageId: string, provider: ServiceProvider) => void;
  /** Clear the stage's provider selection + completion. Used by panels that
   *  expose an in-card "Re-order" affordance (currently SearchesPanel at
   *  seller-2). */
  onClearProvider?: (stageId: string) => void;
  onRateProvider?: (stageId: string, rating: number, comment?: string) => void;
  onComplete?: (stageId: string) => void;
  /** Conveyancer stages: the client confirms a conveyancer instructed off PropXchain. */
  onConfirmConveyancerDirect?: (stageId: string) => void;
  providerSelection?: ProviderSelection;
  journeyRole?: JourneyRole;
  /** The viewer's ACTUAL role on the transaction (not the journey being
   *  viewed) — the Seller/Buyer toggle lets a buyer browse seller stages,
   *  and seller-only forms must render read-only for them. */
  viewerRole?: JourneyRole;
  /** The viewer's real side, 'other' when it can't be established. Unlike
   *  viewerRole it never defaults to 'seller', so the conveyancer stage can
   *  refuse to guess which side an estimate request is for. */
  dealSide?: DealSide;
  inviteCode?: string;
  transactionId?: string;
  onListingImported?: (listing: RightmovePropertyListing) => void;
  otherPartyStages?: StageConfig[];
  postcode?: string;
  turboMode?: boolean;
  onTurboToggle?: (value: boolean) => void;
  toServiceProvider?: (provider: Provider, category: ProviderCategory) => ServiceProvider;
  /** Party info threaded into provider panels (SearchesPanel / ConveyancerPanel)
   *  so search + conveyancer orders carry the real requester identity rather
   *  than empty strings. */
  partyName?: string;
  partyEmail?: string;
  propertyAddress?: string;
  /** Structured address fields from the listing. Supplier orders need the
   *  parts separately — see SearchesPanel's addressParts. */
  addressParts?: StructuredAddress;
  /** Listing/agreed price — prefills the survey referral dialog. */
  propertyValue?: number;
  /** UPRN — passed on survey referrals for exact property matching. */
  uprn?: string;
  /** Property Searches reports how its search area resolved, for the stage help. */
  onSearchAreaResolved?: (area: SearchAreaInfo | null) => void;
  /** Listing tenure — passed through to PropertyInfoStage so freehold sales
   *  don't get offered the TA7 (Leasehold) form. */
  tenure?: Tenure | null;
  /** Stage was completed but the user clicked Edit to re-open it. The stage
   *  component should render its input UI again with current values
   *  pre-filled. Stage components that don't yet support editing simply
   *  ignore this prop. */
  isEditing?: boolean;
  /** Callback for the Cancel button in edit mode — closes edit mode without
   *  persisting changes. */
  onCancelEdit?: (stageId: string) => void;
  /** Called by edit-aware stage components after a successful save so the
   *  page-level invalidationKey bumps and downstream cards (NextStepCard)
   *  refetch on-chain state. */
  onAfterEdit?: () => void;
  /** Agreed price from the canister, anchored in the completion hashes. */
  purchasePrice?: number;
  /** Each side's firm from the on-chain solicitor slots (lib/dealConveyancers). */
  conveyancers?: DealConveyancers;
  /** The viewer is a buyer or seller party, not a delegate (Completion stage). */
  viewerIsParty?: boolean;
  /** Whether the viewer may confirm keys released (Completion stage). */
  keysRole?: KeysRole;
  /** The seller's conveyancer, who uploads the completion statement (Completion stage). */
  sellerConveyancer?: string | null;
  completionDate?: string;
}

function renderStageContent(stageId: string, props: StageComponentProps): ReactElement | null {
  const { stage, onSelectProvider, onComplete, providerSelection, postcode, toServiceProvider: bridge } = props;

  // Provider marketplace stages — use new panels
  const handleProviderSelect = (_providerId: string): void => {
    // Selection state managed by ProviderPanel internally
  };

  const handleProviderContinue = (providerId: string): void => {
    if (!bridge || !onSelectProvider) return;
    const provider = ALL_PROVIDERS.find((p) => p.id === providerId);
    if (!provider) return;
    const category = STAGE_CATEGORY_MAP[stageId];
    if (category) {
      onSelectProvider(stageId, bridge(provider, category));
    }
  };

  const selectedProviderId = providerSelection?.providerId;

  // If provider already selected + completed, show compact status — UNLESS
  // the user clicked Edit. In edit mode the panel re-opens so a new order
  // can be placed; the existing one persists in Supabase as a historical
  // record (audit-trail-friendly, conveyancer can reconcile).
  if (providerSelection?.completedAt && stage.hasProviderMarketplace && !props.isEditing) {
    const completedBox = (
      <div className="flex items-center gap-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3">
        <svg className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
            Provider selected
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            Stage completed
          </p>
        </div>
      </div>
    );
    // Survey stage: the referral runs off-platform (Optimus quote → invoice
    // → report direct to the buyer), so show what was sent and what happens
    // next instead of the generic box. Falls back to it when no referral row
    // exists (legacy selections, fetch failure).
    if (stageId === 'buyer-3' && props.transactionId) {
      return (
        <SurveyReferralStatusCard
          transactionId={props.transactionId}
          fallback={completedBox}
        />
      );
    }
    return completedBox;
  }

  // In edit mode for a provider stage, the panel's completion callback
  // shouldn't re-fire the parent's onComplete (the stage is already done).
  // Instead: log a `provider_changed` audit event capturing the swap, bump
  // the invalidation key so NextStepCard refetches, then
  // close edit mode.
  const handleProviderEditComplete = (): void => {
    if (!props.transactionId) return;
    void icpService.ledgerManager
      ?.logEvent(
        props.transactionId,
        'provider_changed',
        `${stageId}: provider updated in edit mode`,
        [JSON.stringify({ stageId, previousProviderId: providerSelection?.providerId ?? null })],
      )
      .catch((err: unknown) => logger.warn('[providerEdit] logEvent failed', err));
    props.onAfterEdit?.();
    props.onCancelEdit?.(stageId);
  };

  const onPanelDone = props.isEditing
    ? handleProviderEditComplete
    : (): void => onComplete?.(stageId);

  switch (stageId) {
    case 'seller-1':
      return (
        <ListPropertyStage
          {...props}
          isEditing={props.isEditing}
          onCancelEdit={props.onCancelEdit ? () => props.onCancelEdit?.(stageId) : undefined}
          onAfterEdit={props.onAfterEdit}
        />
      );
    case 'seller-2':
      return (
        <SearchesPanel
          postcode={postcode || ''}
          transactionId={props.transactionId || ''}
          transactionType="sale"
          partyName={props.partyName ?? ''}
          partyEmail={props.partyEmail ?? ''}
          propertyAddress={props.propertyAddress ?? ''}
          addressParts={props.addressParts}
          uprn={props.uprn}
          orderedBy="seller"
          onAreaResolved={props.onSearchAreaResolved}
          onOrderComplete={onPanelDone}
          onProviderSelected={(provider) => props.onSelectProvider?.(stageId, provider)}
          onEdit={() => props.onClearProvider?.(stageId)}
        />
      );
    case 'seller-3':
      return (
        <PropertyInfoStage
          {...props}
          isEditing={props.isEditing}
          onCancelEdit={props.onCancelEdit ? () => props.onCancelEdit?.(stageId) : undefined}
          onAfterEdit={props.onAfterEdit}
          viewerIsBuyer={props.viewerRole === 'buyer'}
        />
      );
    case 'seller-5':
    case 'buyer-5': {
      // Lender-panel filtering is buyer-only: sellers have no lender, and a
      // cash buyer's funding choice suppresses the prompt entirely.
      // The buyer's lender lives in the Buyer Pack now (spec 2026-09-05); the
      // stage reads it itself and a picked lender is declared back into the pack.
      const canCaptureLender = stageId === 'buyer-5' && !!props.transactionId;
      const stageSide = stageId === 'buyer-5' ? 'buyer' : 'seller';
      return (
        <>
        <ConveyancerQuotesStage
          stageSide={stageId === 'buyer-5' ? 'buyer' : 'seller'}
          viewerSide={props.dealSide}
          postcode={postcode || ''}
          transactionId={props.transactionId || ''}
          partyName={props.partyName ?? ''}
          partyEmail={props.partyEmail ?? ''}
          propertyAddress={props.propertyAddress ?? ''}
          // Requesting estimates does not finish the stage: it completes when
          // the instructed firm joins the deal (see useTransactionFlow). Just
          // refresh the next-step readers.
          onQuotesRequested={props.isEditing ? handleProviderEditComplete : (): void => props.onAfterEdit?.()}
          readBuyerLender={stageId === 'buyer-5'}
          joinedConveyancer={props.conveyancers?.[stageSide] ?? null}
          onLenderCaptured={
            canCaptureLender
              ? (lender): void => { void declareBuyerPack(props.transactionId as string, { lenderName: lender }).catch((err: unknown) => logger.warn('[funding] lender capture failed', err)); }
              : undefined
          }
        />
        <ConveyancerDirectConfirm
          isClientConfirmed={stage.completionBasis === 'client-confirmed'}
          isComplete={stage.status === 'completed'}
          canConfirm={props.dealSide === stageSide && !!props.onConfirmConveyancerDirect}
          onConfirm={() => props.onConfirmConveyancerDirect?.(stageId)}
        />
        </>
      );
    }
    case 'seller-6': return <ContractExchangeStage {...props} journeyRole="seller" />;
    case 'seller-7': return <CompletionStage {...props} journeyRole="seller" />;
    case 'buyer-7': return <CompletionStage {...props} journeyRole="buyer" />;
    case 'buyer-1': return <PropertyMatchedStage {...props} />;
    case 'buyer-2':
      return (
        <MortgageFundingStage
          {...props}
          isEditing={props.isEditing}
          onCancelEdit={props.onCancelEdit ? () => props.onCancelEdit?.(stageId) : undefined}
          onAfterEdit={props.onAfterEdit}
        />
      );
    case 'buyer-3':
      return (
        <SurveyPanel
          onSelect={handleProviderSelect}
          selectedId={selectedProviderId}
          onContinue={(providerId) => {
            // SurveyPanel calls this only once the survey is arranged (the
            // referral has been sent, or a provider with no referral step was
            // chosen). Record the provider, then complete the stage — or, in
            // edit mode, run the edit housekeeping instead.
            handleProviderContinue(providerId);
            if (props.isEditing) handleProviderEditComplete();
            else onComplete?.(stageId);
          }}
          onReportUploaded={onPanelDone}
          postcode={postcode}
          transactionId={props.transactionId}
          partyName={props.partyName}
          partyEmail={props.partyEmail}
          propertyAddress={props.propertyAddress}
          propertyValue={props.propertyValue}
          uprn={props.uprn}
        />
      );
    case 'buyer-4': return <ReviewSellerPackStage {...props} />;
    case 'buyer-6': return <ContractExchangeStage {...props} journeyRole="buyer" />;
    default: return null;
  }
}

function LoadingState(): ReactElement {
  return (
    <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-[#060b18]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500 mx-auto mb-4" />
        <p className="text-slate-500 dark:text-slate-400">Loading transaction...</p>
      </div>
    </div>
  );
}

/**
 * The signed-in account is not on this deal. Before this state existed the
 * page composed itself from the public listing, the flow state cached in the
 * browser and a default journey, and every real action then failed with a
 * different message (2026-10-10: a second account saw a working-looking
 * seller page whose uploads hit the storage fence).
 */
function NotAPartyState(): ReactElement {
  return (
    <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-[#060b18]">
      <div className="text-center max-w-md px-6">
        <p className="text-slate-800 dark:text-slate-100 font-semibold mb-2">You're not on this transaction</p>
        <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">
          The account you're signed in with isn't a party to this deal. If you were invited, sign in with the
          account that received the invite. Otherwise ask the seller to share the transaction with you.
        </p>
        <Link
          to="/dashboard"
          className="inline-block px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-700 text-white rounded-xl text-sm font-semibold"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }): ReactElement {
  return (
    <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-[#060b18]">
      <div className="text-center max-w-sm">
        <p className="text-red-500 dark:text-red-400 font-medium mb-2">Failed to load transaction</p>
        <p className="text-slate-500 text-sm mb-4">{message}</p>
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-700 text-white rounded-xl text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    </div>
  );
}

function TransactionFlowPageForDeal(): ReactElement {
  const { id = '' } = useParams<{ id: string }>();
  const stageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [propertyListing, setPropertyListing] = useState<RightmovePropertyListing | null>(null);
  const [helpStageId, setHelpStageId] = useState<string | null>(null);
  const [searchArea, setSearchArea] = useState<SearchAreaInfo | null>(null);
  // Progress dashboards (phase bar, checklist, searches tracking) collapse by
  // default so an anxious seller meets the next action first, not 4 panels.
  // When user clicks Edit on a provider stage, we gate entry into edit mode
  // behind a confirm dialog because the swap has real-world consequences
  // (cancels the existing quote request). null = no dialog, otherwise the
  // stage id awaiting confirmation.
  const [confirmingProviderEdit, setConfirmingProviderEdit] = useState<string | null>(null);

  // Per-tx dismiss state for cards the user can hide. Each one persists in
  // localStorage and pairs with a small restore pill rendered in place.
  const queryClient = useQueryClient();
  const inviteDismiss = useDismiss(`buyerInvite:${id}`);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    // Hydrate from chain (localStorage-first, on-chain fallback) so the listing —
    // and the postcode / address / title it carries — survives across devices and
    // reaches the buyer, who never had the seller's localStorage copy. The listing
    // JSON is the authoritative store for these details; the transaction record's
    // own postcode/address fields are only set at creation and never re-synced.
    void syncListingFromChain(id).then((listing) => {
      if (!cancelled && listing) setPropertyListing(listing);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Current user's name / email for stamping provider orders + TopBar role label.
  const supabaseUser = useAuthStore((s) => s.supabaseUser);
  const storeProfile = useAuthStore((s) => s.userProfile);
  const currentUserName =
    storeProfile?.name
    || (supabaseUser?.user_metadata?.name as string | undefined)
    || supabaseUser?.email?.split('@')[0]
    || 'User';
  const currentUserEmail = supabaseUser?.email ?? '';
  const principalId = useAuthStore((s) => s.principalId);

  const {
    transaction,
    userRole,
    dealSide,
    conveyancerSide,
    stages,
    otherPartyStages,
    activeJourney,
    providerSelections,
    selectProvider,
    clearProvider,
    rateProvider,
    completeStage: rawCompleteStage,
    confirmConveyancerDirect,
    totalCostPence,
    editingStageIds,
    setStageEditing,
    isLoading,
    error,
    accessDenied,
    invalidationKey,
    bumpInvalidationKey,
  } = useTransactionFlow(id);

  // A deal's creator has no off-chain party row unless something trusted
  // writes it (monorepo runbook 2026-09-02-transaction-party-roles-not-recorded),
  // and document sharing, search visibility and ID & AML all read that row.
  // Ask once per visit when this viewer has none — also the backfill for
  // deals created before that writer existed.
  useEffect(() => {
    if (!id || dealSide === 'other') return;
    void (async (): Promise<void> => {
      await partyRoleService.ensureMyRoleFromChain(id);
      await queryClient.invalidateQueries({ queryKey: directSaleKey(id) });
      await queryClient.invalidateQueries({ queryKey: memorandumKey(id) });
    })();
  }, [id, dealSide, queryClient]);

  const { turboMode, setTurboMode, toServiceProvider } = useProviderFlow(
    transaction?.postcode,
  );

  // Move Narrator (push-on-blocker-change), on for every user. Detection is
  // gated on a genuine change inside the hook; it re-checks whenever the
  // invalidation key bumps (same trigger that refetches NextStepCard).
  useMoveNarrator({
    txId: id,
    role: userRole,
    propertyAddress:
      transaction?.propertyAddress || propertyListing?.address || 'Unknown property',
    refreshKey: invalidationKey,
  });

  const completeStage = (stageId: string): void => {
    const el = stageRefs.current.get(stageId);
    if (el) {
      const rect = el.getBoundingClientRect();
      fireConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
    rawCompleteStage(stageId);
  };

  // Filter out hidden stages (seller-4 Buyer Progress is a sidebar card)
  // Must be above early returns to satisfy React hook rules
  const visibleStages = useMemo(
    () => routeStagesOf(stages),
    [stages],
  );

  // Horizontal stage tabs: one stage is selected at a time and renders its
  // detail card below the tab row. null = "no explicit choice yet" — resolve
  // to the first active stage, else the first stage. Reset on role toggle.
  const [activeStageId, setActiveStageId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(true);

  useEffect(() => {
    setActiveStageId(null);
    setDetailOpen(true);
  }, [activeJourney]);

  const resolvedStageId = useMemo(
    () => resolveActiveStageId(activeStageId, activeJourney, visibleStages),
    [activeStageId, visibleStages, activeJourney],
  );

  // Back from paying for a title pull with Stage 1 done: open the pack once.
  const openSalesPack = useCallback(() => setActiveStageId(SALES_PACK_TAB_ID), []);
  useTitlePullResumeRedirect({
    transactionId: id,
    isSellerWithStage1Done:
      activeJourney === 'seller' && stages.some((s) => s.id === 'seller-1' && s.status === 'completed'),
    hasChosenStage: activeStageId !== null,
    openSalesPack,
  });

  // Stage 0 badge — "6 of 9" while assembling, "Complete" when done. A
  // placeholder keeps the tab present pre-load so the stage row never shifts.
  const { readiness: packReadiness } = usePackReadiness(id);
  // Stage 1 saves the title number the pack's £7 pull needs: re-read the pack.
  const refreshPackReadiness = useRefreshPackReadiness(id ?? '');
  const salesPackSummary = salesPackSummaryOf(packReadiness);
  const linkedMove = useLinkedMove(id);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (accessDenied) return <NotAPartyState />;
  // A firm acting on the deal works it from its matter page, which says which
  // side it acts for; this page is a client's journey (card 5de4b8d4).
  const matterPath = conveyancerMatterPath(id, conveyancerSide, dealSide);
  if (matterPath) return <Navigate to={matterPath} replace />;

  const inviteCode = transaction?.inviteCode ?? null;
  // Prefer the canister's stored address; fall back to the imported listing
  // (Rightmove / Purplebricks) when the transaction record hasn't captured
  // it yet — otherwise the topbar reads "Unknown property" while the listing
  // card on the same screen happily shows the address.
  const propertyAddress =
    transaction?.propertyAddress
    || propertyListing?.address
    || 'Unknown property';
  // Falsy-aware resolution — see resolvePropertyPostcode for why `||` not `??`.
  const postcode = resolvePropertyPostcode(transaction?.postcode, propertyListing?.postcode);

  const isStage1Done = stages.some(s => s.id === 'seller-1' && s.status === 'completed');

  // Site context fields — will be populated once transaction metadata includes developer platform data.
  // For now, read from the raw transaction object (fields may not exist yet).
  const txRecord = transaction as Record<string, unknown> | null;
  const siteId = typeof txRecord?.site_id === 'string' ? txRecord.site_id : undefined;
  const siteName = typeof txRecord?.site_name === 'string' ? txRecord.site_name : undefined;
  const plotId = typeof txRecord?.plot_id === 'string' ? txRecord.plot_id : undefined;
  const uprn = typeof txRecord?.uprn === 'string' ? txRecord.uprn : undefined;

  const activeStage = visibleStages.find((s) => s.id === resolvedStageId) ?? null;

  // The stage's level for this viewer (lib/dealAccess). The stage card's own
  // header carries its done / not done state, so `status` and `hidden` show
  // that header with nothing inside; `view` shows everything, switched off.
  const activeStageLevel = activeStage ? accessForId(activeStage.id, dealSide) : 'act';
  const withStageAccess = (content: ReactNode): ReactNode => {
    if (activeStageLevel === 'act') return content;
    if (activeStageLevel === 'view') return <ViewOnlyFrame side={dealSide}>{content}</ViewOnlyFrame>;
    return null;
  };

  const selectStage = (stageId: string): void => {
    setActiveStageId(stageId);
    setDetailOpen(true);
  };

  const ownRoute = (
    <StageTabs
      stages={visibleStages}
      buyerSideOrder={activeJourney === 'seller' ? BUYER_SIDE_STAGE_ORDER : undefined}
      salesPackSummary={salesPackSummary}
      salesPackTitle={salesPackTitleFor(activeJourney)}
      activeStageId={resolvedStageId}
      onSelect={selectStage}
      onHelpClick={setHelpStageId}
      isFrameless={linkedMove !== null}
    />
  );

  return (
    <UserPageFrame
      className="relative min-h-screen bg-gray-50 transition-colors dark:bg-[#060b18]"
      title={tidyPlotName(propertyAddress)}
      subtitle={postcode}
      backTo="/dashboard"
      backLabel="Back to dashboard"
    >
      {/* Ambient orbs */}
      <div className="fixed -top-32 right-[15%] w-[500px] h-[500px] bg-[radial-gradient(circle,rgba(15,118,110,0.05)_0%,transparent_65%)] dark:bg-[radial-gradient(circle,rgba(15,118,110,0.1)_0%,transparent_65%)] pointer-events-none" />
      <div className="fixed -bottom-24 left-[8%] w-[400px] h-[400px] bg-[radial-gradient(circle,rgba(132,169,140,0.04)_0%,transparent_65%)] dark:bg-[radial-gradient(circle,rgba(132,169,140,0.07)_0%,transparent_65%)] pointer-events-none" />

      <TopBar
        transactionId={id ?? ''}
        sellerName={activeJourney === 'seller' ? currentUserName : 'Seller'}
        buyerName={
          // Only show a buyer name once the buyer has joined (buyer principal
          // is distinct from the seller — `assignBuyer` has fired). Before
          // that, hide.
          transaction?.buyer && transaction.buyer !== transaction.seller
            ? activeJourney === 'buyer'
              ? currentUserName
              : 'Buyer'
            : null
        }
        stages={stages}
        totalCostPence={totalCostPence}
        providerSelections={providerSelections}
        thumbnailUrl={propertyListing?.images?.[0]?.url}
      />

      <div className="px-5 lg:px-7 py-5 pb-28 lg:pb-8 relative z-10">
        {/* Site context banner — shown when transaction came from developer reservation */}
        {activeJourney === 'buyer' && (
          <SiteContextBanner
            transactionSiteId={siteId}
            transactionSiteName={siteName}
            transactionPlotId={plotId}
          />
        )}

        <TransactionTabs
          dealSide={dealSide}
          onGoToStage={selectStage}
          context={{
            transactionId: id ?? '',
            uprn,
            postcode: postcode ?? undefined,
            propertyAddress: propertyAddress !== 'Unknown property' ? propertyAddress : undefined,
          }}
          overviewTop={(
            <>

        {/* Horizontal stage tabs — selecting one renders its detail card in
            the main column below. The seller journey gets a selectable
            "Buyer side" tab at stage 4, and the sales pack leads as Stage 0
            so the upfront-information artefact sits before List Property. */}
        {linkedMove ? <MoveTracksCard pair={linkedMove} currentDealId={id ?? ''} ownRoute={ownRoute} refreshKey={invalidationKey} /> : ownRoute}

        {/* Admin-only: fire the Move Narrator on demand against the current
            state so the AI card appears in seconds, without needing a real
            blocker change. For testing / demoing the push. */}
        {id && (
          <MoveNarratorPreviewButton
            txId={id}
            role={userRole}
            propertyAddress={
              transaction?.propertyAddress || propertyListing?.address || 'Unknown property'
            }
            className="mb-4"
          />
        )}

        {/* Move Narrator "where's my move?" AI card — surfaced inline (and as a
            toast) the moment one is delivered, so the user sees it in context,
            not only in the notification bell. */}
        {id && <MoveNarratorBanner txId={id} className="mb-4" />}

        {id && <SaleAgreedLine transactionId={id} refreshKey={invalidationKey} className="mb-4" />}
        {id && <SearchAgeLine transactionId={id} refreshKey={invalidationKey} className="mb-4" />}
        {/* Mortgage offer expiry: every party sees it once the buyer's offer is within a month of running out. */}
        {id && <OfferExpiryLine transactionId={id} refreshKey={invalidationKey} className="mb-4" />}

        {/* Agent CRM: whom the viewer acts for, or who acts for the viewer, with the withdrawal. */}
        {id && <MandateBanners transactionId={id} myRole={userRole} className="mb-4" />}
        {/* The seller adds their estate agent; once accepted the banner above takes over. */}
        {id && (
          <AddEstateAgentPanel transactionId={id} dealSide={dealSide} className="mb-4" />
        )}
            </>
          )}
          overview={(
            <>
              {resolvedStageId === SALES_PACK_TAB_ID ? (
                <SalesPackTab
                  transactionId={id ?? ''}
                  uprn={uprn}
                  postcode={postcode ?? undefined}
                  propertyAddress={propertyAddress !== 'Unknown property' ? propertyAddress : undefined}
                  onGoToStage={selectStage}
                  readOnly={!canAct('salesPack', dealSide)}
                />
              ) : resolvedStageId === BUYER_SIDE_TAB_ID ? (
                <BuyerSideStagePlaceholder stageNumber={4} />
              ) : (
                activeStage && (
                  <div
                    ref={(el) => { if (el) stageRefs.current.set(activeStage.id, el); }}
                  >
                    <StageCard
                      stage={activeStage}
                      isExpanded={detailOpen}
                      onToggle={() => setDetailOpen((open) => !open)}
                      onHelpClick={setHelpStageId}
                      isEditing={editingStageIds.includes(activeStage.id)}
                      onEditClick={canReopenStage(activeStage.id) && activeStageLevel === 'act'
                        ? (sid) => {
                            if (reopenNeedsConfirm(sid)) {
                              // Provider swaps cancel the existing quote
                              // request — gate entry behind a confirm dialog.
                              setConfirmingProviderEdit(sid);
                            } else {
                              setStageEditing(sid, true);
                            }
                          }
                        : undefined}
                      onCloseEdit={(sid) => setStageEditing(sid, false)}
                    >
                      {detailOpen &&
                        withStageAccess(renderStageContent(activeStage.id, {
                          stage: activeStage,
                          onSelectProvider: selectProvider,
                          onClearProvider: clearProvider,
                          onRateProvider: rateProvider,
                          onComplete: completeStage,
                          onConfirmConveyancerDirect: confirmConveyancerDirect,
                          providerSelection: providerSelections.get(activeStage.id),
                          postcode: postcode || undefined,
                          turboMode,
                          onTurboToggle: setTurboMode,
                          toServiceProvider,
                          inviteCode: inviteCode || undefined,
                          transactionId: id,
                          onListingImported: (listing: RightmovePropertyListing): void => {
                            setPropertyListing(listing);
                            refreshPackReadiness();
                          },
                          otherPartyStages,
                          // Stamp provider orders with the current user's real
                          // identity — previously these were empty strings so
                          // the search / conveyancer requests had no requester.
                          partyName: currentUserName,
                          partyEmail: currentUserEmail,
                          propertyAddress,
                          // Structured fields straight off the listing, so
                          // supplier orders never depend on re-parsing the
                          // flattened address string.
                          addressParts: propertyListing
                            ? {
                                addressLine1: propertyListing.addressLine1,
                                addressLine2: propertyListing.addressLine2,
                                town: propertyListing.town,
                                county: propertyListing.county,
                                postcode: propertyListing.postcode,
                              }
                            : undefined,
                          propertyValue: propertyListing?.price,
                          uprn: uprn ?? propertyListing?.uprn,
                          onSearchAreaResolved: setSearchArea,
                          tenure: propertyListing?.tenure ?? null,
                          isEditing: editingStageIds.includes(activeStage.id),
                          onCancelEdit: (sid) => setStageEditing(sid, false),
                          onAfterEdit: bumpInvalidationKey,
                          viewerRole: userRole,
                          dealSide,
                          // The canister's agreed price only: a listing price is
                          // not the price completed at, so it is never hashed.
                          purchasePrice: transaction?.amount,
                          viewerIsParty: transaction ? isDealParty(transaction, principalId) : false,
                          keysRole: transaction ? keysRoleOf(transaction, principalId) : 'none',
                          sellerConveyancer: transaction?.sellerConveyancer ?? null,
                          completionDate: transaction?.completionDate,
                          conveyancers: transaction?.conveyancers ?? NO_CONVEYANCERS,
                        }))}
                    </StageCard>
                  </div>
                )
              )}
            </>
          )}
          sidebar={(
            <>
            {/* The seller's offer card. On an agency's deal: the buyer invite code, shown to the seller until a buyer joins.
                Lives here (top of rail) rather than inside PropertyListingCard
                (which only appears after Stage 1 done) so the code is visible
                from the moment the transaction is created. Dismissible —
                restore pill renders in place when hidden. */}
            {activeJourney === 'seller' && accessFor('buyerInvite', dealSide) !== 'hidden' && (
              <OfferCard
                transactionId={id ?? ''}
                isPropertyListed={isStage1Done}
                isSeller={dealSide === 'seller'}
                onChanged={bumpInvalidationKey}
                soldElsewhere={inviteDismiss.dismissedTag === null ? (
                  <BuyerInviteCard
                    inviteCode={inviteCode}
                    buyerJoined={!!(transaction?.buyer && transaction.buyer !== transaction.seller)}
                    onDismiss={() => inviteDismiss.dismiss()}
                  />
                ) : (
                  <RestorePill label="invite code" onClick={inviteDismiss.restore} />
                )}
              />
            )}

            {id && <MemorandumCard transactionId={id} facts={factsOf(propertyListing)} />}

            {id && <BotPanelCard transactionId={id} />}

            {/* Help panel (shown when ? is clicked) */}
            {helpStageId && (
              <StageHelpPanel stageId={helpStageId} searchArea={searchArea} onClose={() => setHelpStageId(null)} />
            )}

            {/* Property listing card */}
            {(isStage1Done || propertyListing) && (
              <PropertyListingCard listing={propertyListing} inviteCode={inviteCode || undefined} />
            )}

            {/* Other-party progress — back in the sidebar with the reflowed
                layout: the stage tabs only show one journey at a time, so a
                compact read on the other side's progress earns its place. */}
            <OtherPartyProgressCard
              stages={otherPartyStages}
              transactionId={id}
              otherPartyRole={activeJourney === 'seller' ? 'buyer' : 'seller'}
            />

            {/* HMLR title-pull moved into Stage 1's PropertyDetailsForm
                (next to the title-number field). Edit the listing card
                to expand the form and reach the £7 / View existing
                Title button there. */}

            {/* Blockchain Audit link */}
            <a
              href={`/transaction/${id}/audit`}
              className="flex items-center gap-3 px-4 py-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 hover:bg-teal-100/50 dark:hover:bg-teal-900/30 transition-colors group"
            >
              <svg className="w-5 h-5 text-teal-600 dark:text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
              <div>
                <div className="text-sm font-medium text-teal-700 dark:text-teal-300 font-['DM_Sans'] group-hover:text-teal-800 dark:group-hover:text-teal-200">
                  View Blockchain Audit
                </div>
                <div className="text-xs text-teal-600/70 dark:text-teal-400/70 font-['DM_Sans']">
                  Verified transaction record
                </div>
              </div>
              <svg className="w-4 h-4 ml-auto text-teal-500 dark:text-teal-500 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </a>
            </>
          )}
        />
      </div>

      <CostFooterMobile
        totalCostPence={totalCostPence}
        providerSelections={providerSelections}
      />

      <ConfirmEditDialog
        open={confirmingProviderEdit !== null}
        title="Change provider?"
        message="Editing this stage will cancel your current quote request. The new firm will receive a fresh request with all your transaction details. Your existing order is kept on the audit trail for reference."
        confirmLabel="Yes, change provider"
        onConfirm={() => {
          if (confirmingProviderEdit) {
            setStageEditing(confirmingProviderEdit, true);
          }
          setConfirmingProviderEdit(null);
        }}
        onCancel={() => setConfirmingProviderEdit(null)}
      />
    </UserPageFrame>
  );
}

export default function TransactionFlowPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  return <TransactionFlowPageForDeal key={id} />;
}
