// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke } } }));

import { notifyNewMessage } from '../messageNotice.service';

beforeEach(() => {
  invoke.mockReset();
});

describe('notifyNewMessage', () => {
  it('should ask the server to email the people the message was for, naming only the message', async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });
    await notifyNewMessage('msg_1_1');
    expect(invoke).toHaveBeenCalledWith('message-notice', { body: { messageId: 'msg_1_1' } });
  });

  it('should never fail the send when the notice cannot be requested', async () => {
    invoke.mockRejectedValue(new Error('network down'));
    await expect(notifyNewMessage('msg_1_1')).resolves.toBeUndefined();
    invoke.mockImplementation(() => { throw new Error('not signed in'); });
    await expect(notifyNewMessage('msg_1_1')).resolves.toBeUndefined();
  });
});
