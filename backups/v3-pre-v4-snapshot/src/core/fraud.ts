import type { FraudStatus, ViewEvent } from './types';

export interface ViewSignalInput {
  watchSeconds: number;
  recentViewerViewsInHour: number;
  recentIpViewsInHour: number;
  hasValidUaHash: boolean;
}

export interface FraudEvaluation {
  riskScore: number;
  fraudStatus: Extract<FraudStatus, 'clean' | 'flagged_review'>;
  reasons: string[];
  eligibleForRevenue: boolean;
}

export const MIN_WATCH_SECONDS = 15;
export const MAX_VIEWER_HOURLY_VIEWS = 5;
export const MAX_IP_HOURLY_VIEWS = 12;

export function evaluateViewRisk(input: ViewSignalInput): FraudEvaluation {
  const reasons: string[] = [];
  let riskScore = 0;

  if (!Number.isFinite(input.watchSeconds) || input.watchSeconds < MIN_WATCH_SECONDS) {
    riskScore += 45;
    reasons.push(`watch_under_${MIN_WATCH_SECONDS}s`);
  }

  if (input.recentViewerViewsInHour >= MAX_VIEWER_HOURLY_VIEWS) {
    riskScore += 35;
    reasons.push('viewer_hourly_velocity_exceeded');
  }

  if (input.recentIpViewsInHour >= MAX_IP_HOURLY_VIEWS) {
    riskScore += 40;
    reasons.push('same_ip_hourly_velocity_exceeded');
  }

  if (!input.hasValidUaHash) {
    riskScore += 20;
    reasons.push('missing_user_agent_fingerprint');
  }

  const boundedScore = Math.min(100, riskScore);
  const flagged = boundedScore >= 35;

  return {
    riskScore: boundedScore,
    fraudStatus: flagged ? 'flagged_review' : 'clean',
    reasons,
    eligibleForRevenue: !flagged,
  };
}

export function isRevenueEligibleView(view: Pick<ViewEvent, 'fraudStatus' | 'watchSeconds'>): boolean {
  if (view.watchSeconds < MIN_WATCH_SECONDS) {
    return false;
  }
  return view.fraudStatus === 'clean' || view.fraudStatus === 'cleared';
}

export function summarizeViewQuality(views: ReadonlyArray<Pick<ViewEvent, 'fraudStatus' | 'watchSeconds'>>) {
  let cleanCount = 0;
  let flaggedCount = 0;
  let confirmedFraudCount = 0;
  let clearedCount = 0;
  let revenueEligibleCount = 0;

  for (const v of views) {
    if (v.fraudStatus === 'clean') cleanCount += 1;
    else if (v.fraudStatus === 'flagged_review') flaggedCount += 1;
    else if (v.fraudStatus === 'confirmed_fraud') confirmedFraudCount += 1;
    else if (v.fraudStatus === 'cleared') clearedCount += 1;

    if (isRevenueEligibleView(v)) {
      revenueEligibleCount += 1;
    }
  }

  return {
    totalViews: views.length,
    cleanCount,
    flaggedCount,
    confirmedFraudCount,
    clearedCount,
    revenueEligibleCount,
  };
}
