// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const mockInvoke = vi.fn();
vi.mock('../../../lib/supabase', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => mockInvoke(...args) } },
}));

vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

import type { ChatContext } from '../../../services/supportChat.service';
import { type SupportChat, useSupportChat } from '../useSupportChat';

interface HookResult {
  current: SupportChat;
}

interface InvokeResult {
  data: unknown;
  error: unknown;
}

const CONTEXT: ChatContext = { pagePath: '/dashboard' };

const CHAT_REPLY: InvokeResult = {
  data: {
    reply: 'Your pack is on the Documents tab.',
    intent: 'product_help',
    confidence: 0.8,
    suggestTicket: false,
    sources: [],
    model: 'test-model',
  },
  error: null,
};

const SERVER_FAILURE: InvokeResult = {
  data: null,
  error: { message: 'x', context: { status: 500, json: () => Promise.resolve({ error: 'chat_failed' }) } },
};

function ticketReply(id: string): InvokeResult {
  return { data: { ticket: { id } }, error: null };
}

function deferredInvoke(): { resolve: (value: InvokeResult) => void } {
  let resolve: (value: InvokeResult) => void = () => undefined;
  mockInvoke.mockReturnValueOnce(
    new Promise<InvokeResult>((settle) => {
      resolve = settle;
    }),
  );
  return { resolve: (value) => resolve(value) };
}

function callsTo(fn: string): unknown[][] {
  return mockInvoke.mock.calls.filter((call) => call[0] === fn);
}

function userTexts(result: HookResult): string[] {
  return result.current.turns.filter((turn) => turn.role === 'user').map((turn) => turn.text);
}

function renderChat(): HookResult {
  return renderHook(() => useSupportChat(CONTEXT)).result;
}

async function ask(result: HookResult, text: string): Promise<void> {
  act(() => result.current.setDraft(text));
  await act(() => result.current.send());
}

async function openTicketTwiceFromOneRender(result: HookResult): Promise<(string | null)[]> {
  let ids: (string | null)[] = [];
  await act(async () => {
    const { openTicket } = result.current;
    ids = await Promise.all([openTicket(), openTicket()]);
  });
  return ids;
}

async function openTicketOnce(result: HookResult): Promise<string | null> {
  let id: string | null = null;
  await act(async () => {
    id = await result.current.openTicket();
  });
  return id;
}

describe('useSupportChat', () => {
  beforeEach(() => {
    mockInvoke.mockReset().mockResolvedValue(CHAT_REPLY);
    sessionStorage.clear();
  });

  describe('send', () => {
    it('should ask once when send is called twice from the same render', async () => {
      const result = renderChat();
      act(() => result.current.setDraft('Where is my pack?'));

      await act(async () => {
        const { send } = result.current;
        await Promise.all([send(), send()]);
      });

      expect(callsTo('support-chat')).toHaveLength(1);
      expect(userTexts(result)).toEqual(['Where is my pack?']);
      expect(result.current.turns).toHaveLength(2);
      expect(result.current.sending).toBe(false);
    });

    it('should keep the first answer when send runs from a render that was still waiting for it', async () => {
      const answer = deferredInvoke();
      const result = renderChat();
      act(() => result.current.setDraft('First question'));
      let firstSend: Promise<void> = Promise.resolve();
      act(() => {
        firstSend = result.current.send();
      });
      act(() => result.current.setDraft('Second question'));
      const sendWhileWaiting = result.current.send;
      await act(async () => {
        answer.resolve(CHAT_REPLY);
        await firstSend;
      });

      await act(() => sendWhileWaiting());

      expect(callsTo('support-chat')).toHaveLength(1);
      expect(result.current.turns.map((turn) => turn.role)).toEqual(['user', 'assistant']);
      expect(result.current.draft).toBe('Second question');
    });

    it('should send a second question after the first is answered', async () => {
      const result = renderChat();

      await ask(result, 'First question');
      await ask(result, 'Second question');

      expect(callsTo('support-chat')).toHaveLength(2);
      expect(userTexts(result)).toEqual(['First question', 'Second question']);
    });

    it('should send a retry after a failed send', async () => {
      mockInvoke.mockResolvedValueOnce(SERVER_FAILURE);
      const result = renderChat();
      await ask(result, 'Where is my pack?');
      expect(result.current.error).toMatch(/our end/);

      await ask(result, 'Where is my pack?');

      expect(callsTo('support-chat')).toHaveLength(2);
      expect(result.current.error).toBeNull();
      expect(result.current.turns.map((turn) => turn.role)).toEqual(['user', 'user', 'assistant']);
    });
  });

  describe('openTicket', () => {
    it('should raise one ticket and answer null to the second call from the same render', async () => {
      const result = renderChat();
      await ask(result, 'I want a person');
      mockInvoke.mockResolvedValueOnce(ticketReply('ticket-1')).mockResolvedValueOnce(ticketReply('ticket-2'));

      const ids = await openTicketTwiceFromOneRender(result);

      expect(callsTo('support-ticket')).toHaveLength(1);
      expect(ids).toEqual(['ticket-1', null]);
      expect(result.current.creatingTicket).toBe(false);
    });

    it('should not raise a second ticket from a render that was still waiting for the first', async () => {
      const result = renderChat();
      await ask(result, 'I want a person');
      const ticket = deferredInvoke();
      let firstTicket: Promise<string | null> = Promise.resolve(null);
      act(() => {
        firstTicket = result.current.openTicket();
      });
      const openTicketWhileWaiting = result.current.openTicket;
      await act(async () => {
        ticket.resolve(ticketReply('ticket-1'));
        await firstTicket;
      });

      let secondId: string | null = 'unset';
      await act(async () => {
        secondId = await openTicketWhileWaiting();
      });

      expect(secondId).toBeNull();
      expect(callsTo('support-ticket')).toHaveLength(1);
    });

    it('should raise the ticket on a retry after a failed attempt', async () => {
      const result = renderChat();
      await ask(result, 'I want a person');
      mockInvoke.mockResolvedValueOnce(SERVER_FAILURE).mockResolvedValueOnce(ticketReply('ticket-1'));
      expect(await openTicketOnce(result)).toBeNull();
      expect(result.current.ticketError).toMatch(/could not open a ticket/);

      const id = await openTicketOnce(result);

      expect(id).toBe('ticket-1');
      expect(callsTo('support-ticket')).toHaveLength(2);
      expect(result.current.ticketError).toBeNull();
    });
  });
});
