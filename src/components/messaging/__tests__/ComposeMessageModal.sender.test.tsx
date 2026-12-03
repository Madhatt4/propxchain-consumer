import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User as SupabaseUser } from '@supabase/supabase-js';

const { mockSendMessage } = vi.hoisted(() => ({ mockSendMessage: vi.fn() }));

vi.mock('../../../services/message.service', () => ({
  messageService: {
    initialize: vi.fn().mockResolvedValue(undefined),
    sendMessage: (args: unknown) => mockSendMessage(args),
  },
}));
vi.mock('../../../services/icp.service', () => ({
  icpService: { ensureActors: vi.fn().mockResolvedValue(undefined), getMyTransactions: vi.fn().mockResolvedValue([]) },
}));
vi.mock('../RecipientSelector', () => ({ RecipientSelector: () => null }));
vi.mock('@/utils/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

import { useAuthStore } from '@/stores/authStore';
import { LEGACY_ROLE_STORAGE_KEYS } from '@/utils/legacyOnboardingKeys';
import { ComposeMessageModal } from '../ComposeMessageModal';

function signedInAs(metadata: Record<string, string>): void {
  useAuthStore.setState({
    principalId: 'p-1',
    selectedRole: null,
    userProfile: null,
    supabaseUser: { id: 'u', email: 'a@b.com', user_metadata: metadata } as unknown as SupabaseUser,
  });
}

async function sendReply(): Promise<Record<string, unknown>> {
  render(
    <ComposeMessageModal isOpen onClose={vi.fn()} mode="reply" threadId="thread-1" draftContent="Hello there" />,
  );
  fireEvent.click(screen.getByRole('button', { name: /send message/i }));
  await waitFor(() => expect(mockSendMessage).toHaveBeenCalledTimes(1));
  return mockSendMessage.mock.calls[0][0] as Record<string, unknown>;
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mockSendMessage.mockResolvedValue({ id: 'm-1' });
});

describe('ComposeMessageModal sender identity', () => {
  it('should sign the message with the signed-in user name and role', async () => {
    signedInAs({ role: 'seller', name: 'Sam Seller' });

    const args = await sendReply();

    expect(args.senderName).toBe('Sam Seller');
    expect(args.senderRole).toBe('seller');
  });

  it('should ignore a previous user role left in browser storage', async () => {
    for (const key of LEGACY_ROLE_STORAGE_KEYS) localStorage.setItem(key, 'seller');
    signedInAs({ role: 'buyer', name: 'Bea Buyer' });

    const args = await sendReply();

    expect(args.senderRole).toBe('buyer');
    expect(args.senderName).toBe('Bea Buyer');
  });

  it('should fall back to User and user when the account has no name or role', async () => {
    signedInAs({});

    const args = await sendReply();

    expect(args.senderName).toBe('User');
    expect(args.senderRole).toBe('user');
  });
});
