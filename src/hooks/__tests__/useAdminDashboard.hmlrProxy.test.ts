import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/services/icp.service', () => ({ icpService: {} }));
vi.mock('@/services/supabase.auth.service', () => ({ supabaseAuthService: {} }));
vi.mock('@/services/message.service', () => ({ messageService: {} }));

import { checkHmlrProxy } from '../useAdminDashboard';
import { attentionItems, type AttentionInput } from '@/components/admin/overview/overviewData';

const CLEAR: AttentionInput = {
  readings: [],
  cycleHealth: [],
  openTickets: [],
  unprocessedEmails: 0,
  agenciesAwaiting: 0,
  credential: null,
  requisitions: 0,
  expiringSearches: 0,
  budget: null,
  failedVerifications: 0,
};

function respondWith(status: number, body: unknown): void {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}

describe('checkHmlrProxy', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('should report active when the proxy health answers ok', async () => {
    respondWith(200, { status: 'ok', service: 'hmlr-proxy-render' });
    const reading = await checkHmlrProxy();
    expect(reading.credentialStatus.status).toBe('active');
    expect(reading.apiHealth.isConfigured).toBe(true);
    expect(reading.apiHealth.lastValidated).not.toBeNull();
    expect(reading.apiHealth.environment).toBe('unknown');
  });

  it('should report invalid when the proxy answers with a server error', async () => {
    respondWith(500, { status: 'error' });
    const reading = await checkHmlrProxy();
    expect(reading.credentialStatus.status).toBe('invalid');
    expect(reading.apiHealth.isConfigured).toBe(false);
    expect(reading.apiHealth.lastValidated).toBeNull();
  });

  it('should report invalid and raise an alert when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    const reading = await checkHmlrProxy();
    expect(reading.credentialStatus.status).toBe('invalid');
    expect(attentionItems({ ...CLEAR, credential: reading.credentialStatus }).some(item => item.id === 'credential')).toBe(true);
  });

  it('should report unknown and raise no alert when the request times out', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    })));
    const pending = checkHmlrProxy();
    await vi.advanceTimersByTimeAsync(8_000);
    const reading = await pending;
    vi.useRealTimers();
    expect(reading.credentialStatus.status).toBe('unknown');
    expect(attentionItems({ ...CLEAR, credential: reading.credentialStatus }).some(item => item.id === 'credential')).toBe(false);
  });

  it('should ask for a fresh health reading', async () => {
    respondWith(200, { status: 'ok' });
    await checkHmlrProxy('https://proxy.example.com');
    expect(fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ cache: 'no-store' }));
  });

  it('should treat a whitespace-only proxy URL as empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const reading = await checkHmlrProxy('   ');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(reading.credentialStatus.status).toBe('unknown');
  });

  it('should raise a critical alert when the proxy is invalid', async () => {
    respondWith(503, {});
    const reading = await checkHmlrProxy();
    const items = attentionItems({ ...CLEAR, credential: reading.credentialStatus });
    expect(items.find(item => item.id === 'credential')?.severity).toBe('critical');
  });

  it('should strip trailing slashes before asking for health', async () => {
    respondWith(200, { status: 'ok' });
    const reading = await checkHmlrProxy('https://proxy.example.com//');
    expect(fetch).toHaveBeenCalledWith('https://proxy.example.com/health', expect.anything());
    expect(reading.apiHealth.endpoint).toBe('https://proxy.example.com');
  });

  it('should return unknown without fetching when the proxy URL is empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const reading = await checkHmlrProxy('');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(reading.credentialStatus.status).toBe('unknown');
  });
});
