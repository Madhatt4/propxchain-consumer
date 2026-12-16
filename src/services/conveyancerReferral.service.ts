// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { supabase } from '../lib/supabase';
import { icpService } from './icp.service';

export type ReferralSide = 'seller' | 'buyer';

export interface ConveyancerReferralLine {
  referralId: string;
  firmName: string;
  agencyName: string;
  feePence: number;
  feeVatIncluded: boolean;
  status: 'invited' | 'joined';
  expiresAt: string | null;
}

interface ReferralRow {
  referral_id: string;
  firm_name: string;
  agency_name: string;
  fee_pence: number;
  fee_vat_included: boolean;
  status: 'invited' | 'joined';
  expires_at: string | null;
}

export async function loadMyConveyancerReferral(
  transactionId: string,
  side: ReferralSide,
): Promise<ConveyancerReferralLine | null> {
  const { data, error } = await supabase.rpc('my_conveyancer_referral', {
    p_transaction_id: transactionId,
    p_side: side,
  });
  if (error) throw new Error(error.message);
  const row = (data as ReferralRow[] | null)?.[0];
  if (!row) return null;
  if (row.status === 'invited' && row.expires_at && Date.parse(row.expires_at) <= Date.now()) return null;
  return {
    referralId: row.referral_id,
    firmName: row.firm_name,
    agencyName: row.agency_name,
    feePence: row.fee_pence,
    feeVatIncluded: row.fee_vat_included,
    status: row.status,
    expiresAt: row.expires_at,
  };
}

export function referralFeeText(feePence: number, vatIncluded: boolean): string {
  const pounds = feePence % 100 === 0 ? (feePence / 100).toLocaleString('en-GB') : (feePence / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `£${pounds} (${vatIncluded ? 'including VAT' : 'plus VAT'})`;
}

export function referralLineText(line: ConveyancerReferralLine): string {
  return `${line.agencyName} chose ${line.firmName} as your conveyancer. ${line.firmName} pays ${line.agencyName} a referral fee of ${referralFeeText(line.feePence, line.feeVatIncluded)} for introducing you.`;
}

export async function clearConveyancerSlot(transactionId: string, side: ReferralSide): Promise<void> {
  const removed = await icpService.removeSolicitor(transactionId, side === 'buyer' ? { buyer: null } : { seller: null });
  if ('err' in removed) throw new Error(removed.err);
}

export async function declineConveyancerReferral(referralId: string): Promise<void> {
  const { error } = await supabase.rpc('decline_conveyancer_referral', { p_referral_id: referralId });
  if (error) throw new Error(error.message);
}
