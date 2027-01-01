import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findExactRightsMatches,
  isValidSha256,
  isValidVastTagUrl,
  validateMusicReleaseInput,
} from './rights';
import type { RightsReference } from './types';

test('isValidSha256 validates 64-char hex hashes', () => {
  assert.equal(isValidSha256('a'.repeat(64)), true);
  assert.equal(isValidSha256('A'.repeat(64)), true);
  assert.equal(isValidSha256('xyz'), false);
});

test('findExactRightsMatches returns exact matching SHA-256 reference only', () => {
  const sampleHash = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
  const registry: RightsReference[] = [
    {
      id: 'ref_1',
      creatorUid: 'c1',
      title: 'Padma Acoustic Master',
      sha256: sampleHash,
      mediaType: 'audio',
      rightsConfirmed: true,
      createdAt: '2026-12-29T00:00:00.000Z',
    },
  ];
  const matches = findExactRightsMatches(sampleHash.toUpperCase(), registry);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, 'ref_1');

  assert.equal(findExactRightsMatches('b'.repeat(64), registry).length, 0);
});

test('validateMusicReleaseInput enforces rightsConfirmed flag', () => {
  assert.equal(
    validateMusicReleaseInput({
      title: 'Meghla Din',
      artistName: 'Shilpo',
      genre: 'Acoustic',
      rightsConfirmed: false,
    }).ok,
    false,
  );
  assert.equal(
    validateMusicReleaseInput({
      title: 'Meghla Din',
      artistName: 'Shilpo',
      genre: 'Acoustic',
      rightsConfirmed: true,
    }).ok,
    true,
  );
});

test('isValidVastTagUrl accepts HTTPS ad tags and blocks localhost or HTTP', () => {
  assert.equal(isValidVastTagUrl('https://pubads.g.doubleclick.net/gampad/ads?sz=640x480'), true);
  assert.equal(isValidVastTagUrl('http://pubads.g.doubleclick.net/gampad/ads'), false);
  assert.equal(isValidVastTagUrl('https://127.0.0.1/ads'), false);
});
