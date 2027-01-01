import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatCompactCount,
  formatDuration,
  resolveBaseSubscriberCount,
  stepShortIndex,
  toggleIdInList,
  validateCommentText,
} from './engagement';

test('formatDuration formats seconds, minutes, and hours cleanly', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(45), '0:45');
  assert.equal(formatDuration(125), '2:05');
  assert.equal(formatDuration(3661), '1:01:01');
  assert.equal(formatDuration(-5), '0:00');
});

test('formatCompactCount formats counts for viewer stats', () => {
  assert.equal(formatCompactCount(0), '0');
  assert.equal(formatCompactCount(950), '950');
  assert.equal(formatCompactCount(1420), '1.4K');
  assert.equal(formatCompactCount(12500), '13K');
  assert.equal(formatCompactCount(2500000), '2.5M');
});

test('toggleIdInList adds and removes IDs immutably', () => {
  const initial = ['vid_1'];
  const added = toggleIdInList(initial, 'vid_2');
  assert.deepEqual(added, ['vid_1', 'vid_2']);
  assert.deepEqual(initial, ['vid_1']);
  const removed = toggleIdInList(added, 'vid_1');
  assert.deepEqual(removed, ['vid_2']);
});

test('stepShortIndex clamps safely within feed bounds', () => {
  assert.equal(stepShortIndex(0, -1, 4), 0);
  assert.equal(stepShortIndex(0, 1, 4), 1);
  assert.equal(stepShortIndex(3, 1, 4), 3);
  assert.equal(stepShortIndex(2, -1, 4), 1);
  assert.equal(stepShortIndex(0, 1, 0), 0);
});

test('validateCommentText enforces non-empty and max-length rules', () => {
  assert.equal(validateCommentText(' ').ok, false);
  assert.equal(validateCommentText('a').ok, false);
  const valid = validateCommentText('  Awesome session from Dhaka!  ');
  assert.equal(valid.ok, true);
  if (valid.ok) assert.equal(valid.text, 'Awesome session from Dhaka!');
  assert.equal(validateCommentText('x'.repeat(501)).ok, false);
});

test('resolveBaseSubscriberCount is deterministic per creatorUid', () => {
  const a = resolveBaseSubscriberCount('creator_nexora_media');
  const b = resolveBaseSubscriberCount('creator_nexora_media');
  const c = resolveBaseSubscriberCount('creator_shilpo_sound');
  assert.equal(a, b);
  assert.ok(a >= 1200);
  assert.notEqual(a, c);
});
