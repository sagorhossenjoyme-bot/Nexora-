import { isValidVastTagUrl } from './rights.ts';
import type { ChannelAdTagStatus } from './types.ts';

export type EffectiveAdTagSource = 'creator_channel' | 'platform_default' | 'none';

export function validateCreatorVastTagInput(
  rawUrl: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, url: '' };
  }
  if (trimmed.length > 1000) {
    return { ok: false, error: 'Ad tag URL is too long (maximum 1000 characters).' };
  }
  if (!isValidVastTagUrl(trimmed)) {
    return {
      ok: false,
      error: 'Custom GAM/VAST tag must be a valid public HTTPS URL (no HTTP, localhost, or private IP).',
    };
  }
  return { ok: true, url: trimmed };
}

export function resolveEffectiveAdTag(input: {
  allowCreatorCustomAdTags: boolean;
  creatorAdTagUrl?: string;
  creatorAdTagStatus?: ChannelAdTagStatus;
  hasPlatformDefaultTag: boolean;
}): {
  source: EffectiveAdTagSource;
  active: boolean;
  note: string;
} {
  const cleanCreatorUrl = (input.creatorAdTagUrl ?? '').trim();
  if (
    input.allowCreatorCustomAdTags &&
    cleanCreatorUrl &&
    input.creatorAdTagStatus === 'approved' &&
    isValidVastTagUrl(cleanCreatorUrl)
  ) {
    return {
      source: 'creator_channel',
      active: true,
      note: 'Using CEO-approved custom channel VAST/GAM ad tag.',
    };
  }

  if (input.hasPlatformDefaultTag) {
    return {
      source: 'platform_default',
      active: true,
      note: 'Using platform default GAM_VIDEO_AD_TAG configured by CEO.',
    };
  }

  return {
    source: 'none',
    active: false,
    note:
      cleanCreatorUrl && input.creatorAdTagStatus === 'pending_review'
        ? 'Channel ad tag submitted and awaiting CEO approval.'
        : 'No approved channel tag or platform default GAM_VIDEO_AD_TAG active.',
  };
}
