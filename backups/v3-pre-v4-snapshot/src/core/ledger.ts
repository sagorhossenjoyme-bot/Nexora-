import type { KycProfile, LedgerEntry, LedgerEntryType, PayoutChannel, PayoutRequest } from './types';

export const MIN_PAYOUT_BDT = 500;
export const MAX_PAYOUT_BDT = 500000;

export const PLATFORM_FEE_RATES: Record<Exclude<LedgerEntryType, 'payout_debit' | 'tax_advisory'>, number> = {
  view_allocation: 0.30,
  viewer_tip: 0.10,
  channel_pass: 0.15,
};

export interface SplitResult {
  grossBdt: number;
  platformFeeBdt: number;
  netCreatorBdt: number;
}

export function roundBdt(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function calculateRevenueSplit(
  entryType: Exclude<LedgerEntryType, 'payout_debit' | 'tax_advisory'>,
  grossBdt: number,
): SplitResult {
  if (!Number.isFinite(grossBdt) || grossBdt <= 0) {
    throw new Error('Gross BDT amount must be positive.');
  }
  const feeRate = PLATFORM_FEE_RATES[entryType];
  const platformFeeBdt = roundBdt(grossBdt * feeRate);
  const netCreatorBdt = roundBdt(grossBdt - platformFeeBdt);
  return {
    grossBdt: roundBdt(grossBdt),
    platformFeeBdt,
    netCreatorBdt,
  };
}

export interface WalletSummary {
  grossEarnedBdt: number;
  platformFeesBdt: number;
  availableBdt: number;
  pendingSettlementBdt: number;
  heldBdt: number;
  paidOutBdt: number;
  reservedInPendingPayoutsBdt: number;
  withdrawableBdt: number;
}

export function computeWalletSummary(
  entries: ReadonlyArray<LedgerEntry>,
  payouts: ReadonlyArray<PayoutRequest> = [],
): WalletSummary {
  let grossEarnedBdt = 0;
  let platformFeesBdt = 0;
  let availableBdt = 0;
  let pendingSettlementBdt = 0;
  let heldBdt = 0;
  let paidOutBdt = 0;

  for (const e of entries) {
    if (e.entryType === 'payout_debit') {
      if (e.status === 'paid') {
        paidOutBdt += Math.abs(e.netCreatorBdt);
      }
      continue;
    }

    if (e.entryType === 'tax_advisory') {
      continue;
    }

    grossEarnedBdt += e.grossBdt;
    platformFeesBdt += e.platformFeeBdt;

    if (e.status === 'available') {
      availableBdt += e.netCreatorBdt;
    } else if (e.status === 'pending_settlement') {
      pendingSettlementBdt += e.netCreatorBdt;
    } else if (e.status === 'held') {
      heldBdt += e.netCreatorBdt;
    } else if (e.status === 'paid') {
      paidOutBdt += e.netCreatorBdt;
    }
  }

  let reservedInPendingPayoutsBdt = 0;
  let settledPayoutsBdt = 0;
  for (const p of payouts) {
    if (p.status === 'pending_review' || p.status === 'approved_manual_batch') {
      reservedInPendingPayoutsBdt += p.amountBdt;
    } else if (p.status === 'settled') {
      settledPayoutsBdt += p.amountBdt;
    }
  }

  const effectivePaidOut = Math.max(paidOutBdt, settledPayoutsBdt);
  const withdrawableBdt = Math.max(0, roundBdt(availableBdt - reservedInPendingPayoutsBdt - settledPayoutsBdt));

  return {
    grossEarnedBdt: roundBdt(grossEarnedBdt),
    platformFeesBdt: roundBdt(platformFeesBdt),
    availableBdt: roundBdt(availableBdt),
    pendingSettlementBdt: roundBdt(pendingSettlementBdt),
    heldBdt: roundBdt(heldBdt),
    paidOutBdt: roundBdt(effectivePaidOut),
    reservedInPendingPayoutsBdt: roundBdt(reservedInPendingPayoutsBdt),
    withdrawableBdt,
  };
}

/**
 * Rejects strings that look like unmasked 10/13/17-digit NID numbers or long bank account numbers
 * so this prototype never accidentally stores raw sensitive identity/financial numbers.
 */
export function containsSensitiveIdentityNumber(value: string): boolean {
  const digitsOnly = value.replace(/\D/g, '');
  return digitsOnly.length >= 10;
}

export interface PayoutValidationInput {
  amountBdt: number;
  withdrawableBdt: number;
  kycProfile: Pick<KycProfile, 'status'> | null;
  channel: PayoutChannel;
  maskedAccountRef: string;
}

export function validatePayoutRequest(input: PayoutValidationInput): { ok: boolean; error?: string } {
  if (!input.kycProfile || input.kycProfile.status !== 'approved') {
    return { ok: false, error: 'Creator KYC metadata review must be approved before requesting a payout.' };
  }
  if (!Number.isFinite(input.amountBdt) || input.amountBdt < MIN_PAYOUT_BDT) {
    return { ok: false, error: `Minimum payout amount is BDT ${MIN_PAYOUT_BDT}.` };
  }
  if (input.amountBdt > MAX_PAYOUT_BDT) {
    return { ok: false, error: `Maximum single payout request is BDT ${MAX_PAYOUT_BDT}.` };
  }
  if (input.amountBdt > input.withdrawableBdt) {
    return { ok: false, error: 'Requested payout exceeds withdrawable available balance.' };
  }
  if (containsSensitiveIdentityNumber(input.maskedAccountRef)) {
    return {
      ok: false,
      error: 'Do not enter full mobile wallet, NID, or bank account numbers. Use a masked reference (e.g., bKash ***4210).',
    };
  }
  if (input.maskedAccountRef.trim().length < 3) {
    return { ok: false, error: 'Provide a short masked payout reference.' };
  }
  return { ok: true };
}
