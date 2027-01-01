import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySoundPreset,
  clampEqGain,
  clampLevel,
  computeCompressorParams,
  computeFilterGains,
  computeStereoMatrixGains,
  createDefaultSoundSettings,
  sanitizeSoundSettings,
  SOUND_PRESETS,
} from './soundEngine';

test('clampEqGain bounds gains safely between -12 and +12 dB', () => {
  assert.equal(clampEqGain(25), 12);
  assert.equal(clampEqGain(-25), -12);
  assert.equal(clampEqGain(3.26), 3.5);
  assert.equal(clampEqGain(Number.NaN), 0);
  assert.equal(clampEqGain(Number.POSITIVE_INFINITY), 0);
});

test('clampLevel bounds enhancement sliders between 0 and 10', () => {
  assert.equal(clampLevel(-3), 0);
  assert.equal(clampLevel(14), 10);
  assert.equal(clampLevel(4.7), 5);
  assert.equal(clampLevel(Number.NaN), 0);
});

test('applySoundPreset returns independent cloned settings for all presets', () => {
  for (const preset of SOUND_PRESETS) {
    const applied = applySoundPreset(preset.id);
    assert.equal(applied.preset, preset.id);
    assert.equal(applied.enabled, preset.id !== 'standard');
    assert.deepEqual(applied.eqBands, preset.eqBands);
    assert.equal(applied.clearBass, preset.clearBass);
    assert.equal(applied.clarity, preset.clarity);
    assert.equal(applied.stereoWidth, preset.stereoWidth);
    // Mutating returned array must not mutate preset definition
    applied.eqBands[0] = 99;
    assert.notEqual(preset.eqBands[0], 99);
  }
});

test('computeFilterGains outputs flat zero gains when disabled', () => {
  const s = createDefaultSoundSettings();
  s.enabled = false;
  assert.deepEqual(computeFilterGains(s), [0, 0, 0, 0, 0]);
});

test('computeFilterGains adds Clear Bass and Clarity safely clamped to +12 dB', () => {
  const hd = applySoundPreset('nexora_hd');
  const gains = computeFilterGains(hd);
  assert.ok(gains[0] > hd.eqBands[0], 'Clear Bass should boost 60Hz sub-bass');
  assert.ok(gains[3] > hd.eqBands[3], 'Clarity should boost 3.6kHz presence');
  assert.ok(gains[4] > hd.eqBands[4], 'Clarity should boost 12kHz air shelf');

  const extreme = {
    ...hd,
    eqBands: [12, 12, 0, 12, 12] as [number, number, number, number, number],
    clearBass: 10,
    clarity: 10,
  };
  for (const g of computeFilterGains(extreme)) {
    assert.ok(g <= 12 && g >= -12);
  }
});

test('computeCompressorParams returns transparent bypass when disabled and safe limiter when enabled', () => {
  const off = createDefaultSoundSettings();
  const offParams = computeCompressorParams(off);
  assert.equal(offParams.ratio, 1);
  assert.equal(offParams.makeupGain, 1);

  const on = applySoundPreset('extra_bass');
  const onParams = computeCompressorParams(on);
  assert.ok(onParams.ratio >= 2 && onParams.ratio <= 4);
  assert.ok(onParams.threshold < 0);
  assert.ok(onParams.makeupGain > 0.5 && onParams.makeupGain <= 1.3);

  const noNorm = { ...on, loudnessNormalize: false };
  const limiterParams = computeCompressorParams(noNorm);
  assert.ok(limiterParams.ratio >= 10, 'Peak limiter remains engaged to avoid clipping');
  assert.ok(limiterParams.makeupGain <= 1);
});

test('computeStereoMatrixGains preserves stereo when disabled or width is 0, widens smoothly at max', () => {
  const std = applySoundPreset('standard');
  assert.deepEqual(computeStereoMatrixGains(std), {
    midGain: 1,
    sideGain: 1,
    compensationGain: 1,
  });

  const concert = applySoundPreset('live_concert');
  const widened = computeStereoMatrixGains(concert);
  assert.equal(widened.midGain, 1);
  assert.ok(widened.sideGain > 1.3 && widened.sideGain <= 1.65);
  assert.ok(widened.compensationGain < 1 && widened.compensationGain > 0.8);
});

test('sanitizeSoundSettings safely normalizes invalid or partial stored objects', () => {
  const sanitized = sanitizeSoundSettings({
    enabled: true,
    preset: 'unknown_preset',
    eqBands: [40, -30, 'bad', 2.4, 5],
    clearBass: 99,
    clarity: -2,
    stereoWidth: 6.2,
    loudnessNormalize: 'yes',
  });

  assert.equal(sanitized.enabled, true);
  assert.equal(sanitized.preset, 'nexora_hd');
  assert.deepEqual(sanitized.eqBands, [12, -12, 0, 2.5, 5]);
  assert.equal(sanitized.clearBass, 10);
  assert.equal(sanitized.clarity, 0);
  assert.equal(sanitized.stereoWidth, 6);
  assert.equal(sanitized.loudnessNormalize, true);

  assert.deepEqual(sanitizeSoundSettings(null), createDefaultSoundSettings());
});
