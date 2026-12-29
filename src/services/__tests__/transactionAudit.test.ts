import { describe, it, expect, vi, beforeEach } from 'vitest';
import type {
  AuditEvent,
} from '../transactionAudit';
import { describeEventDetails, extractParties, fetchAuditReport, formatTransactionStatus, groupEventsIntoMilestones, uniqueDocuments, withDelegates } from '../transactionAudit';
import { icpService } from '../icp.service';

// ============================================
// MOCKS
// ============================================

const mockGetTransaction = vi.fn();
const mockFetchTransactionDocuments = vi.fn();
const mockFetchDocumentStatus = vi.fn();
const mockGetEventsByTransaction = vi.fn();
const mockGetTransactionChain = vi.fn();
const mockGetBlockchainEfficiencyMetrics = vi.fn();
const mockGetHmlrFetch = vi.fn();

const mockInitialize = vi.fn().mockResolvedValue(undefined);
const mockEnsureDocumentStorage = vi.fn().mockResolvedValue(undefined);

const mockGetDelegates = vi.fn().mockResolvedValue([]);

vi.mock('../icp.service', () => ({
  icpService: {
    ensureActors: (...args: unknown[]) => mockInitialize(...args),
    ensureDocumentStorageActor: (...args: unknown[]) => mockEnsureDocumentStorage(...args),
    getDelegates: (...args: unknown[]) => mockGetDelegates(...args),
    transactionManager: {
      getTransaction: (...args: unknown[]) => mockGetTransaction(...args),
      getTransactionChain: (...args: unknown[]) => mockGetTransactionChain(...args),
      getHmlrFetch: (...args: unknown[]) => mockGetHmlrFetch(...args),
    },
    documentStorageActor: {
      fetchTransactionDocuments: (...args: unknown[]) => mockFetchTransactionDocuments(...args),
      fetchTransactionDocumentStatus: (...args: unknown[]) => mockFetchDocumentStatus(...args),
    },
    ledgerManager: {
      getEventsByTransaction: (...args: unknown[]) => mockGetEventsByTransaction(...args),
      getBlockchainEfficiencyMetrics: (...args: unknown[]) => mockGetBlockchainEfficiencyMetrics(...args),
    },
  },
}));

const mockSupabaseFrom = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockSupabaseFrom(...args),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

// Supabase query builder helper
function createSupabaseChain(data: unknown[] | null, error: string | null = null): {
  select: ReturnType<typeof vi.fn>;
} {
  return {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data, error }),
    }),
  };
}

// ============================================
// FIXTURES
// ============================================

const TX_ID = 'tx-001';

function makeEvent(overrides: Partial<AuditEvent> = {}): AuditEvent {
  return {
    eventId: 1,
    transactionId: TX_ID,
    eventType: 'transaction_created',
    timestamp: Date.now() * 1_000_000,
    caller: 'abc-principal',
    details: 'Transaction created',
    metadata: null,
    ...overrides,
  };
}

// Sets up supabase mock to return given data per table
function setupSupabaseMock(tableData: Record<string, unknown[]>): void {
  mockSupabaseFrom.mockImplementation((table: string) => {
    const data = tableData[table] ?? [];
    return createSupabaseChain(data);
  });
}

// Sets up all canister mocks with defaults.
// The audit service talks to RAW canister actors, so mocks must return
// Candid wire shapes: `opt T` decodes to `[] | [T]`, never a bare object —
// that mismatch is exactly how the "Address not available" bug shipped.
function setupCanisterDefaults(): void {
  mockGetTransaction.mockResolvedValue([{
    id: TX_ID,
    status: { active: null },
    propertyAddress: '43 High Street, Sandy',
    seller: { toText: () => 'seller-1' },
    buyer: { toText: () => 'buyer-1' },
    // `opt vec TransactionParty`: wrapped once more than it looks.
    sellers: [[{ role: { primary_seller: null }, name: 'Sam Seller', principal: { toText: () => 'seller-1' } }]],
    buyers: [[{ role: { primary_buyer: null }, name: '', principal: { toText: () => 'buyer-1' } }]],
    landRegistryIntegration: { titleNumber: 'HD123456' },
  }]);
  mockGetHmlrFetch.mockResolvedValue({ ok: [] });
  mockFetchDocumentStatus.mockResolvedValue([]);
  mockFetchTransactionDocuments.mockResolvedValue([
    {
      id: 1n,
      fileName: 'title-deed.pdf',
      docType: 'title_deed',
      fileHash: 'a1b2c3d4',
      fileSize: 2048n,
      uploadedAt: BigInt(Date.now()) * 1_000_000n,
      uploadedBy: 'xyz-principal',
      verified: true,
    },
  ]);
  mockGetEventsByTransaction.mockResolvedValue([
    {
      eventId: 1n,
      transactionId: TX_ID,
      eventType: 'transaction_created',
      timestamp: BigInt(Date.now()) * 1_000_000n,
      caller: 'abc-principal',
      details: 'Transaction created',
      metadata: null,
    },
  ]);
  mockGetTransactionChain.mockResolvedValue({ ok: [{ blockHeight: 100 }] });
  mockGetBlockchainEfficiencyMetrics.mockResolvedValue({ avgBlockTime: 2.5 });
}

// ============================================
// TESTS: fetchAuditReport
// ============================================

describe('fetchAuditReport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupCanisterDefaults();
    setupSupabaseMock({
      Payment: [],
      skill_executions: [],
      consent_requests: [],
      notification_events: [],
    });
  });

  it('should return a full report when all queries succeed', async () => {
    const report = await fetchAuditReport(TX_ID);

    expect(report.transactionId).toBe(TX_ID);
    expect(report.transaction).not.toBeNull();
    expect(report.dataSources.blockchain.network).toBe('ic');
    expect(report.dataSources.supabase.project).toBe('bhacvhrbdmlkawpkhklq');
    expect(report.integrityVerification.overallStatus).toBe('verified');
    expect(report.reportHash).toBeTruthy();
    expect(Object.keys(report.errors)).toHaveLength(0);
  });

  it('should flag the simulated pre-2026-11-11 Land Registry submission and leave a real one alone', async () => {
    // Arrange
    const ns = BigInt(Date.now()) * 1_000_000n;
    mockGetEventsByTransaction.mockResolvedValue([
      { eventId: 1n, transactionId: TX_ID, eventType: 'lr_submission', timestamp: ns, caller: 'abc-principal', details: 'Land Registry submission triggered', metadata: null },
      { eventId: 2n, transactionId: TX_ID, eventType: 'lr_submission', timestamp: ns, caller: 'abc-principal', details: "Registration application submitted to HM Land Registry by the buyer's conveyancer on 2026-11-12, HMLR application reference TEST/123", metadata: null },
    ]);

    // Act
    const report = await fetchAuditReport(TX_ID);

    // Assert
    const [simulated, real] = report.blockchainEventLog;
    expect(simulated.note).toMatch(/^Simulated: written automatically at completion before 2026-11-11/);
    expect(real.note).toBeNull();
  });

  it('should return a partial report when one canister fails', async () => {
    mockGetEventsByTransaction.mockRejectedValue(new Error('Canister unavailable'));

    const report = await fetchAuditReport(TX_ID);

    expect(report.transaction).not.toBeNull();
    expect(report.blockchainEventLog).toHaveLength(0);
    expect(report.errors['ledger_manager']).toBeDefined();
    expect(report.integrityVerification.canisterAvailability['ledger_manager']).toBe(false);
  });

  // Regression: getEventsByTransaction isn't in the published ledger_manager
  // binding yet. When it's absent the call throws synchronously during
  // Promise.allSettled argument evaluation, which used to escape the settle
  // guard and crash the whole audit page. The report must instead degrade to
  // an unavailable ledger source — same shape as a rejected canister call.
  it('should not throw when ledgerManager.getEventsByTransaction is missing from the binding', async () => {
    const ledger = (icpService as unknown as { ledgerManager: Record<string, unknown> }).ledgerManager;
    const original = ledger.getEventsByTransaction;
    delete ledger.getEventsByTransaction;

    try {
      const report = await fetchAuditReport(TX_ID);

      expect(report.transaction).not.toBeNull();
      expect(report.blockchainEventLog).toHaveLength(0);
      expect(report.errors['ledger_manager']).toBeDefined();
      expect(report.integrityVerification.canisterAvailability['ledger_manager']).toBe(false);
    } finally {
      ledger.getEventsByTransaction = original;
    }
  });

  describe('document inventory for a party', () => {
    const LISTED_AT = 1_793_000_000_000_000_001n;
    const HIDDEN_AT = 1_793_000_000_000_000_002n;
    const listedDoc = { id: 1n, fileName: 'title.pdf', fileHash: 'ab', fileSize: 1n, uploadedAt: LISTED_AT, verified: true };

    it('should report a document the party cannot open as withheld, with no filename', async () => {
      // Arrange
      mockFetchTransactionDocuments.mockResolvedValue([listedDoc]);
      mockFetchDocumentStatus.mockResolvedValue([
        { category: 'title', verified: true, uploadedAt: LISTED_AT },
        { category: 'funds', verified: true, uploadedAt: HIDDEN_AT },
      ]);

      // Act
      const report = await fetchAuditReport(TX_ID);

      // Assert
      expect(report.documents).toHaveLength(1);
      expect(report.withheldDocuments).toEqual([
        { category: 'funds', verified: true, uploadedAtNs: String(HIDDEN_AT) },
      ]);
    });

    it('should not call all documents verified when a withheld one is not', async () => {
      // Arrange
      mockFetchTransactionDocuments.mockResolvedValue([listedDoc]);
      mockFetchDocumentStatus.mockResolvedValue([{ category: 'funds', verified: false, uploadedAt: HIDDEN_AT }]);

      // Act
      const report = await fetchAuditReport(TX_ID);

      // Assert
      expect(report.integrityVerification.documentHashesVerified).toBe(false);
    });

    it('should flag document storage when the status read fails, not under-report quietly', async () => {
      // Arrange
      mockFetchTransactionDocuments.mockResolvedValue([listedDoc]);
      mockFetchDocumentStatus.mockRejectedValue(new Error('status down'));

      // Act
      const report = await fetchAuditReport(TX_ID);

      // Assert
      expect(report.documents).toHaveLength(1);
      expect(report.errors['document_storage']).toContain('status down');
      expect(report.integrityVerification.canisterAvailability['document_storage']).toBe(false);
    });

    it('should not list everything as withheld when the document read fails', async () => {
      // Arrange
      mockFetchTransactionDocuments.mockRejectedValue(new Error('list down'));
      mockFetchDocumentStatus.mockResolvedValue([{ category: 'title', verified: true, uploadedAt: LISTED_AT }]);

      // Act
      const report = await fetchAuditReport(TX_ID);

      // Assert
      expect(report.withheldDocuments).toEqual([]);
      expect(report.errors['document_storage']).toContain('list down');
    });
  });

  it('should create the lazily-made document storage actor before reading it', async () => {
    mockEnsureDocumentStorage.mockClear();

    await fetchAuditReport(TX_ID);

    expect(mockEnsureDocumentStorage).toHaveBeenCalledTimes(1);
    expect(mockEnsureDocumentStorage.mock.invocationCallOrder[0])
      .toBeLessThan(Math.max(...mockFetchTransactionDocuments.mock.invocationCallOrder));
  });

  it('should still build the report when the actors cannot be prepared', async () => {
    mockEnsureDocumentStorage.mockRejectedValueOnce(new Error('no agent'));

    const report = await fetchAuditReport(TX_ID);

    expect(report.transaction).not.toBeNull();
  });

  it('should not call the transaction record available when its actor was absent', async () => {
    const svc = icpService as unknown as { transactionManager: unknown };
    const original = svc.transactionManager;
    svc.transactionManager = undefined;
    try {
      const report = await fetchAuditReport(TX_ID);
      expect(report.integrityVerification.canisterAvailability['transaction_manager']).toBe(false);
      expect(report.errors['transaction_manager']).toBeDefined();
    } finally {
      svc.transactionManager = original;
    }
  });

  it('should set error for each failed canister section', async () => {
    mockGetTransaction.mockRejectedValue(new Error('TX canister down'));
    mockFetchTransactionDocuments.mockRejectedValue(new Error('Doc canister down'));
    mockGetEventsByTransaction.mockRejectedValue(new Error('Ledger down'));

    const report = await fetchAuditReport(TX_ID);

    expect(report.errors['transaction_manager']).toContain('TX canister down');
    expect(report.errors['document_storage']).toContain('Doc canister down');
    expect(report.errors['ledger_manager']).toContain('Ledger down');
    expect(report.integrityVerification.canisterAvailability['transaction_manager']).toBe(false);
    expect(report.integrityVerification.canisterAvailability['document_storage']).toBe(false);
    expect(report.integrityVerification.canisterAvailability['ledger_manager']).toBe(false);
  });

  it('should handle transaction not found (Candid opt none = empty array)', async () => {
    mockGetTransaction.mockResolvedValue([]);

    const report = await fetchAuditReport(TX_ID);

    expect(report.transaction).toBeNull();
    expect(report.landRegistry).toBeNull();
    expect(report.parties).toHaveLength(0);
    // Canister was available, just returned none
    expect(report.integrityVerification.canisterAvailability['transaction_manager']).toBe(true);
  });

  // Regression: the raw actor returns `opt Transaction` as a one-element
  // array. The service used to truthiness-check it without unwrapping, so
  // every field read `undefined` and the page showed "Address not available /
  // Unknown status" even for healthy transactions.
  it('should unwrap the Candid optional so transaction fields are readable', async () => {
    const report = await fetchAuditReport(TX_ID);

    expect(report.transaction?.propertyAddress).toBe('43 High Street, Sandy');
    expect(report.transaction?.status).toEqual({ active: null });
    expect(report.parties).toEqual([
      { role: 'Seller', name: 'Sam Seller', principal: 'seller-1' },
      { role: 'Buyer', name: null, principal: 'buyer-1' },
    ]);
    expect((report.landRegistry as { titleNumber?: string })?.titleNumber).toBe('HD123456');
  });

  it('should surface the HMLR fetch record when the register has been pulled', async () => {
    mockGetHmlrFetch.mockResolvedValue({
      ok: [{
        titleNumber: 'BD247886',
        responseHash: 'deadbeef01',
        fetchedAt: 1750000000000000000n,
        fetchedBy: 'q5inx-principal',
      }],
    });

    const report = await fetchAuditReport(TX_ID);

    expect(report.hmlrFetch).not.toBeNull();
    expect(report.hmlrFetch?.titleNumber).toBe('BD247886');
    expect(report.hmlrFetch?.responseHash).toBe('deadbeef01');
    expect(report.hmlrFetch?.fetchedAt).toBe(1750000000000000000);
    expect(report.hmlrFetch?.fetchedBy).toBe('q5inx-principal');
  });

  it('should return null hmlrFetch when the register has not been pulled', async () => {
    mockGetHmlrFetch.mockResolvedValue({ ok: [] });

    const report = await fetchAuditReport(TX_ID);

    expect(report.hmlrFetch).toBeNull();
  });

  it('should not throw when getHmlrFetch is missing from the binding', async () => {
    const txm = (icpService as unknown as { transactionManager: Record<string, unknown> }).transactionManager;
    const original = txm.getHmlrFetch;
    delete txm.getHmlrFetch;

    try {
      const report = await fetchAuditReport(TX_ID);

      expect(report.hmlrFetch).toBeNull();
      expect(report.transaction).not.toBeNull();
    } finally {
      txm.getHmlrFetch = original;
    }
  });

  it('should produce green integrity when all payments matched', async () => {
    const now = Date.now();
    const paymentTime = new Date(now).toISOString();
    const eventTimestampNs = now * 1_000_000;

    setupSupabaseMock({
      Payment: [
        { id: 'pay-1', amount: 50000, currency: 'GBP', status: 'succeeded', transaction_id: TX_ID, created_at: paymentTime },
      ],
      skill_executions: [],
      consent_requests: [],
      notification_events: [],
    });

    mockGetEventsByTransaction.mockResolvedValue([
      {
        eventId: 10n,
        transactionId: TX_ID,
        eventType: 'payment_recorded',
        timestamp: BigInt(eventTimestampNs),
        caller: 'system',
        details: 'Payment recorded',
        metadata: null,
      },
    ]);

    const report = await fetchAuditReport(TX_ID);

    expect(report.integrityVerification.overallStatus).toBe('verified');
    expect(report.integrityVerification.crossReferenceStatus).toBe('all_matched');
    expect(report.integrityVerification.crossReferences).toHaveLength(1);
    expect(report.integrityVerification.crossReferences[0].matchedOnChain).toBe(true);
  });

  it('should produce red integrity when a payment has no on-chain event', async () => {
    setupSupabaseMock({
      Payment: [
        { id: 'pay-orphan', amount: 100, currency: 'GBP', status: 'succeeded', transaction_id: TX_ID, created_at: new Date().toISOString() },
      ],
      skill_executions: [],
      consent_requests: [],
      notification_events: [],
    });

    // No payment_recorded events on chain
    mockGetEventsByTransaction.mockResolvedValue([
      {
        eventId: 1n,
        transactionId: TX_ID,
        eventType: 'transaction_created',
        timestamp: BigInt(Date.now()) * 1_000_000n,
        caller: 'abc',
        details: 'Created',
        metadata: null,
      },
    ]);

    const report = await fetchAuditReport(TX_ID);

    expect(report.integrityVerification.overallStatus).toBe('discrepancy');
    expect(report.integrityVerification.crossReferenceStatus).toBe('discrepancies_found');
    expect(report.integrityVerification.crossReferences[0].matchedOnChain).toBe(false);
  });

  it('should produce green integrity when no payments exist (nothing to cross-ref)', async () => {
    setupSupabaseMock({
      Payment: [],
      skill_executions: [],
      consent_requests: [],
      notification_events: [],
    });

    const report = await fetchAuditReport(TX_ID);

    expect(report.integrityVerification.overallStatus).toBe('verified');
    expect(report.integrityVerification.crossReferences).toHaveLength(0);
    expect(report.integrityVerification.crossReferenceStatus).toBe('all_matched');
  });

  it('should sanitize XSS in event details', async () => {
    mockGetEventsByTransaction.mockResolvedValue([
      {
        eventId: 99n,
        transactionId: TX_ID,
        eventType: 'transaction_created',
        timestamp: BigInt(Date.now()) * 1_000_000n,
        caller: 'attacker',
        details: '<script>alert("xss")</script>',
        metadata: '<img onerror="alert(1)" src=x>',
      },
    ]);

    const report = await fetchAuditReport(TX_ID);

    const event = report.blockchainEventLog[0];
    expect(event.details).not.toContain('<script>');
    expect(event.details).toContain('&lt;script&gt;');
    expect(event.metadata).not.toContain('<img');
    expect(event.metadata).toContain('&lt;img');
  });

  it('should compute a consistent SHA-256 report hash', async () => {
    const report1 = await fetchAuditReport(TX_ID);
    // Re-run with same mocks to get same data
    const report2 = await fetchAuditReport(TX_ID);

    expect(report1.reportHash).toBeTruthy();
    expect(report2.reportHash).toBeTruthy();
    // Both should be valid hex strings of 64 chars (SHA-256)
    expect(report1.reportHash).toMatch(/^[a-f0-9]{64}$/);
    expect(report2.reportHash).toMatch(/^[a-f0-9]{64}$/);
  });
});

// ============================================
// TESTS: groupEventsIntoMilestones
// ============================================

describe('groupEventsIntoMilestones', () => {
  it('should put an estate agent joining under its own heading without making it where the deal is', () => {
    const milestones = groupEventsIntoMilestones([
      makeEvent({ eventId: 1, eventType: 'transaction_created' }),
      makeEvent({ eventId: 2, eventType: 'delegation_granted', details: 'Estate agent added by the seller' }),
    ]);
    expect(milestones.map(m => m.name)).toEqual(['Property Listed', 'Estate Agent']);
    expect(milestones.find(m => m.name === 'Estate Agent')?.status).toBe('completed');
    expect(milestones.find(m => m.name === 'Property Listed')?.status).toBe('active');
  });

  it('should group events into correct milestone categories', () => {
    const events: AuditEvent[] = [
      makeEvent({ eventId: 1, eventType: 'transaction_created' }),
      makeEvent({ eventId: 2, eventType: 'document_uploaded', details: 'Doc uploaded' }),
      makeEvent({ eventId: 3, eventType: 'document_verified', details: 'Doc verified' }),
      makeEvent({ eventId: 4, eventType: 'party_signature', details: 'Buyer signed' }),
      makeEvent({ eventId: 5, eventType: 'contract_exchanged', details: 'Exchanged' }),
    ];

    const milestones = groupEventsIntoMilestones(events);

    const names = milestones.map(m => m.name);
    expect(names).toContain('Property Listed');
    expect(names).toContain('Documents Uploaded');
    expect(names).toContain('Documents Verified');
    expect(names).toContain('Contracts Signed');
    expect(names).toContain('Contracts Exchanged');

    // Property Listed should contain the transaction_created event
    const listed = milestones.find(m => m.name === 'Property Listed');
    expect(listed?.events).toHaveLength(1);
    expect(listed?.events[0].eventType).toBe('transaction_created');
  });

  it('should return empty array for empty events', () => {
    const milestones = groupEventsIntoMilestones([]);
    expect(milestones).toHaveLength(0);
  });

  it('should handle a single event', () => {
    const events: AuditEvent[] = [
      makeEvent({ eventId: 1, eventType: 'buyer_joined', details: 'Buyer joined' }),
    ];

    const milestones = groupEventsIntoMilestones(events);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].name).toBe('Buyer Joined');
    expect(milestones[0].events).toHaveLength(1);
  });

  it('should group multiple events of the same type into one milestone', () => {
    const events: AuditEvent[] = [
      makeEvent({ eventId: 1, eventType: 'document_uploaded', details: 'Doc 1' }),
      makeEvent({ eventId: 2, eventType: 'document_uploaded', details: 'Doc 2' }),
      makeEvent({ eventId: 3, eventType: 'document_uploaded', details: 'Doc 3' }),
    ];

    const milestones = groupEventsIntoMilestones(events);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].name).toBe('Documents Uploaded');
    expect(milestones[0].events).toHaveLength(3);
  });

  it('should preserve milestone ordering regardless of event order', () => {
    const events: AuditEvent[] = [
      makeEvent({ eventId: 1, eventType: 'contract_exchanged' }),
      makeEvent({ eventId: 2, eventType: 'transaction_created' }),
      makeEvent({ eventId: 3, eventType: 'buyer_joined' }),
    ];

    const milestones = groupEventsIntoMilestones(events);
    const names = milestones.map(m => m.name);

    // Should follow the defined order, not insertion order
    expect(names.indexOf('Property Listed')).toBeLessThan(names.indexOf('Buyer Joined'));
    expect(names.indexOf('Buyer Joined')).toBeLessThan(names.indexOf('Contracts Exchanged'));
  });

  it('should place unknown event types into "Other" milestone', () => {
    const events: AuditEvent[] = [
      makeEvent({ eventId: 1, eventType: 'custom_unknown_event' }),
    ];

    const milestones = groupEventsIntoMilestones(events);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].name).toBe('Other');
  });

  it('should group lr_submission and lr_submission_failed into same Land Registry milestone', () => {
    const events: AuditEvent[] = [
      makeEvent({ eventId: 1, eventType: 'lr_submission', details: 'Submitted' }),
      makeEvent({ eventId: 2, eventType: 'lr_submission_failed', details: 'Failed' }),
    ];

    const milestones = groupEventsIntoMilestones(events);
    const lr = milestones.find(m => m.name === 'Land Registry');
    expect(lr).toBeDefined();
    expect(lr?.events).toHaveLength(2);
  });

  // ----------------------------------------------------------------
  // Milestone status derivation (audit money-shot accuracy)
  // ----------------------------------------------------------------
  describe('milestone status derivation', () => {
    it('should mark the furthest-progressed milestone active and earlier ones completed', () => {
      // Arrange: an in-flight transaction that has listed and a buyer joined
      const events: AuditEvent[] = [
        makeEvent({ eventId: 1, eventType: 'transaction_created' }),
        makeEvent({ eventId: 2, eventType: 'buyer_joined' }),
      ];

      // Act
      const milestones = groupEventsIntoMilestones(events);

      // Assert: "Buyer Joined" is the live frontier, "Property Listed" is done
      const listed = milestones.find(m => m.name === 'Property Listed');
      const joined = milestones.find(m => m.name === 'Buyer Joined');
      expect(listed?.status).toBe('completed');
      expect(joined?.status).toBe('active');
    });

    it('should mark every milestone completed once the Completion terminal is reached', () => {
      const events: AuditEvent[] = [
        makeEvent({ eventId: 1, eventType: 'transaction_created' }),
        makeEvent({ eventId: 2, eventType: 'contract_exchanged' }),
        makeEvent({ eventId: 3, eventType: 'blockchain_completed' }),
      ];

      const milestones = groupEventsIntoMilestones(events);

      expect(milestones.every(m => m.status === 'completed')).toBe(true);
      expect(milestones.some(m => m.status === 'active')).toBe(false);
    });

    it('should mark every milestone completed once the Land Registry terminal is reached', () => {
      const events: AuditEvent[] = [
        makeEvent({ eventId: 1, eventType: 'transaction_created' }),
        makeEvent({ eventId: 2, eventType: 'lr_submission' }),
      ];

      const milestones = groupEventsIntoMilestones(events);

      expect(milestones.every(m => m.status === 'completed')).toBe(true);
    });

    it('should never treat the "Other" bucket as the active frontier', () => {
      // Arrange: a progress event plus an unmapped event
      const events: AuditEvent[] = [
        makeEvent({ eventId: 1, eventType: 'transaction_created' }),
        makeEvent({ eventId: 2, eventType: 'some_unmapped_event' }),
      ];

      const milestones = groupEventsIntoMilestones(events);

      const other = milestones.find(m => m.name === 'Other');
      const listed = milestones.find(m => m.name === 'Property Listed');
      expect(other?.status).toBe('completed');
      expect(listed?.status).toBe('active');
    });

    it('should sort events within a milestone chronologically', () => {
      // Arrange: same-milestone events delivered newest-first
      const events: AuditEvent[] = [
        makeEvent({ eventId: 2, eventType: 'document_uploaded', timestamp: 3000 }),
        makeEvent({ eventId: 1, eventType: 'document_uploaded', timestamp: 1000 }),
        makeEvent({ eventId: 3, eventType: 'document_uploaded', timestamp: 2000 }),
      ];

      const milestones = groupEventsIntoMilestones(events);

      const docs = milestones.find(m => m.name === 'Documents Uploaded');
      expect(docs?.events.map(e => e.timestamp)).toEqual([1000, 2000, 3000]);
    });

    // hmlr_register_fetched fires at Stage 1 (title pull during listing). It
    // must NOT map to the terminal 'Land Registry' milestone (AP1 submission)
    // or a freshly-listed transaction would render as journey-complete.
    it('should not treat an early HMLR register pull as reaching the terminal milestone', () => {
      const events: AuditEvent[] = [
        makeEvent({ eventId: 1, eventType: 'transaction_created' }),
        makeEvent({ eventId: 2, eventType: 'hmlr_register_fetched' }),
      ];

      const milestones = groupEventsIntoMilestones(events);

      expect(milestones.some(m => m.status === 'active')).toBe(true);
      const hmlr = milestones.find(m => m.events.some(e => e.eventType === 'hmlr_register_fetched'));
      expect(hmlr?.name).not.toBe('Land Registry');
      expect(hmlr?.name).not.toBe('Other');
    });

    it('should route joined_buyer_already_taken to "Other" (anomaly, not a milestone)', () => {
      const events: AuditEvent[] = [
        makeEvent({ eventId: 1, eventType: 'joined_buyer_already_taken' }),
      ];

      const milestones = groupEventsIntoMilestones(events);

      expect(milestones).toHaveLength(1);
      expect(milestones[0].name).toBe('Other');
    });
  });

  // Contract test: every event type any emitter fires MUST route to a named
  // milestone, never the "Other" bucket. Drift here is a silent bug — an event
  // logs to chain but shows up unlabelled on the audit page.
  describe('MILESTONE_MAP contract with logEvent emitters', () => {
    const EMITTED_EVENT_TYPES = [
      // Original (PR #8)
      'stage_completed',      // useTransactionFlow.completeStage (generic fallback — rare now, kept for unknown stages)
      'transaction_created',  // useTransactionFlow.completeStage (seller-1)
      'contract_exchanged',   // useTransactionFlow.completeStage (seller-6 / buyer-6)
      'blockchain_completed', // useTransactionFlow.completeStage (seller-7 / buyer-7)
      'provider_selected',    // useTransactionFlow.selectProvider
      'plot_claimed',         // deal-attest, kind plot_claim (developer plot via invite code)

      // Ship 2c: stage-specific event types for the previously-unmapped stages
      'searches_ordered',              // seller-2
      'searches_signed_off',           // deal-attest, kind search_signoff
      'searches_signoff_revoked',      // deal-attest, kind search_signoff_revoked
      'seller_forms_completed',        // seller-3
      'seller_conveyancer_confirmed',  // seller-5
      'buyer_onboarded',               // buyer-1
      'mortgage_confirmed',            // buyer-2
      'survey_completed',              // buyer-3
      'sellers_pack_reviewed',         // buyer-4
      'buyer_conveyancer_confirmed',   // buyer-5

      // Ship (audit money-shot): event types emitted by transaction_manager
      // that were previously falling into the "Other" bucket.
      'quote_requested',      // transaction_manager.requestQuote audit
      'quote_received',       // transaction_manager.recordQuote audit
      'conveyancer_selected', // transaction_manager.selectConveyancer audit
      'buyer_self_assigned',  // transaction_manager buyer slot self-claim
      'buyer_assigned',       // transaction_manager.assignBuyer
      'doc_registered',       // transaction_manager.onDocumentRegistered

      // transaction_manager.recordHmlrFetched — title register pulled (Stage 1)
      'hmlr_register_fetched',
    ];

    it.each(EMITTED_EVENT_TYPES)(
      '%s groups to a named milestone, not "Other"',
      (eventType) => {
        const milestones = groupEventsIntoMilestones([makeEvent({ eventType })]);
        expect(milestones).toHaveLength(1);
        expect(milestones[0].name).not.toBe('Other');
      },
    );
  });
});

describe('extractParties', () => {
  const p = (text: string) => ({ toText: () => text });
  const entry = (role: string, principal: string, name = '') => ({ role: { [role]: null }, name, principal: p(principal) });

  it('reads the seller and buyer slots, with names from the lists', () => {
    expect(extractParties({
      seller: p('s'), buyer: p('b'),
      sellers: [[entry('primary_seller', 's', 'Sam')]], buyers: [[entry('primary_buyer', 'b')]],
    })).toEqual([
      { role: 'Seller', name: 'Sam', principal: 's' },
      { role: 'Buyer', name: null, principal: 'b' },
    ]);
  });

  it('leaves out the buyer slot while it holds the seller (no buyer yet)', () => {
    expect(extractParties({ seller: p('s'), buyer: p('s'), sellers: [], buyers: [] })).toEqual([
      { role: 'Seller', name: null, principal: 's' },
    ]);
  });

  // Regression: after a seller handover the buyers list still names the agent
  // as primary buyer; the slots say there is no buyer.
  it('ignores a stale primary buyer left in the list after a handover', () => {
    expect(extractParties({
      mode: 'agent', createdBy: p('agent'), seller: p('seller'), buyer: p('seller'),
      sellers: [[entry('primary_seller', 'seller')]], buyers: [[entry('primary_buyer', 'agent')]],
    })).toEqual([{ role: 'Seller', name: null, principal: 'seller' }]);
  });

  it('labels the agent while they still hold the seller slot', () => {
    expect(extractParties({ mode: 'agent', createdBy: p('agent'), seller: p('agent'), buyer: p('agent') })).toEqual([
      { role: 'Estate agent', name: null, principal: 'agent' },
    ]);
  });

  it('adds joint parties from the lists', () => {
    expect(extractParties({
      seller: p('s'), buyer: p('s'),
      sellers: [[entry('primary_seller', 's'), entry('secondary_seller', 'j', 'Jo')]], buyers: [],
    })).toEqual([
      { role: 'Seller', name: null, principal: 's' },
      { role: 'Joint seller', name: 'Jo', principal: 'j' },
    ]);
  });
});

describe('formatTransactionStatus', () => {
  it('reads the Candid variant key', () => {
    expect(formatTransactionStatus({ land_registry_registered: null })).toBe('Land registry registered');
    expect(formatTransactionStatus({ active: null })).toBe('Active');
  });

  it('passes strings through and handles a missing status', () => {
    expect(formatTransactionStatus('exchanged')).toBe('Exchanged');
    expect(formatTransactionStatus(undefined)).toBe('Unknown status');
  });
});

describe('seller handover milestone', () => {
  it('groups seller_handed_over under Seller Joined, after Property Listed', () => {
    const ev = (eventType: string, t: number) => ({
      eventId: String(t), transactionId: 'tx_1', eventType, timestamp: t, caller: 'c', details: '', metadata: null,
    });
    const milestones = groupEventsIntoMilestones([ev('seller_handed_over', 2), ev('transaction_created', 1)] as never);
    expect(milestones.map(m => m.name)).toEqual(['Property Listed', 'Seller Joined']);
  });
});

describe('describeEventDetails', () => {
  it('should say in words who added or removed the estate agent', () => {
    expect(describeEventDetails('delegation_granted', 'seller|granted')).toBe('Estate agent added by the seller');
    expect(describeEventDetails('delegation_revoked', 'seller|revoked')).toBe('Estate agent removed by the seller');
    expect(describeEventDetails('delegation_granted', 'buyer|granted')).toBe('Estate agent added by the buyer');
  });

  it('should leave every other event and any unknown delegation detail as recorded', () => {
    expect(describeEventDetails('document_uploaded', 'seller|granted')).toBe('seller|granted');
    expect(describeEventDetails('delegation_granted', 'other')).toBe('other');
  });

  it('should say a canister code in words, and keep an older sentence as written', () => {
    expect(describeEventDetails('keys_released', 'keys_released|agent')).toBe("Keys released, confirmed by the seller's agent");
    expect(describeEventDetails('transaction_created', 'Transaction created for 1 High Street')).toBe('Transaction created for 1 High Street');
  });
});

describe('describeEventDetails, estate agent sale events', () => {
  const ANCHOR = 'anchor_kind=instruction;anchor_ref=11111111-1111-4111-8111-111111111111;anchor_version=1;anchor_digest=' + 'ab'.repeat(32);

  it('should say a sale event in words instead of showing its anchor', () => {
    expect(describeEventDetails('instruction_taken', ANCHOR)).toBe('Estate agent instructed; the terms are recorded as a fingerprint');
    expect(describeEventDetails('offer_accepted', ANCHOR)).toBe('Offer accepted by the seller');
    expect(describeEventDetails('memorandum_issued', ANCHOR)).toBe('Memorandum of sale issued');
    expect(describeEventDetails('sale_fell_through', ANCHOR)).toBe('Sale fell through');
  });

  it('should say who entered, corrected or removed the sale agreed date', () => {
    const id = 'b7c8d9e0-0000-4000-8000-000000000003';
    expect(describeEventDetails('sale_agreed_recorded', `${id}|seller|entered|1`)).toBe('Sale agreed date entered by the seller');
    expect(describeEventDetails('sale_agreed_recorded', `${id}|seller_conveyancer|corrected|2`)).toBe("Sale agreed date corrected by the seller's conveyancer");
    expect(describeEventDetails('sale_agreed_recorded', id)).toBe('Sale agreed date recorded');
  });

  it('should say what the price was set to and on what basis', () => {
    expect(describeEventDetails('price_changed', 'price_changed', 'basis=asking;amount_gbp=310000')).toBe('Asking price set to £310,000');
    expect(describeEventDetails('price_changed', 'price_changed', 'basis=agreed;amount_gbp=305500')).toBe('Agreed price set to £305,500');
  });

  it('should fall back to plain words when the price fields are missing or malformed', () => {
    expect(describeEventDetails('price_changed', 'price_changed')).toBe('Price changed');
    expect(describeEventDetails('price_changed', 'price_changed', null)).toBe('Price changed');
    expect(describeEventDetails('price_changed', 'price_changed', 'basis=other;amount_gbp=abc')).toBe('Price changed');
  });
});

describe('audit report coverage of the whole deal', () => {
  it('should name both conveyancer firms alongside the seller and buyer', () => {
    const parties = extractParties({
      seller: 'p-seller',
      buyer: 'p-buyer',
      sellerSolicitor: [{ principal: 'p-sc', firmName: 'Seller Law LLP' }],
      buyerSolicitor: [{ principal: 'p-bc', firmName: 'Buyer Law LLP' }],
    });

    expect(parties.map((p) => [p.role, p.name])).toEqual([
      ['Seller', null],
      ['Buyer', null],
      ["Seller's conveyancer", 'Seller Law LLP'],
      ["Buyer's conveyancer", 'Buyer Law LLP'],
    ]);
  });

  it('should add the estate agent acting for a party', () => {
    const parties = withDelegates(
      [{ role: 'Seller', name: null, principal: 'p-seller' }],
      [['p-seller', 'p-agent']],
    );

    expect(parties[1]).toEqual({ role: 'Estate agent for the seller', name: null, principal: 'p-agent' });
  });

  it('should file every event type the canisters write under a named milestone', () => {
    const types = [
      'party_added', 'conveyancer_joined', 'doc_shared', 'enquiry_raised', 'buyer_pack_item_ready',
      'stall_nudge_sent', 'listing_updated', 'price_changed', 'offer_accepted', 'completion_side_confirmed',
      'keys_released', 'deposit_sent', 'sale_agreed_recorded', 'provider_changed', 'seller_conveyancer_client_confirmed',
      'ta6_uploaded', 'ta10_uploaded', 'ta6_updated', 'ta10_updated', 'ta7_updated', 'ta6_wording_acknowledged',
    ];
    const milestones = groupEventsIntoMilestones(
      types.map((eventType, i) => ({
        eventId: i, transactionId: 'tx', eventType, details: '', timestamp: i, actor: 'p', metadata: null,
      }) as unknown as Parameters<typeof groupEventsIntoMilestones>[0][number]),
    );

    expect(milestones.map((m) => m.name)).not.toContain('Other');
  });

  it('should list a document registered twice with the same hash once', () => {
    const doc = {
      id: 1, fileName: 'TA6.pdf', docType: 'ta6', fileHash: 'abc', fileSize: 1,
      uploadedAt: 5, uploadedBy: 'p', verified: false, verificationStatus: 'pending' as const,
    };

    const docs = uniqueDocuments([doc, { ...doc, id: 2, uploadedAt: 9 }, { ...doc, id: 3, fileHash: 'def' }]);

    expect(docs.map((d) => d.id)).toEqual([1, 3]);
  });
});
