export type SoundPresetId =
  | 'standard'
  | 'nexora_hd'
  | 'extra_bass'
  | 'vocal_studio'
  | 'live_concert';

export type EqBandConfig = {
  id: 'sub' | 'warmth' | 'mid' | 'presence' | 'air';
  frequencyHz: number;
  type: 'lowshelf' | 'peaking' | 'highshelf';
  q: number;
  label: string;
  labelBn: string;
};

export const EQ_BANDS: readonly EqBandConfig[] = [
  { id: 'sub', frequencyHz: 60, type: 'lowshelf', q: 0.7, label: '60 Hz', labelBn: '60 Hz' },
  { id: 'warmth', frequencyHz: 230, type: 'peaking', q: 1.1, label: '230 Hz', labelBn: '230 Hz' },
  { id: 'mid', frequencyHz: 910, type: 'peaking', q: 1.1, label: '910 Hz', labelBn: '910 Hz' },
  { id: 'presence', frequencyHz: 3600, type: 'peaking', q: 1.2, label: '3.6 kHz', labelBn: '3.6 kHz' },
  { id: 'air', frequencyHz: 12000, type: 'highshelf', q: 0.7, label: '12 kHz', labelBn: '12 kHz' },
] as const;

export type EqTuple = [number, number, number, number, number];

export interface NexoraSoundSettings {
  enabled: boolean;
  preset: SoundPresetId;
  eqBands: EqTuple;
  clearBass: number; // 0..10
  clarity: number; // 0..10
  stereoWidth: number; // 0..10
  loudnessNormalize: boolean;
}

export interface SoundPresetDefinition {
  id: SoundPresetId;
  name: string;
  nameBn: string;
  description: string;
  descriptionBn: string;
  eqBands: EqTuple;
  clearBass: number;
  clarity: number;
  stereoWidth: number;
  loudnessNormalize: boolean;
}

export const SOUND_PRESETS: readonly SoundPresetDefinition[] = [
  {
    id: 'standard',
    name: 'Standard',
    nameBn: 'স্ট্যান্ডার্ড',
    description: 'Original flat playback',
    descriptionBn: 'আসল সাধারণ সাউন্ড',
    eqBands: [0, 0, 0, 0, 0],
    clearBass: 0,
    clarity: 0,
    stereoWidth: 0,
    loudnessNormalize: false,
  },
  {
    id: 'nexora_hd',
    name: 'NEXORA Sound HD',
    nameBn: 'NEXORA Sound HD',
    description: 'Balanced studio punch, crisp vocals & airy highs',
    descriptionBn: 'ব্যালেন্সড বেস, স্পষ্ট ভোকাল ও ক্রিস্প হাই-ডিটেইল',
    eqBands: [2.5, 0.5, 0, 2.0, 3.5],
    clearBass: 4,
    clarity: 6,
    stereoWidth: 4,
    loudnessNormalize: true,
  },
  {
    id: 'extra_bass',
    name: 'Extra Bass',
    nameBn: 'এক্সট্রা বেস',
    description: 'Deep tight low-end with clean vocal separation',
    descriptionBn: 'গভীর ও পরিষ্কার বেস পাঞ্চ',
    eqBands: [4.5, 1.5, -0.5, 1.0, 2.0],
    clearBass: 8,
    clarity: 3,
    stereoWidth: 3,
    loudnessNormalize: true,
  },
  {
    id: 'vocal_studio',
    name: 'Vocal Studio',
    nameBn: 'ভোকাল স্টুডিও',
    description: 'Forward singing & dialogue clarity',
    descriptionBn: 'গান ও ডায়লগের কথা আরও স্পষ্ট',
    eqBands: [-1.5, 0.5, 2.5, 4.0, 2.0],
    clearBass: 1,
    clarity: 7,
    stereoWidth: 2,
    loudnessNormalize: true,
  },
  {
    id: 'live_concert',
    name: 'Live Concert',
    nameBn: 'লাইভ কনসার্ট',
    description: 'Expansive stereo stage and crisp room shimmer',
    descriptionBn: 'বড় স্টেজের মতো ওয়াইড স্টেরিও সাউন্ড',
    eqBands: [3.0, -0.5, 0.5, 2.5, 4.0],
    clearBass: 5,
    clarity: 5,
    stereoWidth: 8,
    loudnessNormalize: true,
  },
] as const;

export const MIN_EQ_DB = -12;
export const MAX_EQ_DB = 12;
export const MIN_LEVEL = 0;
export const MAX_LEVEL = 10;

export const SOUND_STORAGE_KEY = 'nexora_sound_hd_v1';

export function clampEqGain(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(MIN_EQ_DB, Math.min(MAX_EQ_DB, Math.round(value * 2) / 2));
}

export function clampLevel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.round(value)));
}

export function getPresetById(id: SoundPresetId): SoundPresetDefinition {
  return SOUND_PRESETS.find((p) => p.id === id) ?? SOUND_PRESETS[0];
}

export function createDefaultSoundSettings(): NexoraSoundSettings {
  const hd = getPresetById('nexora_hd');
  return {
    enabled: false,
    preset: hd.id,
    eqBands: [...hd.eqBands] as EqTuple,
    clearBass: hd.clearBass,
    clarity: hd.clarity,
    stereoWidth: hd.stereoWidth,
    loudnessNormalize: hd.loudnessNormalize,
  };
}

export function applySoundPreset(presetId: SoundPresetId): NexoraSoundSettings {
  const preset = getPresetById(presetId);
  return {
    enabled: preset.id !== 'standard',
    preset: preset.id,
    eqBands: [...preset.eqBands] as EqTuple,
    clearBass: preset.clearBass,
    clarity: preset.clarity,
    stereoWidth: preset.stereoWidth,
    loudnessNormalize: preset.loudnessNormalize,
  };
}

/**
 * Computes effective per-band BiquadFilterNode gains in dB, combining the 5-band
 * EQ with Clear Bass and Air/Clarity enhancements safely clamped to [-12, +12] dB.
 */
export function computeFilterGains(settings: NexoraSoundSettings): EqTuple {
  if (!settings.enabled || settings.preset === 'standard' && isFlat(settings)) {
    return [0, 0, 0, 0, 0];
  }
  const [b0, b1, b2, b3, b4] = settings.eqBands;
  const bass = clampLevel(settings.clearBass);
  const clarity = clampLevel(settings.clarity);

  return [
    clampEqGain(b0 + bass * 0.55),
    clampEqGain(b1 + bass * 0.12),
    clampEqGain(b2),
    clampEqGain(b3 + clarity * 0.35),
    clampEqGain(b4 + clarity * 0.55),
  ];
}

export function isFlat(settings: NexoraSoundSettings): boolean {
  return (
    settings.eqBands.every((g) => Math.abs(g) < 0.01) &&
    settings.clearBass === 0 &&
    settings.clarity === 0 &&
    settings.stereoWidth === 0 &&
    !settings.loudnessNormalize
  );
}

export interface CompressorParams {
  threshold: number;
  knee: number;
  ratio: number;
  attack: number;
  release: number;
  makeupGain: number;
}

/**
 * Computes DynamicsCompressorNode settings acting as a transparent mastering
 * loudness leveler and peak limiter when enabled.
 */
export function computeCompressorParams(settings: NexoraSoundSettings): CompressorParams {
  const effectiveGains = computeFilterGains(settings);
  const peakBoostDb = Math.max(0, ...effectiveGains);
  // Headroom attenuation avoids digital clipping when EQ/Clear Bass boost is high.
  const headroomDb = -Math.min(4.5, peakBoostDb * 0.32);

  if (!settings.enabled) {
    return {
      threshold: 0,
      knee: 0,
      ratio: 1,
      attack: 0.01,
      release: 0.15,
      makeupGain: 1,
    };
  }

  if (!settings.loudnessNormalize) {
    return {
      threshold: -2,
      knee: 6,
      ratio: 12,
      attack: 0.004,
      release: 0.12,
      makeupGain: dbToLinear(headroomDb),
    };
  }

  return {
    threshold: -16,
    knee: 18,
    ratio: 3.2,
    attack: 0.008,
    release: 0.16,
    makeupGain: dbToLinear(1.8 + headroomDb * 0.6),
  };
}

export function dbToLinear(db: number): number {
  return Number(Math.pow(10, db / 20).toFixed(4));
}

export interface StereoMatrixGains {
  midGain: number;
  sideGain: number;
  compensationGain: number;
}

/**
 * Computes Mid-Side stereo widening matrix coefficients.
 * width=0 => exact passthrough (midGain=1, sideGain=1).
 * width=10 => gentle spacious stage (sideGain=1.65) with balanced loudness trim.
 */
export function computeStereoMatrixGains(settings: NexoraSoundSettings): StereoMatrixGains {
  if (!settings.enabled) {
    return { midGain: 1, sideGain: 1, compensationGain: 1 };
  }
  const w = clampLevel(settings.stereoWidth) / MAX_LEVEL;
  const sideGain = Number((1 + w * 0.65).toFixed(3));
  // Slight overall trim prevents boosted side energy from clipping stereo bus.
  const compensationGain = Number((1 / (1 + w * 0.12)).toFixed(3));
  return {
    midGain: 1,
    sideGain,
    compensationGain,
  };
}

export function sanitizeSoundSettings(raw: unknown): NexoraSoundSettings {
  const fallback = createDefaultSoundSettings();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const validPresetIds = new Set<SoundPresetId>(SOUND_PRESETS.map((p) => p.id));
  const preset: SoundPresetId =
    typeof obj.preset === 'string' && validPresetIds.has(obj.preset as SoundPresetId)
      ? (obj.preset as SoundPresetId)
      : fallback.preset;

  const rawBands = Array.isArray(obj.eqBands) ? obj.eqBands : [];
  const eqBands: EqTuple = [
    clampEqGain(typeof rawBands[0] === 'number' ? rawBands[0] : fallback.eqBands[0]),
    clampEqGain(typeof rawBands[1] === 'number' ? rawBands[1] : fallback.eqBands[1]),
    clampEqGain(typeof rawBands[2] === 'number' ? rawBands[2] : fallback.eqBands[2]),
    clampEqGain(typeof rawBands[3] === 'number' ? rawBands[3] : fallback.eqBands[3]),
    clampEqGain(typeof rawBands[4] === 'number' ? rawBands[4] : fallback.eqBands[4]),
  ];

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    preset,
    eqBands,
    clearBass: clampLevel(typeof obj.clearBass === 'number' ? obj.clearBass : fallback.clearBass),
    clarity: clampLevel(typeof obj.clarity === 'number' ? obj.clarity : fallback.clarity),
    stereoWidth: clampLevel(typeof obj.stereoWidth === 'number' ? obj.stereoWidth : fallback.stereoWidth),
    loudnessNormalize:
      typeof obj.loudnessNormalize === 'boolean' ? obj.loudnessNormalize : fallback.loudnessNormalize,
  };
}
