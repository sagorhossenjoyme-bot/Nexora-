import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateViewRisk, isRevenueEligibleView, summarizeViewQuality } from './fraud';

test('clean view over 15s with normal velocity passes', () => {
  const result = evaluateViewRisk({
    watchSeconds: 60,
    recentViewerViewsInHour: 1,
    recentIpViewsInHour: 2,
    hasValidUaHash: true,
  });
  assert.equal(result.fraudStatus, 'clean');
  assert.equal(result.eligibleForRevenue, true);
  assert.equal(result.riskScore, 0);
});

test('watch under 15s is flagged for human review and excluded from revenue', () => {
  const result = evaluateViewRisk({
    watchSeconds: 8,
    recentViewerViewsInHour: 0,
    recentIpViewsInHour: 0,
    hasValidUaHash: true,
  });
  assert.equal(result.fraudStatus, 'flagged_review');
  assert.equal(result.eligibleForRevenue, false);
  assert.ok(result.reasons.includes('watch_under_15s'));
});

test('excessive same-IP velocity flags view', () => {
  const result = evaluateViewRisk({
    watchSeconds: 40,
    recentViewerViewsInHour: 1,
    recentIpViewsInHour: 12,
    hasValidUaHash: true,
  });
  assert.equal(result.fraudStatus, 'flagged_review');
  assert.ok(result.reasons.includes('same_ip_hourly_velocity_exceeded'));
});

test('isRevenueEligibleView excludes flagged and confirmed_fraud views', () => {
  assert.equal(isRevenueEligibleView({ fraudStatus: 'clean', watchSeconds: 20 }), true);
  assert.equal(isRevenueEligibleView({ fraudStatus: 'cleared', watchSeconds: 20 }), true);
  assert.equal(isRevenueEligibleView({ fraudStatus: 'flagged_review', watchSeconds: 90 }), false);
  assert.equal(isRevenueEligibleView({ fraudStatus: 'confirmed_fraud', watchSeconds: 90 }), false);
  assert.equal(isRevenueEligibleView({ fraudStatus: 'clean', watchSeconds: 5 }), false);
});

test('summarizeViewQuality counts each status accurately', () => {
  const summary = summarizeViewQuality([
    { fraudStatus: 'clean', watchSeconds: 45 },
    { fraudStatus: 'flagged_review', watchSeconds: 5 },
    { fraudStatus: 'cleared', watchSeconds: 30 },
    { fraudStatus: 'confirmed_fraud', watchSeconds: 40 },
  ]);
  assert.equal(summary.totalViews, 4);
  assert.equal(summary.revenueEligibleCount, 2);
  assert.equal(summary.flaggedCount, 1);
  assert.equal(summary.confirmedFraudCount, 1);
});
