// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { notifyNewMessage } = vi.hoisted(() => ({ notifyNewMessage: vi.fn() }));
vi.mock('../messageNotice.service', () => ({ notifyNewMessage }));
vi.mock('../icp.service', () => ({ icpService: { initialize: vi.fn(), getAuthenticatedAgent: vi.fn() } }));
vi.mock('../../stores/authStore', () => ({ getStorePrincipalId: () => 'me' }));
vi.mock('@/utils/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() } }));

import { messageService } from '../message.service';

interface Internals {
  actor: { sendMessage: ReturnType<typeof vi.fn> };
  crypto: { encryptContent: ReturnType<typeof vi.fn> };
}

const principal = (text: string) => ({ toText: () => text });
const STORED = {
  id: 'msg_1_1', threadId: 'thread_1_1', transactionId: 'TXN-1', sender: principal('me'), senderName: 'Sam', senderRole: 'Estate agent',
  recipients: [principal('ann')], messageType: { general: null }, priority: { normal: null }, subject: 'Survey', content: 'vetkd:v1:abc',
  replyToId: [], createdAt: 1_764_493_200_000_000_000n, readBy: [principal('me')], aiGenerated: false,
};
const INPUT = { threadId: 'thread_1_1', content: 'Friday.', messageType: 'general' as const, priority: 'normal' as const, senderName: 'Sam', senderRole: 'Estate agent', replyToId: undefined, aiGenerated: false };

function wire(result: unknown): Internals {
  const internals = messageService as unknown as Internals;
  internals.actor = { sendMessage: vi.fn().mockResolvedValue(result) };
  internals.crypto = { encryptContent: vi.fn().mockResolvedValue('vetkd:v1:abc') };
  return internals;
}

beforeEach(() => {
  notifyNewMessage.mockReset();
});

describe('messageService.sendMessage', () => {
  it('should ask for the email notice once the canister has stored the message', async () => {
    const internals = wire({ ok: STORED });
    const sent = await messageService.sendMessage(INPUT);
    expect(sent.content).toBe('Friday.');
    expect(internals.actor.sendMessage).toHaveBeenCalledTimes(1);
    expect(notifyNewMessage).toHaveBeenCalledWith('thread_1_1');
  });

  it('should not ask for a notice when the canister refuses the message', async () => {
    wire({ err: 'Not authorized to send messages to this thread' });
    await expect(messageService.sendMessage(INPUT)).rejects.toThrow('Not authorized');
    expect(notifyNewMessage).not.toHaveBeenCalled();
  });
});
