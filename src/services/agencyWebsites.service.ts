// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '@/lib/supabase';

export interface AgencyWebsite {
  organisationId: string;
  name: string;
  branch: string | null;
  websiteHost: string | null;
  approvedHost: string | null;
  approvedAt: string | null;
}

interface AgencyWebsiteRow {
  organisation_id: string;
  name: string;
  agent_branch: string | null;
  website_host: string | null;
  website_host_approved: string | null;
  website_host_approved_at: string | null;
}

export function isAwaitingApproval(agency: AgencyWebsite): boolean {
  return agency.websiteHost !== null && agency.websiteHost !== agency.approvedHost;
}

export async function listAgencyWebsites(): Promise<AgencyWebsite[]> {
  const { data, error } = await supabase.rpc('admin_list_agency_websites');
  if (error) throw new Error(`Could not load agency websites: ${error.message}`);
  return ((data ?? []) as AgencyWebsiteRow[]).map((row) => ({
    organisationId: row.organisation_id,
    name: row.name,
    branch: row.agent_branch,
    websiteHost: row.website_host,
    approvedHost: row.website_host_approved,
    approvedAt: row.website_host_approved_at,
  }));
}

export async function setAgencyWebsiteApproval(organisationId: string, host: string | null): Promise<void> {
  const { error } = await supabase.rpc('admin_set_agency_website_approval', { p_organisation_id: organisationId, p_host: host });
  if (error) throw new Error(error.message);
}
