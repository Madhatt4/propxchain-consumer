// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import AppTopBar from '@/components/navigation/AppTopBar';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import {
  isAwaitingApproval,
  listAgencyWebsites,
  setAgencyWebsiteApproval,
  type AgencyWebsite,
} from '@/services/agencyWebsites.service';

const QUERY_KEY = ['admin-agency-websites'];
const CELL = 'px-3 py-2 align-top text-sm text-gray-700 dark:text-gray-300';
const HEAD = 'px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400';
const BUTTON = 'inline-flex min-h-11 items-center rounded-md border border-gray-300 px-3 text-sm font-medium text-gray-900 hover:bg-gray-50 disabled:opacity-60 dark:border-gray-600 dark:text-white dark:hover:bg-gray-800';

function statusText(agency: AgencyWebsite): string {
  if (isAwaitingApproval(agency)) {
    return agency.approvedHost ? `Waiting: changed from ${agency.approvedHost}` : 'Waiting for approval';
  }
  return 'Approved';
}

interface RowProps {
  agency: AgencyWebsite;
  isBusy: boolean;
  onSet: (host: string | null) => void;
}

function AgencyRow({ agency, isBusy, onSet }: RowProps): JSX.Element {
  const site = agency.websiteHost ?? agency.approvedHost ?? '';
  return (
    <tr className="border-b border-gray-100 dark:border-gray-800">
      <td className={CELL}>
        <span className="font-medium text-gray-900 dark:text-white">{agency.name}</span>
        {agency.branch && <span className="block text-gray-500 dark:text-gray-400">{agency.branch}</span>}
      </td>
      <td className={CELL}>
        <a href={`https://${site}`} target="_blank" rel="noopener noreferrer" className="underline">{site}</a>
      </td>
      <td className={CELL}>{statusText(agency)}</td>
      <td className={CELL}>
        {isAwaitingApproval(agency) && (
          <button type="button" disabled={isBusy} onClick={() => onSet(agency.websiteHost)} className={BUTTON}>Approve {agency.websiteHost}</button>
        )}
        {agency.approvedHost && (
          <button type="button" disabled={isBusy} onClick={() => onSet(null)} className={`ml-2 ${BUTTON}`}>Withdraw approval</button>
        )}
      </td>
    </tr>
  );
}

function AgencyWebsitesTable(): JSX.Element {
  const queryClient = useQueryClient();
  const agencies = useQuery({ queryKey: QUERY_KEY, queryFn: listAgencyWebsites });
  const change = useMutation({
    mutationFn: ({ id, host }: { id: string; host: string | null }) => setAgencyWebsiteApproval(id, host),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });
  const failure = agencies.error ?? change.error;
  return (
    <>
      {agencies.isLoading && <p className="mt-6 text-sm text-gray-600 dark:text-gray-400">Loading agencies…</p>}
      {agencies.data && agencies.data.length === 0 && <p className="mt-6 text-sm text-gray-600 dark:text-gray-400">No agency has given a website yet.</p>}
      {agencies.data && agencies.data.length > 0 && (
        <table className="mt-6 w-full max-w-4xl border-collapse">
          <caption className="sr-only">Agency websites</caption>
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th scope="col" className={HEAD}>Agency</th>
              <th scope="col" className={HEAD}>Website</th>
              <th scope="col" className={HEAD}>Status</th>
              <th scope="col" className={HEAD}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {agencies.data.map((agency) => (
              <AgencyRow key={agency.organisationId} agency={agency} isBusy={change.isPending} onSet={(host) => change.mutate({ id: agency.organisationId, host })} />
            ))}
          </tbody>
        </table>
      )}
      {failure && <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-300">{failure.message}</p>}
    </>
  );
}

const AgencyWebsitesPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading } = useIsAdmin();

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate('/dashboard');
  }, [isLoading, isAdmin, navigate]);

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <AppTopBar title="Agency websites" backTo="/admin" backLabel="Back to admin dashboard" isAdmin />
      <main className="px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Agency websites</h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-400">
          An agency can import listings from its own website once you approve it here. Open the site and check it belongs to
          the agency before approving. A changed address waits here again; the old one keeps working until you approve the new one.
        </p>
        <AgencyWebsitesTable />
      </main>
    </div>
  );
};

export default AgencyWebsitesPage;
