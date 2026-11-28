// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '@/lib/supabase';

const SALE_FN = 'estate-agent-sale';
const FALLBACK = 'The buyer could not be removed. Try again.';
const REFUSALS: Record<string, string> = {
  forbidden: 'Your account is not on the PropXchain admin list.',
  no_buyer: 'No buyer has joined this sale, so there is nobody to remove.',
  too_late: 'This sale has exchanged. The buyer can no longer be removed.',
  not_found: 'No sale was found with that ID.',
  busy: 'The sale is busy on PropXchain just now, so nothing was changed. Try again in a minute.',
};

export type BuyerResetResult = { ok: true; isPending: boolean } | { ok: false; message: string };

interface ResetReply {
  ok?: boolean;
  released?: boolean;
}

interface InvokeFailure {
  context?: { json?: () => Promise<{ error?: string }> };
}

async function refusalMessage(error: InvokeFailure): Promise<string> {
  try {
    const code = (await error.context?.json?.())?.error;
    return (code && REFUSALS[code]) || FALLBACK;
  } catch {
    return FALLBACK;
  }
}

export async function resetBuyer(transactionId: string): Promise<BuyerResetResult> {
  try {
    const { data, error } = await supabase.functions.invoke<ResetReply>(SALE_FN, {
      body: { action: 'release_buyer', transactionId: transactionId.trim() },
    });
    if (error) return { ok: false, message: await refusalMessage(error as InvokeFailure) };
    if (!data?.ok) return { ok: false, message: FALLBACK };
    return { ok: true, isPending: data.released !== true };
  } catch {
    return { ok: false, message: FALLBACK };
  }
}
