import { X } from 'lucide-react';
import React, { useState } from 'react';
import { slugifyChannelHandle, validateChannelInput, type LocalChannelProfile } from '../core/channel';
import { getCopy } from '../core/i18n';
import type { Lang, VideoCategory } from '../core/types';

interface CreateChannelModalProps {
  lang: Lang;
  ownerUid: string;
  initialName?: string;
  onClose: () => void;
  onCreate: (profile: LocalChannelProfile) => void;
}

const CHANNEL_CATEGORIES: VideoCategory[] = ['tech', 'music', 'education', 'documentary', 'business'];

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({
  lang,
  ownerUid,
  initialName = '',
  onClose,
  onCreate,
}) => {
  const t = getCopy(lang);
  const [name, setName] = useState(initialName);
  const [handle, setHandle] = useState(slugifyChannelHandle(initialName));
  const [handleEdited, setHandleEdited] = useState(false);
  const [category, setCategory] = useState<VideoCategory>('documentary');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleNameChange(val: string) {
    setName(val);
    if (!handleEdited) {
      setHandle(slugifyChannelHandle(val));
    }
    if (error) setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const check = validateChannelInput({ name, handle, bio });
    if (!check.ok) {
      setError(
        lang === 'bn'
          ? 'চ্যানেলের নাম ২–৬০ অক্ষর এবং হ্যান্ডেল ৩–২৮ ইংরেজি অক্ষর/সংখ্যা হতে হবে।'
          : check.error,
      );
      return;
    }
    onCreate({
      ownerUid,
      name: check.name,
      handle: check.handle,
      category,
      bio: check.bio,
      createdAt: new Date().toISOString(),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#08152B]/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'চ্যানেল তৈরি করুন' : 'Create channel'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'আপনার চ্যানেল তৈরি করুন' : 'How you’ll appear'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="p-1.5 text-slate-500 hover:text-[#0F1E36] rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2 py-2">
          <div className="w-20 h-20 rounded-full bg-[#162945] text-[#DFB967] text-2xl font-extrabold flex items-center justify-center shadow-sm">
            {(name.trim() || 'N').charAt(0).toUpperCase()}
          </div>
          <p className="text-xs text-slate-500">
            {lang === 'bn' ? 'চ্যানেল তৈরির পর Creator Studio চালু হবে' : 'Creator Studio unlocks as soon as you create a channel'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ch-name" className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'bn' ? 'চ্যানেলের নাম' : 'Channel name'}
            </label>
            <input
              id="ch-name"
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: Dhaka Stories' : 'e.g. Dhaka Stories'}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg text-[#0F1E36] focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="ch-handle" className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'bn' ? 'হ্যান্ডেল' : 'Handle'}
            </label>
            <div className="flex items-center border border-slate-200 rounded-lg focus-within:ring-2 focus-within:ring-[#0F1E36] overflow-hidden bg-white">
              <span className="pl-3 pr-1 text-sm text-slate-500 select-none">@</span>
              <input
                id="ch-handle"
                type="text"
                value={handle}
                onChange={(e) => {
                  setHandleEdited(true);
                  setHandle(e.target.value.replace(/^@+/, ''));
                  if (error) setError(null);
                }}
                placeholder="dhakastories"
                className="w-full py-2 pr-3 text-sm text-[#0F1E36] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ch-cat" className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'bn' ? 'প্রধান বিভাগ' : 'Category'}
            </label>
            <select
              id="ch-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as VideoCategory)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white text-[#0F1E36] focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
            >
              {CHANNEL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t.categories[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ch-bio" className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'bn' ? 'সংক্ষিপ্ত পরিচিতি (ঐচ্ছিক)' : 'Description (optional)'}
            </label>
            <textarea
              id="ch-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={lang === 'bn' ? 'আপনার চ্যানেলে দর্শক কী দেখবেন...' : 'Tell viewers what your channel is about...'}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg text-[#0F1E36] focus:outline-none focus:ring-2 focus:ring-[#0F1E36] resize-none"
            />
          </div>

          {error && <p className="text-xs text-red-700">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'চ্যানেল তৈরি করুন' : 'Create channel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
