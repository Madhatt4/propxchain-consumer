// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { clearConveyancerSlot, declineConveyancerReferral, loadMyConveyancerReferral, referralLineText } from '../../../../services/conveyancerReferral.service';
import type { ConveyancerReferralLine as Line, ReferralSide } from '../../../../services/conveyancerReferral.service';

interface ConveyancerReferralLineProps {
  transactionId: string;
  side: ReferralSide;
  line: Line;
  onChoseOther: (firmWasOnDeal: boolean) => void;
  onFirmRemoved: () => void;
}

export function ConveyancerReferralLine({ transactionId, side, line, onChoseOther, onFirmRemoved }: ConveyancerReferralLineProps): ReactNode {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slotCleared = useRef(false);
  const [firmRemoved, setFirmRemoved] = useState(false);

  const choose = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const fresh = slotCleared.current ? line : await loadMyConveyancerReferral(transactionId, side);
      if (!fresh || fresh.referralId !== line.referralId) {
        onChoseOther(false);
        return;
      }
      const wasJoined = slotCleared.current || fresh.status === 'joined';
      if (!slotCleared.current && fresh.status === 'joined') {
        await clearConveyancerSlot(transactionId, side);
        slotCleared.current = true;
        setFirmRemoved(true);
        onFirmRemoved();
      }
      await declineConveyancerReferral(line.referralId);
      onChoseOther(wasJoined);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="conveyancer-referral-line"
      className="flex items-start gap-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/50 px-4 py-3"
    >
      <Info className="h-5 w-5 text-gray-500 dark:text-slate-400 shrink-0 mt-0.5" aria-hidden />
      <div className="flex flex-col gap-2 text-sm text-gray-700 dark:text-slate-300">
        <p>{referralLineText(line)}</p>
        {line.status === 'invited' && (
          <p className="text-xs text-gray-500 dark:text-slate-400">
            We&rsquo;ve invited {line.firmName} to this transaction. They&rsquo;ll appear here once they join.
          </p>
        )}
        <p className="text-xs text-gray-500 dark:text-slate-400">You can choose a different conveyancer at any time.</p>
        {!confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="self-start text-sm font-medium text-teal-600 dark:text-teal-400 hover:underline"
          >
            Choose a different conveyancer
          </button>
        )}
        {confirming && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs">
              {line.status === 'joined'
                ? `${line.firmName} will be taken off this transaction and ${line.agencyName} will see that you chose another firm.`
                : `${line.firmName}'s invitation will be cancelled and ${line.agencyName} will see that you chose another firm.`}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => { void choose(); }}
              className="rounded-md bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {busy ? 'Working…' : firmRemoved ? 'Try again' : 'Yes, choose another firm'}
            </button>
            {!firmRemoved && <button
              type="button"
              disabled={busy}
              onClick={() => { setConfirming(false); setError(null); }}
              className="text-xs font-medium text-gray-600 dark:text-slate-300 hover:underline"
            >
              Keep {line.firmName}
            </button>}
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {firmRemoved ? `${line.firmName} is off this transaction, but we couldn't finish: ${error}` : error}
          </p>
        )}
      </div>
    </div>
  );
}
