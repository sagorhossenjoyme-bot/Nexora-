import React, { useRef, useState } from 'react';
import { Sparkles, Upload, X } from 'lucide-react';
import type { LocalChannelProfile } from '../../core/channel';
import type { Lang, VideoCategory } from '../../core/types';
import { auth, uploadVideoToStorage } from '../../lib/firebase';

import heroNexoraStudio from '../../assets/images/hero_nexora_studio_1798625775276.jpg';
import thumbAcousticSession from '../../assets/images/thumb_acoustic_session_1798625776918.jpg';
import thumbCloudDatacenter from '../../assets/images/thumb_cloud_datacenter_1798625776462.jpg';
import thumbCreatorDocumentary from '../../assets/images/thumb_creator_documentary_1798625776693.jpg';
import thumbDhakaFintech from '../../assets/images/thumb_dhaka_fintech_1798625775845.jpg';

const STUDIO_THUMBNAILS = [
  { label: 'Dhaka Broadcast Studio', url: heroNexoraStudio },
  { label: 'Dhaka Fintech Engineering', url: thumbDhakaFintech },
  { label: 'Bengali Acoustic Session', url: thumbAcousticSession },
  { label: 'Cloud Datacenter', url: thumbCloudDatacenter },
  { label: 'Creator Documentary', url: thumbCreatorDocumentary },
];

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
  const [streamUrl, setStreamUrl] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VideoCategory>('music');
  const [priceBdt, setPriceBdt] = useState('0');
  const [durationSec, setDurationSec] = useState('240');
  const [thumbnailUrl, setThumbnailUrl] = useState(STUDIO_THUMBNAILS[2].url);

  const [aiBusy, setAiBusy] = useState(false);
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
    setStreamUrl('');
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

  async function handleAiDraft() {
    if (!title.trim()) {
      setNotice(lang === 'bn' ? 'আগে একটি শিরোনাম লিখুন।' : 'Enter a title or topic first.');
      return;
    }
    setAiBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/ai/creator-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: title, mode: 'video_ideas' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'Could not generate description.');
        return;
      }
      setDescription(String(data.output || ''));
    } catch {
      setNotice('Could not reach assistant endpoint.');
    } finally {
      setAiBusy(false);
    }
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      setNotice(lang === 'bn' ? 'কমপক্ষে ২ অক্ষরের শিরোনাম দিন।' : 'Enter a video title (at least 2 characters).');
      return;
    }
    if (Number(priceBdt) > 0) {
      setNotice(lang === 'bn'
        ? 'Paid video pass এখনো নিরাপদ payment ও viewer-access control-এর সঙ্গে যুক্ত হয়নি। আপাতত Pass price 0 রাখুন।'
        : 'Paid video passes are not connected to secure payments and viewer access yet. Keep the pass price at 0 for now.');
      return;
    }
    const externalUrl = streamUrl.trim();
    if (!selectedFile && (!externalUrl || !/^https:\/\//i.test(externalUrl))) {
      setNotice(lang === 'bn' ? 'ভিডিও ফাইল আপলোড করুন অথবা একটি HTTPS ভিডিও URL দিন।' : 'Upload a video file or provide an HTTPS video URL.');
      return;
    }
    setPublishing(true);
    setUploadProgress(0);
    setNotice(null);
    try {
      let permanentStreamUrl = externalUrl;
      if (selectedFile) {
        if (!auth.currentUser) throw new Error('Sign in with Google to upload videos permanently.');
        setNotice(lang === 'bn' ? 'ভিডিও নিরাপদ স্টোরেজে আপলোড হচ্ছে…' : 'Uploading video to secure storage…');
        permanentStreamUrl = await uploadVideoToStorage(selectedFile, auth.currentUser.uid, setUploadProgress);
      }
      await onPublishVideo({
        title: title.trim(),
        titleBn: titleBn.trim() || title.trim(),
        description: description.trim() || 'Official upload on NEXORA.TUBE.',
        descriptionBn: description.trim() || 'NEXORA.TUBE-এ প্রকাশিত ভিডিও।',
        category,
        priceBdt: Math.max(0, Number(priceBdt) || 0),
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
              accept="video/*"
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
              <button
                type="button"
                onClick={() => setStep('details')}
                className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F1E36] text-xs font-semibold transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'তথ্য দিয়ে প্রকাশ করুন' : 'Enter details manually'}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="studio-vid-title" className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'শিরোনাম (English)' : 'Title (required)'}
                </label>
                <input
                  id="studio-vid-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                />
              </div>
              <div>
                <label htmlFor="studio-vid-title-bn" className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'শিরোনাম (বাংলা)' : 'Title (Bangla)'}
                </label>
                <input
                  id="studio-vid-title-bn"
                  type="text"
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="studio-vid-desc" className="block text-xs font-semibold text-slate-700">
                  {lang === 'bn' ? 'বিবরণ' : 'Description'}
                </label>
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void handleAiDraft()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A7426] hover:text-[#0F1E36] cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{aiBusy ? '...' : lang === 'bn' ? 'বিবরণ তৈরি করুন' : 'Suggest description'}</span>
                </button>
              </div>
              <textarea
                id="studio-vid-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="studio-vid-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
                </label>
                <select
                  id="studio-vid-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VideoCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="music">Music</option>
                  <option value="tech">Engineering</option>
                  <option value="education">Education</option>
                  <option value="documentary">Documentary</option>
                  <option value="business">Business</option>
                </select>
              </div>
              <div>
                <label htmlFor="studio-vid-duration" className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'দৈর্ঘ্য (সেকেন্ড)' : 'Duration (sec)'}
                </label>
                <input
                  id="studio-vid-duration"
                  type="number"
                  min={30}
                  value={durationSec}
                  onChange={(e) => setDurationSec(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="studio-vid-price" className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'পাস মূল্য (BDT)' : 'Pass price (BDT)'}
                </label>
                <input
                  id="studio-vid-price"
                  type="number"
                  min={0}
                  value={priceBdt}
                  onChange={(e) => setPriceBdt(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="studio-vid-stream" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'অথবা বিদ্যমান HTTPS ভিডিও লিংক' : 'Or use an existing HTTPS video URL'}
              </label>
              <input
                id="studio-vid-stream"
                type="url"
                placeholder="https://example.com/my-video.mp4"
                value={streamUrl}
                disabled={Boolean(selectedFile) || publishing}
                onChange={(e) => setStreamUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              />
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                {selectedFile
                  ? lang === 'bn'
                    ? 'ফাইলটি NEXORA Storage-এ আপলোড হবে; আপলোড শেষ হলে সব ডিভাইসে চালানো যাবে।'
                    : 'The selected file uploads to NEXORA Storage and becomes playable across devices after upload.'
                  : lang === 'bn'
                    ? 'শুধু HTTPS লিংক ব্যবহার করুন। লিংকটি স্থায়ী ও সবার জন্য চালু আছে কি না নিশ্চিত করুন।'
                    : 'Use HTTPS only. Make sure the URL is stable and publicly playable.'}
              </p>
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

            <div>
              <label htmlFor="studio-vid-thumb" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'থাম্বনেইল নির্বাচন' : 'Thumbnail'}
              </label>
              <select
                id="studio-vid-thumb"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {STUDIO_THUMBNAILS.map((item) => (
                  <option key={item.label} value={item.url}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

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
