/**
 * Transaction Audit Service
 * Queries ICP canisters and Supabase to assemble a complete audit report.
 * All canister queries run in parallel via Promise.allSettled.
 * Each data field is attributed to its source (blockchain or Supabase).
 */

import { icpService } from './icp.service';
import { supabase } from '../lib/supabase';
import { logger } from '@/utils/logger';
import { hiddenDocumentStatuses, toDocumentStatusRows, type DocumentStatusRow } from '@/lib/documentStatus';
import { describeAuditCode } from '@/lib/auditCodes';
import { clearedProgressSentence } from '@/lib/buyerRelease';
import { describeSaleAgreed, describeSaleEvent } from '@/lib/saleEventDetails';
import { simulatedLrNote } from '@/lib/simulatedLrSubmission';
import { dealConveyancersOf } from '@/lib/dealConveyancers';

// ============================================
// TYPES
// ============================================

export type IntegrityStatus = 'verified' | 'warning' | 'discrepancy';

export interface AuditEvent {
  eventId: number;
  transactionId: string;
  eventType: string;
  timestamp: number;
  caller: string;
  details: string;
  metadata: string | null;
  /** Set on the simulated pre-2026-11-11 Land Registry submissions; see simulatedLrSubmission.ts. */
  note?: string | null;
}

export interface DocumentAuditEntry {
  id: number;
  fileName: string;
  docType: string;
  fileHash: string;
  fileSize: number;
  uploadedAt: number;
  uploadedBy: string;
  verified: boolean;
  verificationStatus: 'verified' | 'pending' | 'failed' | 'none';
}

export interface PaymentRecord {
  id: string;
  amount: number;
  currency: string;
  status: string;
  transactionId: string;
  createdAt: string;
  source: 'supabase';
}

export interface CrossReferenceResult {
  paymentId: string;
  matchedOnChain: boolean;
  timestampDelta: number | null;
}

export interface IntegrityVerification {
  overallStatus: IntegrityStatus;
  documentHashesVerified: boolean;
  crossReferenceStatus: 'all_matched' | 'warnings' | 'discrepancies_found';
  crossReferences: CrossReferenceResult[];
  canisterAvailability: Record<string, boolean>;
}

export interface HmlrFetchAudit {
  titleNumber: string;
  responseHash: string;
  fetchedAt: number; // nanoseconds since epoch (canister Time.now())
  fetchedBy: string;
}

export interface AuditReport {
  reportGeneratedAt: string;
  transactionId: string;
  dataSources: {
    blockchain: {
      network: 'ic';
      canistersQueried: string[];
      queryTimestamp: string;
    };
    supabase: {
      project: string;
      tablesQueried: string[];
    };
  };
  transaction: Record<string, unknown> | null;
  property: Record<string, unknown> | null;
  parties: AuditParty[];
  documents: DocumentAuditEntry[];
  /** On this deal, but this viewer cannot open them: no name, hash or uploader. */
  withheldDocuments: DocumentStatusRow[];
  verifications: Record<string, unknown>[];
  blockchainEventLog: AuditEvent[];
  landRegistry: Record<string, unknown> | null;
  hmlrFetch: HmlrFetchAudit | null;
  efficiencyMetrics: Record<string, unknown> | null;
  chainPosition: Record<string, unknown>[] | null;
  payments: PaymentRecord[];
  skillExecutions: Record<string, unknown>[];
  consentTrail: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  integrityVerification: IntegrityVerification;
  reportHash: string | null;
  errors: Record<string, string>;
}

// ============================================
// PARTIES + STATUS (raw Candid shapes)
// ============================================

export interface AuditParty {
  role: string;
  name: string | null;
  principal: string;
}

const PARTY_ROLE_LABELS: Record<string, string> = {
  primary_seller: 'Seller',
  secondary_seller: 'Joint seller',
  primary_buyer: 'Buyer',
  secondary_buyer: 'Joint buyer',
};

/** Candid `opt T` decodes to `[] | [T]`; anything else is passed through. */
function unwrapOpt<T>(value: unknown): T | null {
  if (Array.isArray(value)) return (value[0] as T | undefined) ?? null;
  return (value as T | null | undefined) ?? null;
}

/** First key of a Candid variant (`{ active: null }` → 'active'); strings pass through. */
function variantKey(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return Object.keys(value)[0] ?? null;
  return null;
}

function principalText(value: unknown): string {
  if (typeof value === 'string') return value;
  const p = value as { toText?: () => string } | null | undefined;
  return typeof p?.toText === 'function' ? p.toText() : String(value ?? 'unknown');
}

/** `{ land_registry_registered: null }` → 'Land registry registered'. */
export function formatTransactionStatus(status: unknown): string {
  const key = variantKey(status);
  if (!key) return 'Unknown status';
  const words = key.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Parties from the raw transaction record. The `seller` / `buyer` slots are
 * the source of truth; the `sellers` / `buyers` lists are written once at
 * creation and are not kept in step with the slots (a fresh deal lists its
 * creator as primary buyer, and a seller handover leaves that entry behind),
 * so they only add names and joint parties here. Both lists are
 * `opt vec TransactionParty` and arrive wrapped one level deeper (`[[...]]`).
 *
 * A buyer slot holding the seller is the no-buyer-yet placeholder and is left
 * out. On an agent-led deal the agent holds the seller slot until the invited
 * seller signs in, so that row says "Estate agent".
 */
export function extractParties(tx: Record<string, unknown>): AuditParty[] {
  const list = (value: unknown): Record<string, unknown>[] => {
    const inner = unwrapOpt<unknown>(value);
    return Array.isArray(inner) ? (inner as Record<string, unknown>[]) : [];
  };
  const listed = [...list(tx.sellers), ...list(tx.buyers)].map((party) => ({
    roleKey: variantKey(party.role),
    name: typeof party.name === 'string' && party.name.trim() ? party.name.trim() : null,
    principal: principalText(party.principal),
  }));
  const nameOf = (principal: string) => listed.find((p) => p.principal === principal && p.name)?.name ?? null;

  const parties: AuditParty[] = [];
  const seller = tx.seller != null ? principalText(tx.seller) : null;
  const buyer = tx.buyer != null ? principalText(tx.buyer) : null;
  const createdBy = tx.createdBy != null ? principalText(tx.createdBy) : null;
  if (seller) {
    const agentHolds = variantKey(tx.mode) === 'agent' && seller === createdBy;
    parties.push({ role: agentHolds ? 'Estate agent' : 'Seller', name: nameOf(seller), principal: seller });
  }
  if (buyer && buyer !== seller) parties.push({ role: 'Buyer', name: nameOf(buyer), principal: buyer });

  for (const p of listed) {
    if (p.roleKey !== 'secondary_seller' && p.roleKey !== 'secondary_buyer') continue;
    if (parties.some((q) => q.principal === p.principal)) continue;
    parties.push({ role: PARTY_ROLE_LABELS[p.roleKey], name: p.name, principal: p.principal });
  }
  const conveyancers = dealConveyancersOf(tx);
  for (const [side, firm] of [['Seller', conveyancers.seller], ['Buyer', conveyancers.buyer]] as const) {
    if (!firm) continue;
    parties.push({ role: `${side}'s conveyancer`, name: firm.firmName, principal: firm.principal });
  }
  return parties;
}

export function uniqueDocuments(documents: DocumentAuditEntry[]): DocumentAuditEntry[] {
  const seen = new Map<string, DocumentAuditEntry>();
  for (const doc of documents) {
    const key = doc.fileHash ? `${doc.fileHash}|${doc.fileName}` : `id:${doc.id}`;
    const kept = seen.get(key);
    if (!kept) seen.set(key, doc);
    else if (doc.verified && !kept.verified) seen.set(key, { ...doc, uploadedAt: Math.min(doc.uploadedAt, kept.uploadedAt) });
  }
  return [...seen.values()];
}

export function withDelegates(parties: AuditParty[], delegates: ReadonlyArray<readonly [string, string]>): AuditParty[] {
  const out = [...parties];
  for (const [party, delegate] of delegates) {
    if (out.some((q) => q.principal === delegate)) continue;
    const actsFor = parties.find((q) => q.principal === party)?.role.toLowerCase();
    out.push({ role: actsFor ? `Estate agent for the ${actsFor}` : 'Estate agent', name: null, principal: delegate });
  }
  return out;
}

// ============================================
// MILESTONE GROUPING
// ============================================

export interface Milestone {
  name: string;
  status: 'completed' | 'active' | 'pending';
  events: AuditEvent[];
}

const MILESTONE_MAP: Record<string, string> = {
  // Seller setup + progress
  transaction_created: 'Property Listed',
  // An agent-led deal's invited seller signed in and took the seller slot.
  seller_handed_over: 'Seller Joined',
  // A seller or buyer lets an estate agency act for them (or withdraws it).
  delegation_granted: 'Estate Agent',
  delegation_revoked: 'Estate Agent',
  // Stage-1 title pull — deliberately NOT the terminal 'Land Registry'
  // milestone (that's the AP1 submission at completion); mapping it there
  // would render a freshly-listed transaction as journey-complete.
  hmlr_register_fetched: 'Title Register Fetched',
  searches_ordered: 'Searches Ordered',
  searches_signed_off: 'Searches Signed Off',
  searches_signoff_revoked: 'Searches Signed Off',
  seller_forms_completed: 'Seller Forms Complete',
  seller_conveyancer_confirmed: 'Providers Selected',

  // Buyer setup + progress
  buyer_joined: 'Buyer Joined',
  buyer_self_assigned: 'Buyer Joined',
  buyer_assigned: 'Buyer Joined', // transaction_manager.assignBuyer
  plot_claimed: 'Buyer Joined', // developer plot claimed via its invite code
  buyer_onboarded: 'Buyer Onboarded',
  mortgage_confirmed: 'Mortgage Confirmed',
  survey_completed: 'Survey Complete',
  sellers_pack_reviewed: 'Seller Pack Reviewed',
  buyer_conveyancer_confirmed: 'Providers Selected',

  // Shared milestones
  quote_requested: 'Quotes Requested',
  quote_received: 'Quotes Received',
  provider_selected: 'Providers Selected',
  conveyancer_selected: 'Providers Selected',
  document_uploaded: 'Documents Uploaded',
  doc_registered: 'Documents Uploaded', // transaction_manager.onDocumentRegistered
  document_verified: 'Documents Verified',
  aml_verified: 'AML Verified',
  stage_completed: 'Stages Completed',
  party_signature: 'Contracts Signed',
  contract_exchanged: 'Contracts Exchanged',
  blockchain_completed: 'Completion',
  lr_submission: 'Land Registry',
  lr_submission_failed: 'Land Registry',
  payment_recorded: 'Payment',
  deposit_sent: 'Payment',
  bank_detail_warning_shown: 'Payment',
  completion_side_confirmed: 'Completion Confirmed',
  keys_released: 'Completion',
  registration_awaited: 'Land Registry',

  provider_cleared: 'Providers Selected',
  provider_changed: 'Providers Selected',
  quote_accepted: 'Providers Selected',
  seller_conveyancer_client_confirmed: 'Providers Selected',
  buyer_conveyancer_client_confirmed: 'Providers Selected',

  party_added: 'Parties & Access',
  party_removed: 'Parties & Access',
  party_left: 'Parties & Access',
  buyer_left: 'Parties & Access',
  buyer_revoked: 'Parties & Access',
  solicitor_assigned: 'Parties & Access',
  solicitor_removed: 'Parties & Access',
  conveyancer_handed_over: 'Parties & Access',
  conveyancer_joined: 'Parties & Access',
  doc_shared: 'Parties & Access',
  doc_share_revoked: 'Parties & Access',
  bot_connected: 'Parties & Access',
  bot_disconnected: 'Parties & Access',

  listing_updated: 'Property Details',
  listing_linked: 'Property Details',
  title_number_updated: 'Property Details',
  price_changed: 'Property Details',
  property_attested: 'Property Details',
  cross_reference_run: 'Property Details',
  logbook_seeded: 'Property Details',
  logbook_seed_skipped: 'Property Details',
  document_fact_recorded: 'Property Details',
  member_docs_updated: 'Property Details',
  pdtf_exported: 'Property Details',
  pdtf_imported: 'Property Details',
  chain_linked: 'Property Details',
  chain_unlinked: 'Property Details',
  scan_completed: 'Property Details',

  ta6_uploaded: 'Property Forms',
  ta6_upload_withdrawn: 'Property Forms',
  ta6_updated: 'Property Forms',
  ta7_uploaded: 'Property Forms',
  ta7_upload_withdrawn: 'Property Forms',
  ta7_updated: 'Property Forms',
  ta10_uploaded: 'Property Forms',
  ta10_upload_withdrawn: 'Property Forms',
  ta10_updated: 'Property Forms',
  ta6_wording_acknowledged: 'Property Forms',

  enquiry_raised: 'Enquiries',
  enquiry_answered: 'Enquiries',
  enquiry_closed: 'Enquiries',
  enquiry_checked: 'Enquiries',
  brief_composed: 'Enquiries',
  brief_sent: 'Enquiries',
  buyer_pack_item_ready: 'Buyer Pack',
  buyer_pack_item_withdrawn: 'Buyer Pack',

  stall_nudge_sent: 'Progress Chasing',
  stall_counterparty_told: 'Progress Chasing',
  stall_escalated: 'Progress Chasing',
  monitor_nudge_sent: 'Progress Chasing',
  blocker_changed: 'Progress Chasing',
  stage_changed: 'Progress Chasing',

  instruction_taken: 'Estate Agent',
  offer_accepted: 'Estate Agent',
  memorandum_issued: 'Memorandum of Sale',
  memorandum_signed_by_seller: 'Memorandum of Sale',
  memorandum_signed_by_buyer: 'Memorandum of Sale',
  sale_fell_through: 'Estate Agent',
  sale_agreed_recorded: 'Sale Agreed',
  agent_on_behalf_action: 'Estate Agent',
  agent_note_anchored: 'Estate Agent',
  // `joined_buyer_already_taken` is intentionally left unmapped → 'Other'. It
  // records a rejected self-assign attempt (the buyer slot was already filled),
  // which is an audit anomaly worth keeping on-chain but is NOT a progress
  // milestone — surfacing it as one would falsely imply a buyer joined.
};

const MILESTONE_ORDER = [
  'Property Listed', 'Seller Joined', 'Estate Agent', 'Sale Agreed', 'Title Register Fetched', 'Searches Ordered', 'Searches Signed Off', 'Seller Forms Complete',
  'Buyer Joined', 'Buyer Onboarded', 'Mortgage Confirmed',
  'Survey Complete', 'Seller Pack Reviewed',
  'Quotes Requested', 'Quotes Received', 'Providers Selected',
  'Documents Uploaded', 'Documents Verified', 'AML Verified',
  'Stages Completed', 'Contracts Signed', 'Contracts Exchanged',
  'Payment', 'Completion Confirmed', 'Completion', 'Land Registry',
  'Property Details', 'Property Forms', 'Parties & Access', 'Enquiries', 'Buyer Pack', 'Progress Chasing', 'Other',
];

// Reaching either of these means the transaction has finished its journey, so
// the furthest-progressed milestone is itself "completed" rather than "active".
const TERMINAL_MILESTONES = new Set(['Completion', 'Land Registry']);
// Recorded and shown, but never where the deal "is": 'Other' is the catch-all
// and an agent joining or leaving is not a step of the sale itself.
const NON_PROGRESS_MILESTONES = new Set([
  'Other', 'Estate Agent', 'Property Details', 'Property Forms', 'Parties & Access', 'Enquiries', 'Buyer Pack', 'Progress Chasing',
]);

const DELEGATION_DETAILS: Record<string, string> = {
  'seller|granted': 'Estate agent added by the seller',
  'seller|revoked': 'Estate agent removed by the seller',
  'buyer|granted': 'Estate agent added by the buyer',
  'buyer|revoked': 'Estate agent removed by the buyer',
};

const BUYERS_RELEASED_PREFIX = 'buyers_released|';

/**
 * The ledger records events as codes and ids, never names (ADR 0019): a
 * delegation as `role|kind` (message_manager delegation_events.mo), everything
 * transaction_manager writes as a code from audit_codes.mo. Say it in words on
 * the audit trail; an older event's sentence is shown as written.
 */
export function describeEventDetails(eventType: string, details: string, metadata?: string | null): string {
  const saleEvent = describeSaleEvent(eventType, metadata) ?? describeSaleAgreed(eventType, details);
  if (saleEvent) return saleEvent;
  if (eventType === 'delegation_granted' || eventType === 'delegation_revoked') {
    return DELEGATION_DETAILS[details] ?? details;
  }
  const sentence = describeAuditCode(details);
  const cleared = details.startsWith(BUYERS_RELEASED_PREFIX) && sentence !== details ? clearedProgressSentence(metadata) : null;
  return cleared ? `${sentence}. ${cleared}` : sentence;
}

export function groupEventsIntoMilestones(events: AuditEvent[]): Milestone[] {
  const grouped = new Map<string, AuditEvent[]>();

  for (const event of events) {
    const milestoneName = MILESTONE_MAP[event.eventType] ?? 'Other';
    const existing = grouped.get(milestoneName) ?? [];
    existing.push(event);
    grouped.set(milestoneName, existing);
  }

  const present = MILESTONE_ORDER.filter(name => grouped.has(name));

  // Derive real status instead of marking everything "completed". The
  // transaction's current position is the furthest-progressed *progress*
  // milestone with events: everything before it is done, that frontier is
  // "active". If a terminal milestone was reached the whole journey is complete.
  // 'Other' is a catch-all for un-mapped/anomaly events — never the frontier.
  const progressMilestones = present.filter(name => !NON_PROGRESS_MILESTONES.has(name));
  const reachedTerminal = progressMilestones.some(name => TERMINAL_MILESTONES.has(name));
  const frontier = reachedTerminal
    ? null
    : progressMilestones[progressMilestones.length - 1] ?? null;

  return present.map(name => ({
    name,
    status: (name === frontier ? 'active' : 'completed') as Milestone['status'],
    // Order events within a milestone chronologically for a coherent timeline.
    events: (grouped.get(name) ?? [])
      .slice()
      .sort((a, b) => a.timestamp - b.timestamp),
  }));
}

// ============================================
// CROSS-REFERENCE LOGIC
// ============================================

const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes

function crossReferencePayments(
  payments: PaymentRecord[],
  events: AuditEvent[]
): CrossReferenceResult[] {
  return payments.map(payment => {
    const matchingEvent = events.find(
      e => e.eventType === 'payment_recorded' && e.transactionId === payment.transactionId
    );

    if (!matchingEvent) {
      return { paymentId: payment.id, matchedOnChain: false, timestampDelta: null };
    }

    const paymentTime = new Date(payment.createdAt).getTime();
    const eventTime = matchingEvent.timestamp / 1_000_000; // nanoseconds to ms
    const delta = Math.abs(paymentTime - eventTime);

    return {
      paymentId: payment.id,
      matchedOnChain: true,
      timestampDelta: delta,
    };
  });
}

function computeIntegrity(
  crossRefs: CrossReferenceResult[],
  canisterAvailability: Record<string, boolean>,
  documents: DocumentAuditEntry[],
  withheldDocuments: DocumentStatusRow[]
): IntegrityVerification {
  const allDocsVerified = [...documents, ...withheldDocuments].every(d => d.verified);

  const hasDiscrepancy = crossRefs.some(cr => !cr.matchedOnChain);
  const hasWarning = crossRefs.some(
    cr => cr.matchedOnChain && cr.timestampDelta !== null && cr.timestampDelta > TIMESTAMP_TOLERANCE_MS
  );
  const anyCanisterDown = Object.values(canisterAvailability).some(v => !v);

  let crossRefStatus: IntegrityVerification['crossReferenceStatus'] = 'all_matched';
  if (hasDiscrepancy) crossRefStatus = 'discrepancies_found';
  else if (hasWarning) crossRefStatus = 'warnings';

  let overallStatus: IntegrityStatus = 'verified';
  if (hasDiscrepancy) overallStatus = 'discrepancy';
  else if (hasWarning || anyCanisterDown) overallStatus = 'warning';

  return {
    overallStatus,
    documentHashesVerified: allDocsVerified,
    crossReferenceStatus: crossRefStatus,
    crossReferences: crossRefs,
    canisterAvailability,
  };
}

// ============================================
// SHA-256 SELF-HASH
// ============================================

async function computeReportHash(report: Omit<AuditReport, 'reportHash'>): Promise<string | null> {
  try {
    const json = JSON.stringify(report);
    const encoder = new TextEncoder();
    const data = encoder.encode(json);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

// ============================================
// SANITIZE TEXT (XSS prevention)
// ============================================

export function sanitizeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// ============================================
// MAIN FETCH FUNCTION
// ============================================

/**
 * The report reads the raw actors, which icpService creates lazily. The
 * document storage actor in particular is only made on demand and is reset
 * on every sign-in, so opening this page straight after login found it null
 * and reported document storage "unavailable" without ever asking it. Create
 * the actors first; if that fails the reads below record the failure.
 */
async function prepareAuditActors(): Promise<void> {
  try {
    if (!icpService.transactionManager || !icpService.ledgerManager) {
      await icpService.ensureActors();
    }
    await icpService.ensureDocumentStorageActor();
  } catch (err) {
    logger.warn('Audit report: could not prepare canister actors', err);
  }
}

export async function fetchAuditReport(transactionId: string): Promise<AuditReport> {
  const startTime = new Date().toISOString();
  const errors: Record<string, string> = {};
  const canisterAvailability: Record<string, boolean> = {};

  logger.info(`Fetching audit report for transaction: ${transactionId}`);

  await prepareAuditActors();

  // `getEventsByTransaction` is not part of the published ledger_manager
  // binding yet — events are written via `logEvent`, but no read-back query
  // has shipped in @propxchain/core-client. Calling a method the actor doesn't
  // expose throws synchronously, and because this call is an *argument* to
  // Promise.allSettled the throw escapes the settle guard and crashes the whole
  // audit page (Retry just reproduces it). Guard it so the report degrades to
  // "event log unavailable" via the existing errors/canisterAvailability path,
  // and starts surfacing real events automatically once the query ships.
  const ledger = icpService.ledgerManager;
  const eventsQuery: Promise<unknown> =
    typeof ledger?.getEventsByTransaction === 'function'
      ? Promise.resolve().then(() => ledger.getEventsByTransaction(transactionId))
      : Promise.reject(new Error('Blockchain event log query is not available'));

  // Same guard pattern for getHmlrFetch — older published bindings may not
  // expose it, and a synchronous throw inside the allSettled argument list
  // would crash the whole page rather than degrade one section.
  const txm = icpService.transactionManager;
  const hmlrQuery: Promise<unknown> =
    typeof txm?.getHmlrFetch === 'function'
      ? Promise.resolve().then(() => txm.getHmlrFetch(transactionId))
      : Promise.reject(new Error('HMLR fetch query is not available'));

  const platformQueries = Promise.allSettled([
    // Named columns, never '*': "Payment" also holds server-only columns that
    // clients cannot read (migration 20260917130000), so '*' would be refused.
    supabase.from('Payment').select('id, amount_pence, currency, status, transaction_id, created_at').eq('transaction_id', transactionId),
    supabase.from('skill_executions').select('*').eq('transaction_id', transactionId),
    supabase.from('consent_requests').select('*').eq('transaction_id', transactionId),
    supabase.from('notification_events').select('*').eq('transaction_id', transactionId),
  ]);
  const delegatesQuery = icpService.getDelegates(transactionId);

  // Phase 1: Parallel canister queries
  const [
    txResult,
    docsResult,
    statusResult,
    eventsResult,
    chainResult,
    efficiencyResult,
    hmlrResult,
  ] = await Promise.allSettled([
    // 1. Transaction record (includes LandRegistryIntegration)
    icpService.transactionManager?.getTransaction(transactionId),
    // 2. Document inventory
    icpService.documentStorageActor?.fetchTransactionDocuments(transactionId),
    // 2b. Every document on the deal, by category: the inventory above is only
    // what this viewer can open, so this is how the report stays complete.
    icpService.documentStorageActor?.fetchTransactionDocumentStatus(transactionId),
    // 3. Audit event timeline (guarded — see eventsQuery above)
    eventsQuery,
    // 4. Chain position
    icpService.transactionManager?.getTransactionChain(transactionId),
    // 5. Efficiency metrics (uses caller principal for account lookup)
    icpService.ledgerManager?.getBlockchainEfficiencyMetrics(''),
    // 6. HMLR register-fetch milestone (guarded — see hmlrQuery above)
    hmlrQuery,
  ]);

  // Extract transaction data
  let transaction: Record<string, unknown> | null = null;
  let landRegistry: Record<string, unknown> | null = null;
  let parties: AuditParty[] = [];
  // An absent actor resolves undefined rather than rejecting: that is a read
  // that never happened, not an available canister.
  canisterAvailability['transaction_manager'] = txResult.status === 'fulfilled' && txResult.value !== undefined;

  // The raw actor returns Candid `opt Transaction` as `[] | [tx]` — unwrap
  // before reading fields, or every field is `undefined` and the page shows
  // "Address not available / Unknown status" for perfectly healthy records.
  const rawTx = txResult.status === 'fulfilled' ? txResult.value : null;
  const unwrappedTx = Array.isArray(rawTx) ? rawTx[0] ?? null : rawTx;

  if (txResult.status === 'fulfilled' && unwrappedTx) {
    const tx = unwrappedTx as unknown as Record<string, unknown>;
    transaction = tx;
    if (tx.landRegistryIntegration) {
      landRegistry = tx.landRegistryIntegration as Record<string, unknown>;
    }
    parties = withDelegates(extractParties(tx), await delegatesQuery);
  } else if (txResult.status === 'rejected') {
    errors['transaction_manager'] = String(txResult.reason);
  } else if (txResult.value === undefined) {
    errors['transaction_manager'] = 'Transaction record was not available';
  }

  // Extract documents
  // Either read missing means the inventory may be short, so the report must
  // say so: an absent actor resolves to undefined rather than rejecting.
  let documents: DocumentAuditEntry[] = [];
  let withheldDocuments: DocumentStatusRow[] = [];
  const docsRead = docsResult.status === 'fulfilled' && docsResult.value !== undefined;
  const statusRead = statusResult.status === 'fulfilled' && statusResult.value !== undefined;
  canisterAvailability['document_storage'] = docsRead && statusRead;

  if (docsResult.status === 'fulfilled' && docsResult.value) {
    const docs = docsResult.value as unknown as Array<Record<string, unknown>>;
    documents = docs.map(doc => ({
      id: Number(doc.id),
      fileName: sanitizeText(String(doc.fileName ?? 'Unknown')),
      docType: sanitizeText(String(doc.docType ?? '')),
      fileHash: String(doc.fileHash ?? ''),
      fileSize: Number(doc.fileSize ?? 0),
      uploadedAt: Number(doc.uploadedAt ?? 0),
      uploadedBy: String(doc.uploadedBy ?? ''),
      verified: Boolean(doc.verified),
      verificationStatus: doc.verified ? 'verified' as const : 'pending' as const,
    }));
    documents = uniqueDocuments(documents);
  }
  if (docsResult.status === 'rejected') {
    errors['document_storage'] = String(docsResult.reason);
  } else if (statusResult.status === 'rejected') {
    errors['document_storage'] = String(statusResult.reason);
  } else if (!docsRead || !statusRead) {
    errors['document_storage'] = 'Document storage was not available';
  }

  if (docsRead && statusResult.status === 'fulfilled' && statusResult.value) {
    const listed = (docsResult.value ?? []) as unknown as Array<Record<string, unknown>>;
    withheldDocuments = hiddenDocumentStatuses(
      toDocumentStatusRows(statusResult.value),
      listed.map(doc => String(doc.uploadedAt)),
    );
  }

  // Extract events
  let blockchainEventLog: AuditEvent[] = [];
  canisterAvailability['ledger_manager'] = eventsResult.status === 'fulfilled';

  if (eventsResult.status === 'fulfilled' && eventsResult.value) {
    const events = eventsResult.value as Array<Record<string, unknown>>;
    blockchainEventLog = events.map(e => ({
      eventId: Number(e.eventId),
      transactionId: String(e.transactionId),
      eventType: String(e.eventType),
      timestamp: Number(e.timestamp),
      caller: String(e.caller),
      details: describeEventDetails(String(e.eventType), sanitizeText(String(e.details)), e.metadata ? String(e.metadata) : null),
      metadata: e.metadata ? sanitizeText(String(e.metadata)) : null,
      note: simulatedLrNote(String(e.eventType), String(e.details)),
    }));
  } else if (eventsResult.status === 'rejected') {
    errors['ledger_manager'] = String(eventsResult.reason);
  }

  // Extract chain position
  let chainPosition: Record<string, unknown>[] | null = null;
  if (chainResult.status === 'fulfilled' && chainResult.value) {
    const result = chainResult.value as { ok?: unknown[]; err?: string };
    if (result.ok) {
      chainPosition = result.ok as Record<string, unknown>[];
    }
  }

  // Extract HMLR register-fetch record. The raw actor returns
  // `Result<?HmlrFetchRecord, Text>`: `{ ok: [] | [record] }` or `{ err }`.
  // Absent/erroring is normal (register not pulled yet) — degrade to null.
  let hmlrFetch: HmlrFetchAudit | null = null;
  if (hmlrResult.status === 'fulfilled' && hmlrResult.value) {
    const result = hmlrResult.value as { ok?: unknown };
    const record = Array.isArray(result.ok) ? result.ok[0] : undefined;
    if (record) {
      const r = record as Record<string, unknown>;
      hmlrFetch = {
        titleNumber: sanitizeText(String(r.titleNumber ?? '')),
        responseHash: String(r.responseHash ?? ''),
        fetchedAt: Number(r.fetchedAt ?? 0),
        fetchedBy: String(r.fetchedBy ?? ''),
      };
    }
  }

  // Extract efficiency metrics
  let efficiencyMetrics: Record<string, unknown> | null = null;
  if (efficiencyResult.status === 'fulfilled' && efficiencyResult.value) {
    efficiencyMetrics = efficiencyResult.value as unknown as Record<string, unknown>;
  }

  // Phase 2: Supabase queries (parallel)
  const [paymentsRes, skillsRes, consentRes, notificationsRes] = await platformQueries;

  const payments: PaymentRecord[] = [];
  if (paymentsRes.status === 'fulfilled' && paymentsRes.value.data) {
    for (const row of paymentsRes.value.data) {
      payments.push({
        id: row.id,
        // The column is amount_pence; `row.amount` never existed, so the audit
        // tab threw on amount.toLocaleString() for any transaction with a payment.
        amount: row.amount_pence / 100,
        currency: row.currency ?? 'GBP',
        status: row.status,
        transactionId: row.transaction_id,
        createdAt: row.created_at,
        source: 'supabase',
      });
    }
  } else if (paymentsRes.status === 'rejected') {
    errors['supabase_payments'] = 'Platform data unavailable';
  }

  const skillExecutions = skillsRes.status === 'fulfilled' && skillsRes.value.data
    ? skillsRes.value.data as Record<string, unknown>[]
    : [];
  if (skillsRes.status === 'rejected') errors['supabase_skills'] = 'Platform data unavailable';

  const consentTrail = consentRes.status === 'fulfilled' && consentRes.value.data
    ? consentRes.value.data as Record<string, unknown>[]
    : [];
  if (consentRes.status === 'rejected') errors['supabase_consent'] = 'Platform data unavailable';

  const notifications = notificationsRes.status === 'fulfilled' && notificationsRes.value.data
    ? notificationsRes.value.data as Record<string, unknown>[]
    : [];
  if (notificationsRes.status === 'rejected') errors['supabase_notifications'] = 'Platform data unavailable';

  // Phase 3: Cross-reference and integrity
  const crossRefs = crossReferencePayments(payments, blockchainEventLog);
  const integrity = computeIntegrity(crossRefs, canisterAvailability, documents, withheldDocuments);

  // Assemble report (without hash)
  const reportWithoutHash: Omit<AuditReport, 'reportHash'> = {
    reportGeneratedAt: startTime,
    transactionId,
    dataSources: {
      blockchain: {
        network: 'ic',
        canistersQueried: [
          'transaction_manager', 'document_storage', 'ledger_manager',
          'document_verification', 'user_management',
        ],
        queryTimestamp: startTime,
      },
      supabase: {
        project: 'bhacvhrbdmlkawpkhklq',
        tablesQueried: ['Payment', 'skill_executions', 'consent_requests', 'notification_events'],
      },
    },
    transaction,
    property: null,
    parties,
    documents,
    withheldDocuments,
    verifications: [],
    blockchainEventLog,
    landRegistry,
    hmlrFetch,
    efficiencyMetrics,
    chainPosition,
    payments,
    skillExecutions: skillExecutions,
    consentTrail,
    notifications,
    integrityVerification: integrity,
    errors,
  };

  // Phase 4: SHA-256 self-hash
  const reportHash = await computeReportHash(reportWithoutHash);

  return { ...reportWithoutHash, reportHash };
}
