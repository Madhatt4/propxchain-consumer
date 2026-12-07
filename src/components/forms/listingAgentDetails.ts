// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';

export const SUMMARY_MAX_LENGTH = 1000;
export const DISPLAY_ADDRESS_MAX_LENGTH = 120;

export interface AgentListingDetails {
  propertyTypeCode: number | null;
  summary: string | null;
  displayAddress: string | null;
}

export interface PropertyTypeFieldProps {
  id: string;
  className: string;
  value: number | null;
  onChange: (code: number | null) => void;
}

export type RenderPropertyTypeField = (props: PropertyTypeFieldProps) => ReactNode;

export const NO_AGENT_DETAILS: AgentListingDetails = { propertyTypeCode: null, summary: null, displayAddress: null };

const blankToNull = (raw: string | null): string | null => (raw === null || raw.trim() === '' ? null : raw);

export function normaliseAgentListingDetails(details: AgentListingDetails): AgentListingDetails {
  return {
    propertyTypeCode: details.propertyTypeCode,
    summary: blankToNull(details.summary),
    displayAddress: blankToNull(details.displayAddress),
  };
}
