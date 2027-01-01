import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateRevenueSplit,
  computeWalletSummary,
  containsSensitiveIdentityNumber,
  validatePayoutRequest,
} from './ledger';
import type { LedgerEntry, PayoutRequest } from './types';

test('calculateRevenueSplit applies 10% fee to viewer_tip and 15% to channel_pass', () => {
  const tip = calculateRevenueSplit('viewer_tip', 1000);
  assert.equal(tip.platformFeeBdt, 100);
  assert.equal(tip.netCreatorBdt, 900);

  const pass = calculateRevenueSplit('channel_pass', 200);
  assert.equal(pass.platformFeeBdt, 30);
  assert.equal(pass.netCreatorBdt, 170);
});

test('computeWalletSummary separates available, pending_settlement, and reserved payouts', () => {
  const entries: LedgerEntry[] = [
    {
      id: 'l1',
      creatorUid: 'c1',
      entryType: 'viewer_tip',
      grossBdt: 2000,
      platformFeeBdt: 200,
      netCreatorBdt: 1800,
      currency: 'BDT',
      status: 'available',
      referenceId: 'v1',
      note: 'ok',
      createdAt: '2026-12-28T00:00:00.000Z',
    },
    {
      id: 'l2',
      creatorUid: 'c1',
      entryType: 'channel_pass',
      grossBdt: 500,
      platformFeeBdt: 75,
      netCreatorBdt: 425,
      currency: 'BDT',
      status: 'pending_settlement',
      referenceId: 'v2',
      note: 'pending',
      createdAt: '2026-12-28T00:00:00.000Z',
    },
  ];
  const payouts: PayoutRequest[] = [
    {
      id: 'p1',
      creatorUid: 'c1',
      amountBdt: 600,
      channel: 'bkash_manual',
      maskedAccountRef: 'bKash ***814',
      status: 'pending_review',
      reviewerNote: '',
      reviewedBy: '',
      createdAt: '2026-12-29T00:00:00.000Z',
      updatedAt: '2026-12-29T00:00:00.000Z',
    },
  ];

  const summary = computeWalletSummary(entries, payouts);
  assert.equal(summary.availableBdt, 1800);
  assert.equal(summary.pendingSettlementBdt, 425);
  assert.equal(summary.withdrawableBdt, 1200);
});

test('containsSensitiveIdentityNumber blocks 10+ digit NID or phone numbers', () => {
  assert.equal(containsSensitiveIdentityNumber('01711223344'), true);
  assert.equal(containsSensitiveIdentityNumber('19901234567890123'), true);
  assert.equal(containsSensitiveIdentityNumber('bKash ***814'), false);
});

test('validatePayoutRequest enforces approved KYC, BDT 500 min, and masked refs', () => {
  assert.equal(
    validatePayoutRequest({
      amountBdt: 600,
      withdrawableBdt: 1000,
      kycProfile: { status: 'pending' },
      channel: 'bkash_manual',
      maskedAccountRef: 'bKash ***814',
    }).ok,
    false,
  );

  assert.equal(
    validatePayoutRequest({
      amountBdt: 400,
      withdrawableBdt: 1000,
      kycProfile: { status: 'approved' },
      channel: 'bkash_manual',
      maskedAccountRef: 'bKash ***814',
    }).ok,
    false,
  );

  assert.equal(
    validatePayoutRequest({
      amountBdt: 600,
      withdrawableBdt: 1000,
      kycProfile: { status: 'approved' },
      channel: 'bkash_manual',
      maskedAccountRef: '01711223344',
    }).ok,
    false,
  );

  assert.equal(
    validatePayoutRequest({
      amountBdt: 600,
      withdrawableBdt: 1000,
      kycProfile: { status: 'approved' },
      channel: 'bkash_manual',
      maskedAccountRef: 'bKash ***814',
    }).ok,
    true,
  );
});
