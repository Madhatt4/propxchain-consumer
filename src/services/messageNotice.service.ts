// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '@/lib/supabase';

const NOTICE_FN = 'message-notice';

export async function notifyNewMessage(messageId: string): Promise<void> {
  try {
    await supabase.functions.invoke(NOTICE_FN, { body: { messageId } });
  } catch {
    return;
  }
}
