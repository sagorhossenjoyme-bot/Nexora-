import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applySoundPreset,
  clampEqGain,
  clampLevel,
  computeCompressorParams,
  computeFilterGains,
  computeStereoMatrixGains,
  createDefaultSoundSettings,
  EQ_BANDS,
  type NexoraSoundSettings,
  sanitizeSoundSettings,
  SOUND_STORAGE_KEY,
  type SoundPresetId,
} from '../core/soundEngine';

export type SoundEngineStatus = 'idle' | 'active' | 'bypassed' | 'unsupported' | 'cors_bypass';

interface AudioGraph {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  filters: BiquadFilterNode[];
  midSum: GainNode;
  sideSum: GainNode;
  widthCompGain: GainNode;
  compressor: DynamicsCompressorNode;
  makeupGain: GainNode;
}

const elementGraphs = new WeakMap<HTMLMediaElement, AudioGraph>();

function loadStoredSettings(): NexoraSoundSettings {
  if (typeof window === 'undefined') return createDefaultSoundSettings();
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return createDefaultSoundSettings();
    return sanitizeSoundSettings(JSON.parse(raw));
  } catch {
    return createDefaultSoundSettings();
  }
}

function saveStoredSettings(settings: NexoraSoundSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function canProcessElementWithWebAudio(el: HTMLMediaElement): boolean {
  const src = el.currentSrc || el.getAttribute('src') || '';
  if (!src) return true;
  if (src.startsWith('blob:') || src.startsWith('data:')) return true;
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(src, window.location.origin);
    if (parsed.origin === window.location.origin) return true;
    return el.crossOrigin === 'anonymous';
  } catch {
    return false;
  }
}

function buildAudioGraph(el: HTMLMediaElement): AudioGraph {
  const existing = elementGraphs.get(el);
  if (existing) return existing;

  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API unavailable');
  }

  const ctx = new AudioCtx();
  const source = ctx.createMediaElementSource(el);

  // 5-band mastering EQ chain
  const filters: BiquadFilterNode[] = EQ_BANDS.map((band) => {
    const filter = ctx.createBiquadFilter();
    filter.type = band.type;
    filter.frequency.value = band.frequencyHz;
    filter.Q.value = band.q;
    filter.gain.value = 0;
    return filter;
  });

  let prev: AudioNode = source;
  for (const filter of filters) {
    prev.connect(filter);
    prev = filter;
  }

  // Real Mid-Side stereo widening matrix:
  // Mid = 0.5*(L+R), Side = 0.5*(L-R)
  // L_out = midGain*Mid + sideGain*Side, R_out = midGain*Mid - sideGain*Side
  const splitter = ctx.createChannelSplitter(2);
  const midL = ctx.createGain();
  const midR = ctx.createGain();
  const sideL = ctx.createGain();
  const sideR = ctx.createGain();
  midL.gain.value = 0.5;
  midR.gain.value = 0.5;
  sideL.gain.value = 0.5;
  sideR.gain.value = -0.5;

  const midSum = ctx.createGain();
  const sideSum = ctx.createGain();
  const sideInvert = ctx.createGain();
  midSum.gain.value = 1;
  sideSum.gain.value = 1;
  sideInvert.gain.value = -1;

  const merger = ctx.createChannelMerger(2);

  prev.connect(splitter);
  splitter.connect(midL, 0);
  splitter.connect(midR, 1);
  midL.connect(midSum);
  midR.connect(midSum);

  splitter.connect(sideL, 0);
  splitter.connect(sideR, 1);
  sideL.connect(sideSum);
  sideR.connect(sideSum);

  // L_out -> ch 0
  midSum.connect(merger, 0, 0);
  sideSum.connect(merger, 0, 0);

  // R_out -> ch 1
  midSum.connect(merger, 0, 1);
  sideSum.connect(sideInvert);
  sideInvert.connect(merger, 0, 1);

  const widthCompGain = ctx.createGain();
  widthCompGain.gain.value = 1;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = 0;
  compressor.knee.value = 0;
  compressor.ratio.value = 1;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.15;

  const makeupGain = ctx.createGain();
  makeupGain.gain.value = 1;

  merger.connect(widthCompGain);
  widthCompGain.connect(compressor);
  compressor.connect(makeupGain);
  makeupGain.connect(ctx.destination);

  const graph: AudioGraph = {
    ctx,
    source,
    filters,
    midSum,
    sideSum,
    widthCompGain,
    compressor,
    makeupGain,
  };
  elementGraphs.set(el, graph);
  return graph;
}

function applySettingsToGraph(graph: AudioGraph, settings: NexoraSoundSettings): void {
  const now = graph.ctx.currentTime;
  const tc = 0.03; // Smooth 30ms transition prevents audible clicks/pops

  const gains = computeFilterGains(settings);
  graph.filters.forEach((filter, idx) => {
    filter.gain.setTargetAtTime(gains[idx] ?? 0, now, tc);
  });

  const stereo = computeStereoMatrixGains(settings);
  graph.midSum.gain.setTargetAtTime(stereo.midGain, now, tc);
  graph.sideSum.gain.setTargetAtTime(stereo.sideGain, now, tc);
  graph.widthCompGain.gain.setTargetAtTime(stereo.compensationGain, now, tc);

  const comp = computeCompressorParams(settings);
  graph.compressor.threshold.setTargetAtTime(comp.threshold, now, tc);
  graph.compressor.knee.setTargetAtTime(comp.knee, now, tc);
  graph.compressor.ratio.setTargetAtTime(comp.ratio, now, tc);
  graph.compressor.attack.setTargetAtTime(comp.attack, now, tc);
  graph.compressor.release.setTargetAtTime(comp.release, now, tc);
  graph.makeupGain.gain.setTargetAtTime(comp.makeupGain, now, tc);
}

export function useNexoraSound(videoRef: React.RefObject<HTMLVideoElement | null>, mediaKey?: string) {
  const [settings, setSettings] = useState<NexoraSoundSettings>(loadStoredSettings);
  const [status, setStatus] = useState<SoundEngineStatus>('idle');
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const syncGraph = useCallback(
    (nextSettings: NexoraSoundSettings, allowAttach: boolean) => {
      const el = videoRef.current;
      if (!el) return;

      const existing = elementGraphs.get(el);
      if (!existing && (!nextSettings.enabled || !allowAttach)) {
        setStatus(nextSettings.enabled ? 'bypassed' : 'idle');
        return;
      }

      if (!existing && !canProcessElementWithWebAudio(el)) {
        setStatus('cors_bypass');
        return;
      }

      try {
        const graph = existing ?? buildAudioGraph(el);
        applySettingsToGraph(graph, nextSettings);
        if (nextSettings.enabled && graph.ctx.state === 'suspended') {
          void graph.ctx.resume().catch(() => {});
        }
        setStatus(nextSettings.enabled ? 'active' : 'bypassed');
      } catch {
        setStatus('unsupported');
      }
    },
    [videoRef],
  );

  // Persist settings and update active AudioGraph smoothly
  useEffect(() => {
    saveStoredSettings(settings);
    syncGraph(settings, settings.enabled);
  }, [settings, syncGraph]);

  // Re-evaluate CORS safety whenever the playing media source changes
  useEffect(() => {
    if (!settingsRef.current.enabled) return;
    syncGraph(settingsRef.current, true);
  }, [mediaKey, syncGraph]);

  const resumeIfNeeded = useCallback(() => {
    syncGraph(settingsRef.current, settingsRef.current.enabled);
  }, [syncGraph]);

  const toggleEnabled = useCallback(() => {
    setSettings((prev) => {
      const nextEnabled = !prev.enabled;
      if (nextEnabled && prev.preset === 'standard') {
        return applySoundPreset('nexora_hd');
      }
      return { ...prev, enabled: nextEnabled };
    });
  }, []);

  const selectPreset = useCallback((presetId: SoundPresetId) => {
    setSettings(applySoundPreset(presetId));
  }, []);

  const setEqBand = useCallback((index: number, gainDb: number) => {
    setSettings((prev) => {
      const nextBands = [...prev.eqBands] as NexoraSoundSettings['eqBands'];
      if (index >= 0 && index < 5) {
        nextBands[index] = clampEqGain(gainDb);
      }
      return { ...prev, enabled: true, eqBands: nextBands };
    });
  }, []);

  const setClearBass = useCallback((value: number) => {
    setSettings((prev) => ({ ...prev, enabled: true, clearBass: clampLevel(value) }));
  }, []);

  const setClarity = useCallback((value: number) => {
    setSettings((prev) => ({ ...prev, enabled: true, clarity: clampLevel(value) }));
  }, []);

  const setStereoWidth = useCallback((value: number) => {
    setSettings((prev) => ({ ...prev, enabled: true, stereoWidth: clampLevel(value) }));
  }, []);

  const toggleLoudnessNormalize = useCallback(() => {
    setSettings((prev) => ({ ...prev, enabled: true, loudnessNormalize: !prev.loudnessNormalize }));
  }, []);

  const resetSound = useCallback(() => {
    setSettings(applySoundPreset('nexora_hd'));
  }, []);

  return {
    settings,
    status,
    resumeIfNeeded,
    toggleEnabled,
    selectPreset,
    setEqBand,
    setClearBass,
    setClarity,
    setStereoWidth,
    toggleLoudnessNormalize,
    resetSound,
  };
}
