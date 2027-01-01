import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canRoleAccessCeoDashboard,
  getCeoPath,
  getChannelPath,
  getPublicPath,
  getStudioPath,
  isCeoPath,
  isPublicNavRouteAllowed,
  isStudioPath,
  parseAppRoute,
} from './routing';

test('parseAppRoute separates public, channel owner studio, and private CEO surfaces', () => {
  assert.deepEqual(parseAppRoute('/'), {
    surface: 'public',
    publicRoute: 'home',
    normalizedPath: '/',
  });
  assert.deepEqual(parseAppRoute('/about'), {
    surface: 'public',
    publicRoute: 'about',
    normalizedPath: '/about',
  });
  assert.deepEqual(parseAppRoute('/explore/'), {
    surface: 'public',
    publicRoute: 'explore',
    normalizedPath: '/explore',
  });
  assert.deepEqual(parseAppRoute('/@shreysinghal'), {
    surface: 'public',
    publicRoute: 'channel',
    channelHandle: 'shreysinghal',
    normalizedPath: '/@shreysinghal',
  });
  assert.deepEqual(parseAppRoute('/channel/creator_nexora_media'), {
    surface: 'public',
    publicRoute: 'channel',
    channelHandle: 'creator_nexora_media',
    normalizedPath: '/channel/creator_nexora_media',
  });
  assert.deepEqual(parseAppRoute('/creator?tab=upload'), {
    surface: 'studio',
    studioSection: 'dashboard',
    normalizedPath: '/studio',
  });
  assert.deepEqual(parseAppRoute('/studio/content'), {
    surface: 'studio',
    studioSection: 'content',
    normalizedPath: '/studio/content',
  });
  assert.deepEqual(parseAppRoute('/studio/customisation'), {
    surface: 'studio',
    studioSection: 'customisation',
    normalizedPath: '/studio/customisation',
  });
  assert.deepEqual(parseAppRoute('/account'), {
    surface: 'public',
    publicRoute: 'account',
    normalizedPath: '/account',
  });
  assert.deepEqual(parseAppRoute('/ceo'), {
    surface: 'ceo',
    ceoSection: 'overview',
    normalizedPath: '/ceo',
  });
  assert.deepEqual(parseAppRoute('/ceo/complaints/'), {
    surface: 'ceo',
    ceoSection: 'complaints',
    normalizedPath: '/ceo/complaints',
  });
  assert.deepEqual(parseAppRoute('/ceo/unknown-subpage'), {
    surface: 'ceo',
    ceoSection: 'overview',
    normalizedPath: '/ceo',
  });
});

test('isCeoPath, isStudioPath, and isPublicNavRouteAllowed maintain strict surface isolation', () => {
  assert.equal(isCeoPath('/ceo'), true);
  assert.equal(isCeoPath('/ceo/settings'), true);
  assert.equal(isCeoPath('/ceos'), false);
  assert.equal(isCeoPath('/music'), false);

  assert.equal(isStudioPath('/studio'), true);
  assert.equal(isStudioPath('/studio/earn'), true);
  assert.equal(isStudioPath('/creator'), true);
  assert.equal(isStudioPath('/explore'), false);

  assert.equal(isPublicNavRouteAllowed('/ceo'), false);
  assert.equal(isPublicNavRouteAllowed('ceo'), false);
  assert.equal(isPublicNavRouteAllowed('admin'), false);
  assert.equal(isPublicNavRouteAllowed('/explore'), true);
  assert.equal(isPublicNavRouteAllowed('/studio'), true);
  assert.equal(getPublicPath('home'), '/');
  assert.equal(getChannelPath('@MyChannel'), '/@mychannel');
  assert.equal(getStudioPath('content'), '/studio/content');
  assert.equal(getCeoPath('admins'), '/ceo/admins');
});

test('parseAppRoute supports /watch/:id and /shorts/:id without breaking CEO isolation', () => {
  assert.deepEqual(parseAppRoute('/watch/vid_dhaka_broadcast_01'), {
    surface: 'public',
    publicRoute: 'watch',
    mediaId: 'vid_dhaka_broadcast_01',
    normalizedPath: '/watch/vid_dhaka_broadcast_01',
  });
  assert.deepEqual(parseAppRoute('/shorts'), {
    surface: 'public',
    publicRoute: 'shorts',
    normalizedPath: '/shorts',
  });
  assert.deepEqual(parseAppRoute('/shorts/short_acoustic_01/'), {
    surface: 'public',
    publicRoute: 'shorts',
    mediaId: 'short_acoustic_01',
    normalizedPath: '/shorts/short_acoustic_01',
  });
  assert.equal(getPublicPath('watch', 'vid_01'), '/watch/vid_01');
  assert.equal(getPublicPath('shorts', 'sh_01'), '/shorts/sh_01');
  assert.equal(getPublicPath('shorts'), '/shorts');
});

test('canRoleAccessCeoDashboard strictly requires ceo role AND verified 2FA', () => {
  assert.equal(canRoleAccessCeoDashboard('viewer', true), false);
  assert.equal(canRoleAccessCeoDashboard('creator', true), false);
  assert.equal(canRoleAccessCeoDashboard('admin', true), false);
  assert.equal(canRoleAccessCeoDashboard('ceo', false), false);
  assert.equal(canRoleAccessCeoDashboard('ceo', true), true);
});
