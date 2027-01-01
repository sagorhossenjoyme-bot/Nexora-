import { X } from 'lucide-react';
import React, { useState } from 'react';
import { getCopy } from '../core/i18n';
import type { Lang, VideoAsset } from '../core/types';

interface SupportCreatorModalProps {
  lang: Lang;
  video: VideoAsset;
  initialEntryType?: 'viewer_tip' | 'channel_pass';
  initialAmount?: string;
  onClose: () => void;
  onSubmit: (
    video: VideoAsset,
    amountBdt: number,
    entryType: 'viewer_tip' | 'channel_pass',
  ) => Promise<{ ok: boolean; message: string }>;
}

export const SupportCreatorModal: React.FC<SupportCreatorModalProps> = ({
  lang,
  video,
  initialEntryType = 'viewer_tip',
  initialAmount,
  onClose,
  onSubmit,
}) => {
  const t = getCopy(lang);
  const [entryType, setEntryType] = useState<'viewer_tip' | 'channel_pass'>(initialEntryType);
  const [amount, setAmount] = useState(
    initialAmount ?? (initialEntryType === 'channel_pass' ? '199' : video.priceBdt > 0 ? String(video.priceBdt) : '150'),
  );
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 10) {
      setStatus(lang === 'bn' ? 'সর্বনিম্ন পরিমাণ ১০ টাকা।' : 'Minimum amount is BDT 10.');
      return;
    }
    setBusy(true);
    try {
      const res = await onSubmit(video, numericAmount, entryType);
      setStatus(res.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#08152B]/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.tipCreator}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-[#0F1E36]">
            {entryType === 'channel_pass'
              ? lang === 'bn'
                ? 'চ্যানেল পাস (স্যান্ডবক্স)'
                : 'Channel Pass Checkout (Sandbox)'
              : t.tipCreator}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="p-1.5 text-slate-500 hover:text-[#0F1E36] rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600">
          <span className="font-semibold text-[#0F1E36]">{video.creatorName}</span> —{' '}
          {lang === 'bn' ? video.titleBn : video.title}
        </p>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setEntryType('viewer_tip');
              if (amount === '199') setAmount('150');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              entryType === 'viewer_tip' ? 'bg-white text-[#0F1E36] font-semibold shadow-xs' : 'text-slate-600'
            }`}
          >
            {lang === 'bn' ? 'সরাসরি সাপোর্ট' : 'Creator Tip'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEntryType('channel_pass');
              setAmount('199');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              entryType === 'channel_pass' ? 'bg-white text-[#0F1E36] font-semibold shadow-xs' : 'text-slate-600'
            }`}
          >
            {lang === 'bn' ? 'চ্যানেল পাস' : 'Channel Pass'}
          </button>
        </div>

        <div className="p-3 bg-[#FAF6EC] border border-[#E9DFC4] rounded-lg text-xs text-[#705318]">
          {t.tipNotice}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="support-amount" className="block text-xs font-medium text-slate-700 mb-1">
              {t.tipAmountLabel}
            </label>
            <input
              id="support-amount"
              type="number"
              min={10}
              max={50000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular text-[#0F1E36] focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 text-sm font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {t.tipSubmit}
          </button>
        </form>

        {status && (
          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">{status}</p>
        )}
      </div>
    </div>
  );
};
