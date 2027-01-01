import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { LocalChannelProfile } from '../../core/channel';
import type { Lang, VideoCategory } from '../../core/types';
import { auth, uploadVideoThumbnailToStorage, uploadVideoToStorage } from '../../lib/firebase';

async function createVideoThumbnail(file: File): Promise<Blob | null> {
  const objectUrl = URL.createObjectURL(file);
  const media = document.createElement('video');
  media.muted = true;
  media.playsInline = true;
  media.preload = 'metadata';
  try {
    await new Promise<void>((resolve, reject) => {
      media.onloadedmetadata = () => resolve();
      media.onerror = () => reject(new Error('Video preview unavailable'));
      media.src = objectUrl;
    });
    const targetTime = Math.min(1, Math.max(0, media.duration / 3));
    if (targetTime > 0) {
      await new Promise<void>((resolve, reject) => {
        media.onseeked = () => resolve();
        media.onerror = () => reject(new Error('Video frame unavailable'));
        media.currentTime = targetTime;
      });
    }
    const width = media.videoWidth || 1280;
    const height = media.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const context = canvas.getContext('2d');
    if (!context || !media.videoWidth || !media.videoHeight) return null;
    const scale = Math.max(canvas.width / width, canvas.height / height);
    const drawWidth = width * scale;
    const drawHeight = height * scale;
    context.drawImage(media, (canvas.width - drawWidth) / 2, (canvas.height - drawHeight) / 2, drawWidth, drawHeight);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
    media.removeAttribute('src');
    media.load();
  }
}

interface StudioUploadModalProps {
  lang: Lang;
  onClose: () => void;
  onNavigateTerms: () => void;
  onPublishVideo: (payload: {
    title: string;
    titleBn: string;
    description: string;
    descriptionBn: string;
    category: VideoCategory;
    priceBdt: number;
    durationSec: number;
    thumbnailUrl: string;
    streamUrl?: string;
  }) => Promise<void>;
}

export const StudioUploadModal: React.FC<StudioUploadModalProps> = ({
  lang,
  onClose,
  onNavigateTerms,
  onPublishVideo,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'dropzone' | 'details'>('dropzone');
  const [dragging, setDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VideoCategory>('music');
  const [durationSec, setDurationSec] = useState('240');

  const [notice, setNotice] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  function acceptFile(file: File | undefined) {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['mp4', 'mov', 'webm'].includes(extension)) {
      setNotice(lang === 'bn' ? 'MP4, MOV অথবা WebM ভিডিও নির্বাচন করুন।' : 'Choose an MP4, MOV, or WebM video.');
      return;
    }
    if (file.size <= 0 || file.size > 500 * 1024 * 1024) {
      setNotice(lang === 'bn' ? 'ভিডিও ৫০০ MB-এর বেশি হতে পারবে না।' : 'Video must be no larger than 500 MB.');
      return;
    }
    setNotice(null);
    setSelectedFile(file);
    setSelectedFileName(file.name);
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 100));
    const objectUrl = URL.createObjectURL(file);
    const media = document.createElement('video');
    media.preload = 'metadata';
    media.onloadedmetadata = () => {
      if (Number.isFinite(media.duration) && media.duration > 0) {
        setDurationSec(String(Math.round(media.duration)));
      }
      URL.revokeObjectURL(objectUrl);
    };
    media.onerror = () => URL.revokeObjectURL(objectUrl);
    media.src = objectUrl;
    setStep('details');
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      setNotice(lang === 'bn' ? 'কমপক্ষে ২ অক্ষরের শিরোনাম দিন।' : 'Enter a video title (at least 2 characters).');
      return;
    }
    if (!selectedFile) {
      setNotice(lang === 'bn' ? 'প্রথমে ভিডিও ফাইল নির্বাচন করুন।' : 'Choose a video file first.');
      return;
    }
    setPublishing(true);
    setUploadProgress(0);
    setNotice(null);
    try {
      if (!auth.currentUser) throw new Error('Sign in with Google to upload videos permanently.');
      setNotice(lang === 'bn' ? 'ভিডিও নিরাপদ স্টোরেজে আপলোড হচ্ছে…' : 'Uploading video to secure storage…');
      const permanentStreamUrl = await uploadVideoToStorage(selectedFile, auth.currentUser.uid, setUploadProgress);
      let thumbnailUrl = '';
      const thumbnailBlob = await createVideoThumbnail(selectedFile);
      if (thumbnailBlob) {
        try {
          thumbnailUrl = await uploadVideoThumbnailToStorage(thumbnailBlob, auth.currentUser.uid);
        } catch (thumbnailError) {
          console.warn('NEXORA thumbnail upload skipped; using the branded fallback.', thumbnailError);
        }
      }
      await onPublishVideo({
        title: title.trim(),
        titleBn: title.trim(),
        description: description.trim() || 'Official upload on NEXORA.TUBE.',
        descriptionBn: description.trim() || 'NEXORA.TUBE-এ প্রকাশিত ভিডিও।',
        category,
        priceBdt: 0,
        durationSec: Math.max(30, Number(durationSec) || 240),
        thumbnailUrl,
        streamUrl: permanentStreamUrl,
      });
      onClose();
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ভিডিওটি সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Could not save video permanently. Please try again.',
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'ভিডিও আপলোড' : 'Upload videos'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl w-full max-w-[680px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'ভিডিও আপলোড করুন' : 'Upload videos'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="p-2 rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#0F1E36] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Clean Drag & Drop Zone (YouTube Studio style) */}
        {step === 'dropzone' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              acceptFile(e.dataTransfer.files?.[0]);
            }}
            className={`px-8 py-14 flex flex-col items-center justify-center text-center gap-5 transition-colors ${
              dragging ? 'bg-[#FAF6EC]' : 'bg-white'
            }`}
          >
            <div className="w-28 h-28 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
              <Upload className="w-11 h-11" />
            </div>

            <div className="space-y-1.5">
              <p className="text-base font-medium text-[#0F1E36]">
                {lang === 'bn' ? 'আপলোড করতে ভিডিও ফাইল টেনে এনে ছাড়ুন' : 'Drag and drop video files to upload'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'bn' ? 'আপনি প্রকাশ না করা পর্যন্ত ভিডিওটি ড্রাফট থাকবে।' : 'Your videos remain private until you publish them.'}
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => acceptFile(e.target.files?.[0])}
            />

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="nexora-glow px-6 py-2.5 rounded-full bg-[#0F1E36] hover:bg-[#19335A] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'ফাইল নির্বাচন করুন' : 'Select files'}
              </button>
            </div>

            <p className="text-[11px] text-slate-500 max-w-md leading-relaxed pt-6">
              {lang === 'bn'
                ? 'ভিডিও আপলোড করার মাধ্যমে আপনি আমাদের ব্যবহারের শর্তাবলি মেনে নিচ্ছেন এবং নিশ্চিত করছেন যে কন্টেন্টটি অন্য কারও কপিরাইট লঙ্ঘন করে না। '
                : 'By submitting your videos to NEXORA.TUBE, you acknowledge that you agree to our '}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTerms();
                }}
                className="text-[#9A7426] font-semibold hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'শর্তাবলি' : 'Terms of Service'}
              </button>
              {lang === 'bn' ? '' : ' and confirm you own the rights to this content.'}
            </p>
          </div>
        ) : (
          /* Step 2: Video Details & Publish Form */
          <form onSubmit={handlePublish} className="p-6 overflow-y-auto space-y-4">
            {selectedFileName && (
              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="truncate font-medium">{selectedFileName} · {(selectedFile?.size || 0) / (1024 * 1024) >= 1 ? `${((selectedFile?.size || 0) / (1024 * 1024)).toFixed(1)} MB` : `${Math.round((selectedFile?.size || 0) / 1024)} KB`}</span>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => { setSelectedFile(null); setSelectedFileName(''); setStep('dropzone'); }}
                  className="text-[#9A7426] font-semibold hover:underline shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {lang === 'bn' ? 'বদলান' : 'Change'}
                </button>
              </div>
            )}

            <div>
              <label htmlFor="studio-vid-title" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'ভিডিওর শিরোনাম' : 'Video title (required)'}
              </label>
              <input id="studio-vid-title" type="text" required value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]" />
            </div>

            <div className="space-y-1">
              <label htmlFor="studio-vid-desc" className="block text-xs font-semibold text-slate-700">
                {lang === 'bn' ? 'বিবরণ (ঐচ্ছিক)' : 'Description (optional)'}
              </label>
              <textarea id="studio-vid-desc" rows={3} value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]" />
            </div>
            <div>
              <label htmlFor="studio-vid-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <select id="studio-vid-cat" value={category}
                onChange={(e) => setCategory(e.target.value as VideoCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="music">Music</option>
                <option value="tech">Engineering</option>
                <option value="education">Education</option>
                <option value="documentary">Documentary</option>
                <option value="business">Business</option>
              </select>
            </div>

            {publishing && selectedFile && (
              <div className="space-y-1.5" aria-live="polite">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>{lang === 'bn' ? 'ভিডিও আপলোড' : 'Video upload'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-[#C89F45] transition-[width] duration-200" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}

            {notice && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{notice}</p>
            )}

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={publishing}
                className="nexora-glow px-5 py-2 text-xs font-semibold bg-[#0F1E36] text-white hover:bg-[#19335A] rounded-full cursor-pointer disabled:opacity-50"
              >
                {publishing
                  ? lang === 'bn'
                    ? 'প্রকাশ হচ্ছে...'
                    : 'Publishing...'
                  : lang === 'bn'
                    ? 'প্রকাশ করুন'
                    : 'Publish'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

interface StudioSettingsModalProps {
  lang: Lang;
  channelProfile: LocalChannelProfile;
  userEmail: string;
  onClose: () => void;
  onSaveCurrency: (currency: 'BDT' | 'USD') => void;
  defaultCurrency: 'BDT' | 'USD';
}

type SettingsTab = 'general' | 'channel' | 'upload_defaults' | 'permissions' | 'community' | 'agreements';

export const StudioSettingsModal: React.FC<StudioSettingsModalProps> = ({
  lang,
  channelProfile,
  userEmail,
  onClose,
  onSaveCurrency,
  defaultCurrency,
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [currency, setCurrency] = useState<'BDT' | 'USD'>(defaultCurrency);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const tabs: Array<{ key: SettingsTab; label: string }> = [
    { key: 'general', label: lang === 'bn' ? 'সাধারণ' : 'General' },
    { key: 'channel', label: lang === 'bn' ? 'চ্যানেল' : 'Channel' },
    { key: 'upload_defaults', label: lang === 'bn' ? 'আপলোড ডিফল্ট' : 'Upload defaults' },
    { key: 'permissions', label: lang === 'bn' ? 'অনুমতি' : 'Permissions' },
    { key: 'community', label: lang === 'bn' ? 'কমিউনিটি' : 'Community moderation' },
    { key: 'agreements', label: lang === 'bn' ? 'চুক্তিপত্র' : 'Agreements' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'স্টুডিও সেটিংস' : 'Settings'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-[740px] h-[520px] max-h-[88vh] shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'সেটিংস' : 'Settings'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
          <nav className="sm:w-52 border-b sm:border-b-0 sm:border-r border-slate-200 p-2.5 flex sm:flex-col gap-1 overflow-x-auto shrink-0">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setSavedNote(null);
                }}
                className={`text-left px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  tab === item.key
                    ? 'bg-slate-100 text-[#0F1E36] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            {tab === 'general' && (
              <div className="space-y-3 max-w-xs">
                <p className="text-sm font-semibold text-[#0F1E36]">
                  {lang === 'bn' ? 'ডিফল্ট মুদ্রা' : 'Default units'}
                </p>
                <label htmlFor="studio-currency" className="block text-xs text-slate-500">
                  {lang === 'bn' ? 'মুদ্রা' : 'Currency'}
                </label>
                <select
                  id="studio-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'BDT' | 'USD')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="BDT">BDT – Bangladeshi Taka</option>
                  <option value="USD">USD – US Dollar</option>
                </select>
              </div>
            )}

            {tab === 'channel' && (
              <div className="space-y-3 text-sm text-slate-700">
                <p className="font-semibold text-[#0F1E36]">{channelProfile.name}</p>
                <p className="text-xs text-slate-500">@{channelProfile.handle} · {channelProfile.category}</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {channelProfile.bio || (lang === 'bn' ? 'কোনো বিবরণ নেই।' : 'No bio added yet.')}
                </p>
                <p className="text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'নাম, হ্যান্ডেল ও বিবরণ বদলাতে Studio মেনু থেকে Customisation ব্যবহার করুন।'
                    : 'Use Customisation in the Studio sidebar to edit your channel name, handle, and bio.'}
                </p>
              </div>
            )}

            {tab === 'upload_defaults' && (
              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <p className="text-sm font-semibold text-[#0F1E36]">
                  {lang === 'bn' ? 'আপলোড ডিফল্ট' : 'Upload defaults'}
                </p>
                <p>
                  {lang === 'bn'
                    ? 'ডিফল্ট দৃশ্যমানতা: Public · ডিফল্ট ক্যাটাগরি: '
                    : 'Default visibility: Public · Default category: '}
                  <strong>{channelProfile.category}</strong>
                </p>
              </div>
            )}

            {tab === 'permissions' && (
              <div className="space-y-2 text-xs text-slate-600">
                <p className="text-sm font-semibold text-[#0F1E36]">
                  {lang === 'bn' ? 'অনুমতি' : 'Permissions'}
                </p>
                <p>
                  <strong>{channelProfile.name}</strong> ({userEmail || 'Owner'}) — Owner
                </p>
              </div>
            )}

            {tab === 'community' && (
              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <p className="text-sm font-semibold text-[#0F1E36]">
                  {lang === 'bn' ? 'কমিউনিটি মডারেশন' : 'Community moderation'}
                </p>
                <p>
                  {lang === 'bn'
                    ? 'সকল মন্তব্য স্বয়ংক্রিয়ভাবে Community ট্যাবে জমা হয়।'
                    : 'Comments from viewers appear under the Community tab in your Studio.'}
                </p>
              </div>
            )}

            {tab === 'agreements' && (
              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <p className="text-sm font-semibold text-[#0F1E36]">
                  {lang === 'bn' ? 'চুক্তিপত্র' : 'Agreements'}
                </p>
                <p>
                  {lang === 'bn'
                    ? 'NEXORA.TUBE ক্রিয়েটর ও কপিরাইট নীতিমালা প্রযোজ্য।'
                    : 'All uploads and monetization activity follow the NEXORA.TUBE creator and copyright policies.'}
                </p>
              </div>
            )}

            {savedNote && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                {savedNote}
              </p>
            )}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveCurrency(currency);
              setSavedNote(lang === 'bn' ? 'সেটিংস সংরক্ষণ হয়েছে।' : 'Settings saved.');
            }}
            className="px-5 py-2 text-xs font-semibold bg-[#0F1E36] text-white hover:bg-[#19335A] rounded-full cursor-pointer"
          >
            {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
};
