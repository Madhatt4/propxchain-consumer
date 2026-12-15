// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactElement } from 'react';

import type { ReportBroadband } from '../../../hooks/useReportBroadband';

import { ReportSection, Unavailable } from './ReportParts';

const OFCOM_SOURCE = 'Ofcom broadband coverage, predicted for this address.';
const OFCOM_CHECKER = 'https://checker.ofcom.org.uk/';
const mbps = (speed: number): string => `${speed.toLocaleString('en-GB')} Mbps`;

function CheckerLink(): ReactElement {
  return (
    <a href={OFCOM_CHECKER} target="_blank" rel="noopener noreferrer" className="font-medium text-[#0F766E] underline underline-offset-2 dark:text-[#14B8A6]">
      Ofcom’s own checker
    </a>
  );
}

export function BroadbandSection({ broadband, onRetry }: { broadband: ReportBroadband; onRetry?: () => void }): ReactElement {
  if (broadband === 'signed-out') {
    return (
      <ReportSection id="broadband" title="Broadband">
        <Unavailable title="Broadband speeds show when you’re signed in.">
          <a href="/login" className="font-medium text-[#0F766E] underline underline-offset-2 dark:text-[#14B8A6]">Sign in</a> or create a free account to see Ofcom’s figures for this home.
        </Unavailable>
      </ReportSection>
    );
  }
  if (broadband === 'checking') {
    return <ReportSection id="broadband" title="Broadband" lead="Checking Ofcom…" tone="unknown" />;
  }
  if (broadband === 'no-match') {
    return (
      <ReportSection id="broadband" title="Broadband">
        <Unavailable title="We couldn’t match this address to Ofcom’s records.">
          This happens with flats, some named homes and a house number without its street. <CheckerLink /> covers every home.
        </Unavailable>
      </ReportSection>
    );
  }
  if (broadband === 'unavailable') {
    return (
      <ReportSection id="broadband" title="Broadband">
        <Unavailable title="Ofcom didn’t answer this time." onRetry={onRetry} />
      </ReportSection>
    );
  }
  const upload = broadband.maxUpMbps === null ? '' : ` and ${mbps(broadband.maxUpMbps)} upload`;
  return (
    <ReportSection
      id="broadband"
      title="Broadband"
      lead={`Up to ${mbps(broadband.maxDownMbps)} download${upload}.`}
      rest="That is the fastest line Ofcom predicts at this address, not what the current owner pays for."
      tone="clear"
      source={OFCOM_SOURCE}
    />
  );
}
