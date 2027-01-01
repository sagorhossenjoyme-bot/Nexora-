import assert from 'node:assert/strict';
import test from 'node:test';
import { slugifyChannelHandle, validateChannelInput } from './channel';

test('slugifyChannelHandle normalizes names into clean handles', () => {
  assert.equal(slugifyChannelHandle('Dhaka Media Lab'), 'dhakamedialab');
  assert.equal(slugifyChannelHandle('  @Nexora_Studio.26  '), 'nexora_studio.26');
  assert.equal(slugifyChannelHandle('---'), '');
});

test('validateChannelInput enforces name and handle bounds', () => {
  assert.equal(validateChannelInput({ name: 'A', handle: 'abc' }).ok, false);
  assert.equal(validateChannelInput({ name: 'Valid Name', handle: 'ab' }).ok, false);
  const ok = validateChannelInput({
    name: '  Sagor Films  ',
    handle: '@SagorFilmsBD',
    bio: 'Independent cinema from Dhaka.',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.name, 'Sagor Films');
    assert.equal(ok.handle, 'sagorfilmsbd');
    assert.equal(ok.bio, 'Independent cinema from Dhaka.');
  }
});
