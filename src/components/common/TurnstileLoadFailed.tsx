// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';

export const TURNSTILE_LOAD_FAILED_MESSAGE =
  "The security check couldn't load. Check your connection or ad blocker, then try again.";

const TurnstileLoadFailed: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div role="alert" className="mt-2 text-sm text-[#9A3412]">
    <p>{TURNSTILE_LOAD_FAILED_MESSAGE}</p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-1 inline-flex min-h-11 items-center font-medium text-[#0F766E] underline underline-offset-2"
    >
      Retry
    </button>
  </div>
);

export default TurnstileLoadFailed;
