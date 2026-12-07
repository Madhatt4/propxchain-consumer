// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';

import { DISPLAY_ADDRESS_MAX_LENGTH, SUMMARY_MAX_LENGTH } from './listingAgentDetails';
import type { AgentListingDetails } from './listingAgentDetails';

interface ListingAgentFieldsProps {
  value: AgentListingDetails;
  onChange: (next: AgentListingDetails) => void;
  inputClass: string;
}

const labelClass = 'block text-xs font-medium text-gray-700 mb-1';
const counterClass = 'mt-1 text-xs text-gray-500';

export function ListingAgentFields({ value, onChange, inputClass }: ListingAgentFieldsProps): React.ReactElement {
  const summary = value.summary ?? '';
  const displayAddress = value.displayAddress ?? '';
  return (
    <>
      <div className="sm:col-span-2">
        <label htmlFor="displayAddress" className={labelClass}>Display address</label>
        <input
          id="displayAddress"
          className={inputClass}
          maxLength={DISPLAY_ADDRESS_MAX_LENGTH}
          placeholder="Laburnum Road, Sandy"
          value={displayAddress}
          onChange={(e) => onChange({ ...value, displayAddress: e.target.value })}
          aria-describedby="displayAddress-hint"
        />
        <p id="displayAddress-hint" className={counterClass}>
          What portals show instead of the full address. {displayAddress.length}/{DISPLAY_ADDRESS_MAX_LENGTH}
        </p>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="summary" className={labelClass}>Summary</label>
        <textarea
          id="summary"
          rows={3}
          className={`${inputClass} h-auto py-2`}
          maxLength={SUMMARY_MAX_LENGTH}
          value={summary}
          onChange={(e) => onChange({ ...value, summary: e.target.value })}
          aria-describedby="summary-hint"
        />
        <p id="summary-hint" className={counterClass}>
          The short text portals show in search results. {summary.length}/{SUMMARY_MAX_LENGTH}
        </p>
      </div>
    </>
  );
}

export default ListingAgentFields;
