import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveEffectiveAdTag, validateCreatorVastTagInput } from './ads.ts';

test('validateCreatorVastTagInput accepts blank or valid public HTTPS tag and rejects unsafe URLs', () => {
  assert.deepEqual(validateCreatorVastTagInput('   '), { ok: true, url: '' });

  const ok = validateCreatorVastTagInput('https://pubads.g.doubleclick.net/gampad/ads?sz=640x480');
  assert.equal(ok.ok, true);

  assert.equal(validateCreatorVastTagInput('http://pubads.g.doubleclick.net/gampad/ads').ok, false);
  assert.equal(validateCreatorVastTagInput('https://localhost:3000/ad.xml').ok, false);
  assert.equal(validateCreatorVastTagInput('https://192.168.1.5/ad.xml').ok, false);
});

test('resolveEffectiveAdTag enforces CEO approval and global allow toggle', () => {
  const validUrl = 'https://pubads.g.doubleclick.net/gampad/ads?sz=640x480';

  // Pending review must NOT override platform default
  const pending = resolveEffectiveAdTag({
    allowCreatorCustomAdTags: true,
    creatorAdTagUrl: validUrl,
    creatorAdTagStatus: 'pending_review',
    hasPlatformDefaultTag: true,
  });
  assert.equal(pending.source, 'platform_default');

  // Approved creator tag takes priority when CEO allows custom tags
  const approved = resolveEffectiveAdTag({
    allowCreatorCustomAdTags: true,
    creatorAdTagUrl: validUrl,
    creatorAdTagStatus: 'approved',
    hasPlatformDefaultTag: true,
  });
  assert.equal(approved.source, 'creator_channel');

  // CEO disabling custom tags falls back to platform default
  const disabled = resolveEffectiveAdTag({
    allowCreatorCustomAdTags: false,
    creatorAdTagUrl: validUrl,
    creatorAdTagStatus: 'approved',
    hasPlatformDefaultTag: true,
  });
  assert.equal(disabled.source, 'platform_default');

  // Nothing approved and no platform default
  const none = resolveEffectiveAdTag({
    allowCreatorCustomAdTags: true,
    creatorAdTagUrl: validUrl,
    creatorAdTagStatus: 'pending_review',
    hasPlatformDefaultTag: false,
  });
  assert.equal(none.source, 'none');
  assert.equal(none.active, false);
});
