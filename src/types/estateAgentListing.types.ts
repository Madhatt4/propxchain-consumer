// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { PropertyListing, ProvenanceMap } from './listing.types';
import type { MaterialInfo } from './materialInfo.types';

export type AgentListingStatus =
  | 'valuation' | 'valuation_lost' | 'instructed'
  | 'for_sale' | 'under_offer' | 'sold_stc' | 'sold_stcm' | 'reserved' | 'completed' | 'withdrawn'
  | 'to_let' | 'let_agreed' | 'let';
export type ListingMarket = 'sale' | 'let';
export type LettingJurisdiction = 'england' | 'wales';
export const PRE_MARKET_STATUSES: readonly AgentListingStatus[] = ['valuation', 'valuation_lost', 'instructed'] as const;
export const PUBLIC_STATUSES: readonly AgentListingStatus[] =
  ['for_sale', 'under_offer', 'sold_stc', 'sold_stcm', 'reserved', 'completed', 'withdrawn'] as const;
export type AgentListingSource = 'rightmove' | 'website' | 'manual';

export interface AgentListingRow {
  id: string;
  organisation_id: string;
  slug: string | null;
  status: AgentListingStatus;
  source: AgentListingSource;
  /** Where the listing was imported FROM (Rightmove/OnTheMarket). Never show
   *  this to a buyer — it points at a competitor portal. */
  source_url: string | null;
  /** The agency's own listing page for this property, agent-entered. */
  agent_url: string | null;
  listing: PropertyListing;
  property_type_code: number | null;
  summary: string | null;
  display_address: string | null;
  provenance: ProvenanceMap;
  material_info: MaterialInfo;
  transaction_id: string | null;
  market: ListingMarket;
  jurisdiction: LettingJurisdiction | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}
/** Columns the anon public page may read — never transaction_id. */
export type PublicAgentListing = Pick<AgentListingRow, 'slug' | 'status' | 'listing' | 'material_info' | 'published_at'>;
