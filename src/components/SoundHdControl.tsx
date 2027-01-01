import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  EQ_BANDS,
  MAX_EQ_DB,
  MAX_LEVEL,
  MIN_EQ_DB,
  MIN_LEVEL,
  type NexoraSoundSettings,
  SOUND_PRESETS,
  type SoundPresetId,
} from '../core/soundEngine';
import type { Lang } from '../core/types';
import type { SoundEngineStatus } from '../lib/useNexoraSound';

interface SoundHdControlProps {
  lang: Lang;
  settings: NexoraSoundSettings;
  status: SoundEngineStatus;
  onToggleEnabled: () => void;
  onSelectPreset: (presetId: SoundPresetId) => void;
  onSetEqBand: (index: number, gainDb: number) => void;
  onSetClearBass: (value: number) => void;
  onSetClarity: (value: number) => void;
  onSetStereoWidth: (value: number) => void;
  onToggleLoudnessNormalize: () => void;
  onReset: () => void;
}

export const SoundHdControl: React.FC<SoundHdControlProps> = ({
  lang,
  settings,
  status,
  onToggleEnabled,
  onSelectPreset,
  onSetEqBand,
  onSetClearBass,
  onSetClarity,
  onSetStereoWidth,
  onToggleLoudnessNormalize,
  onReset,
}) => {
  const [open, setOpen] = useState(false);
  const [showEq, setShowEq] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activePreset = SOUND_PRESETS.find((p) => p.id === settings.preset) ?? SOUND_PRESETS[1];

  const statusNote =
    status === 'cors_bypass'
      ? lang === 'bn'
        ? 'বাহ্যিক স্ট্রিমে সরাসরি অডিও চালু আছে'
        : 'External stream restricts browser DSP — playing direct audio'
      : status === 'unsupported'
        ? lang === 'bn'
          ? 'এই ব্রাউজারে সাউন্ড ইঞ্জিন সমর্থিত নয়'
          : 'Audio DSP unavailable in this browser'
        : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={lang === 'bn' ? 'NEXORA Sound HD সেটিংস' : 'NEXORA Sound HD audio settings'}
        title="NEXORA Sound HD"
        className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
          settings.enabled
            ? 'bg-[#C89F45]/20 text-[#DFB967] border border-[#C89F45]/50 hover:bg-[#C89F45]/30'
            : 'text-slate-100 hover:bg-white/10 border border-transparent'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>HD</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="NEXORA Sound HD"
          className="fixed sm:absolute bottom-14 right-2 sm:right-0 sm:bottom-11 z-40 w-[calc(100vw-1rem)] max-w-[330px] rounded-2xl bg-[#0F1E36]/98 backdrop-blur-md border border-[#243B5E] shadow-2xl text-slate-100 p-4 space-y-3.5"
        >
          {/* Header + Master Toggle */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#C89F45]/20 border border-[#C89F45]/40 text-[#DFB967] flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-wide text-white truncate">NEXORA Sound HD</p>
                <p className="text-[10px] text-slate-400 truncate">
                  {settings.enabled
                    ? lang === 'bn'
                      ? activePreset.nameBn
                      : activePreset.name
                    : lang === 'bn'
                      ? 'সাধারণ প্লেব্যাক'
                      : 'Direct playback'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              onClick={onToggleEnabled}
              className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                settings.enabled ? 'bg-[#C89F45]' : 'bg-white/20'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#0F1E36] shadow transition-transform ${
                  settings.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {statusNote && (
            <p className="text-[10px] leading-snug text-[#DFB967] bg-[#C89F45]/10 border border-[#C89F45]/25 rounded-lg px-2.5 py-1.5">
              {statusNote}
            </p>
          )}

          {/* Presets */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {lang === 'bn' ? 'সাউন্ড প্রিসেট' : 'Sound presets'}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {SOUND_PRESETS.map((preset) => {
                const selected = settings.preset === preset.id && (preset.id === 'standard' ? !settings.enabled : settings.enabled);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-left transition-colors cursor-pointer truncate border ${
                      preset.id === 'nexora_hd' ? 'col-span-2' : ''
                    } ${
                      selected
                        ? 'bg-[#C89F45] text-[#0F1E36] border-[#DFB967] font-semibold'
                        : 'bg-[#162945]/90 text-slate-200 border-white/10 hover:border-[#C89F45]/50 hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? preset.nameBn : preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core DSP Sliders */}
          <div className="space-y-2.5 pt-1">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="nexora-clear-bass" className="text-slate-200 font-medium">
                  {lang === 'bn' ? 'ক্লিয়ার বেস' : 'Clear Bass'}
                </label>
                <span className="font-mono-tabular text-[#DFB967]">+{settings.clearBass}</span>
              </div>
              <input
                id="nexora-clear-bass"
                type="range"
                min={MIN_LEVEL}
                max={MAX_LEVEL}
                step={1}
                value={settings.clearBass}
                onChange={(e) => onSetClearBass(Number(e.target.value))}
                className="w-full h-1.5 accent-[#DFB967] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="nexora-clarity" className="text-slate-200 font-medium">
                  {lang === 'bn' ? 'ভোকাল ও ক্ল্যারিটি' : 'Clarity & Air'}
                </label>
                <span className="font-mono-tabular text-[#DFB967]">+{settings.clarity}</span>
              </div>
              <input
                id="nexora-clarity"
                type="range"
                min={MIN_LEVEL}
                max={MAX_LEVEL}
                step={1}
                value={settings.clarity}
                onChange={(e) => onSetClarity(Number(e.target.value))}
                className="w-full h-1.5 accent-[#DFB967] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="nexora-stereo-width" className="text-slate-200 font-medium">
                  {lang === 'bn' ? 'স্টেরিও ওয়াইডেনিং' : 'Stereo Width'}
                </label>
                <span className="font-mono-tabular text-[#DFB967]">{settings.stereoWidth * 10}%</span>
              </div>
              <input
                id="nexora-stereo-width"
                type="range"
                min={MIN_LEVEL}
                max={MAX_LEVEL}
                step={1}
                value={settings.stereoWidth}
                onChange={(e) => onSetStereoWidth(Number(e.target.value))}
                className="w-full h-1.5 accent-[#DFB967] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label htmlFor="nexora-loudness-btn" className="text-[11px] text-slate-200 font-medium">
                {lang === 'bn' ? 'ডাইনামিক লাউডনেস লিমিটার' : 'Dynamic Loudness'}
              </label>
              <button
                id="nexora-loudness-btn"
                type="button"
                role="switch"
                aria-checked={settings.loudnessNormalize}
                onClick={onToggleLoudnessNormalize}
                className={`relative w-8 h-4 rounded-full transition-colors cursor-pointer shrink-0 ${
                  settings.loudnessNormalize ? 'bg-[#C89F45]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-[#0F1E36] shadow transition-transform ${
                    settings.loudnessNormalize ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Collapsible 5-Band EQ */}
          <div className="border-t border-white/10 pt-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowEq((prev) => !prev)}
                aria-expanded={showEq}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-200 hover:text-[#DFB967] cursor-pointer"
              >
                <span>{lang === 'bn' ? '৫-ব্যান্ড ইকুয়ালাইজার' : '5-Band Equalizer'}</span>
                {showEq ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-[#DFB967] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
              </button>
            </div>

            {showEq && (
              <div className="space-y-2 pt-1">
                {EQ_BANDS.map((band, idx) => {
                  const val = settings.eqBands[idx] ?? 0;
                  return (
                    <div key={band.id} className="grid grid-cols-[54px_1fr_42px] items-center gap-2 text-[10px]">
                      <label htmlFor={`nexora-eq-${band.id}`} className="font-mono-tabular text-slate-300">
                        {lang === 'bn' ? band.labelBn : band.label}
                      </label>
                      <input
                        id={`nexora-eq-${band.id}`}
                        type="range"
                        min={MIN_EQ_DB}
                        max={MAX_EQ_DB}
                        step={0.5}
                        value={val}
                        onChange={(e) => onSetEqBand(idx, Number(e.target.value))}
                        className="w-full h-1 accent-[#DFB967] cursor-pointer"
                      />
                      <span className="font-mono-tabular text-right text-[#DFB967]">
                        {val > 0 ? `+${val}` : val} dB
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
