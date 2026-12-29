// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke } } }));

import { SLOT_TAKEN_MESSAGE, fetchViewingSlots, sendViewingRequest, slotLabel, slotsByDay, validateViewingRequest, type ViewingRequestInput } from '../viewingRequest.service';

const REQUEST: ViewingRequestInput = {
  slug: 'acme-homes-sg19-abc123', name: 'Jane Smith', email: 'jane@example.com', phone: '', preferredTimes: '', message: '', marketingConsent: false, website: '', slotStartsAt: '',
};

describe('viewingRequest.service', () => {
  beforeEach(() => invoke.mockReset());

  it('should post the request to the enquiry function', async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });
    await sendViewingRequest(REQUEST);
    expect(invoke).toHaveBeenCalledWith('estate-agent-enquiry', { body: REQUEST });
  });

  it('should pass the bot check token on only when there is one', async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });
    await sendViewingRequest({ ...REQUEST, turnstileToken: 'tok-1' });
    expect(invoke).toHaveBeenLastCalledWith('estate-agent-enquiry', { body: { ...REQUEST, turnstileToken: 'tok-1' } });
    await sendViewingRequest({ ...REQUEST, turnstileToken: undefined });
    expect(invoke.mock.lastCall?.[1].body).toStrictEqual(REQUEST);
  });

  it('should tell the person to wait when too many requests were sent', async () => {
    invoke.mockResolvedValue({ data: null, error: { message: 'non-2xx', context: { status: 429 } } });
    await expect(sendViewingRequest(REQUEST)).rejects.toThrow('Too many requests have been sent. Please try again in an hour.');
  });

  it('should ask the person to try again on any other failure, including an empty answer', async () => {
    invoke.mockResolvedValue({ data: null, error: { message: 'non-2xx', context: { status: 502 } } });
    await expect(sendViewingRequest(REQUEST)).rejects.toThrow('Your request could not be sent. Please try again.');
    invoke.mockResolvedValue({ data: {}, error: null });
    await expect(sendViewingRequest(REQUEST)).rejects.toThrow('Your request could not be sent. Please try again.');
  });

  it('should accept a name and email with no phone, and reject blanks and a phone that is not one', () => {
    expect(validateViewingRequest({ name: 'Jane', email: ' jane@example.com ', phone: '' })).toEqual({});
    expect(validateViewingRequest({ name: ' ', email: 'jane@', phone: 'abc' })).toEqual({
      name: 'Enter your name', email: 'Enter your email address', phone: 'Enter a phone number, or leave this blank',
    });
  });

  it('should say the time has gone when someone else picked it first', async () => {
    invoke.mockResolvedValue({ data: null, error: { message: 'non-2xx', context: { status: 409 } } });
    await expect(sendViewingRequest({ ...REQUEST, slotStartsAt: '2026-12-05T10:00:00.000Z' })).rejects.toThrow(SLOT_TAKEN_MESSAGE);
  });

  it('should ask the function for the free times of this property and keep only real times', async () => {
    invoke.mockResolvedValue({ data: { slots: ['2026-12-05T10:00:00.000Z', 'soon', 7] }, error: null });
    expect(await fetchViewingSlots('acme-homes-sg19-abc123')).toEqual(['2026-12-05T10:00:00.000Z']);
    expect(invoke).toHaveBeenCalledWith('estate-agent-enquiry', { body: { action: 'slots', slug: 'acme-homes-sg19-abc123' } });
  });

  it('should offer no times when they cannot be fetched, so the plain request still works', async () => {
    invoke.mockResolvedValue({ data: null, error: { message: 'non-2xx', context: { status: 404 } } });
    expect(await fetchViewingSlots('acme-homes-sg19-abc123')).toEqual([]);
  });

  it('should show times in UK time, grouped by day, in summer and winter', () => {
    expect(slotLabel('2027-07-03T09:00:00.000Z')).toBe('Saturday 3 July at 10:00');
    expect(slotsByDay(['2026-12-05T10:00:00.000Z', '2026-12-05T10:30:00.000Z', '2026-12-12T10:00:00.000Z'])).toEqual([
      { day: 'Saturday 5 December', times: [{ value: '2026-12-05T10:00:00.000Z', label: '10:00' }, { value: '2026-12-05T10:30:00.000Z', label: '10:30' }] },
      { day: 'Saturday 12 December', times: [{ value: '2026-12-12T10:00:00.000Z', label: '10:00' }] },
    ]);
  });
});
