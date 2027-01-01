import React, { useMemo, useState } from 'react';
import { Banknote, BarChart3, FileCheck2, Megaphone, Sparkles, Upload, Wallet } from 'lucide-react';
import { getCopy } from '../core/i18n';
import { computeWalletSummary, containsSensitiveIdentityNumber, validatePayoutRequest } from '../core/ledger';
import type {
  AdFormat,
  AdPlacement,
  ChannelAdTagStatus,
  KycProfile,
  Lang,
  LedgerEntry,
  LegalEntityType,
  PayoutChannel,
  PayoutRequest,
  VideoAsset,
  VideoCategory,
} from '../core/types';

interface CreatorStudioViewProps {
  lang: Lang;
  currentUid: string;
  currentName: string;
  videos: VideoAsset[];
  ledgerEntries: LedgerEntry[];
  kycProfiles: KycProfile[];
  payoutRequests: PayoutRequest[];
  adPlacements: AdPlacement[];
  gamConfigured: boolean;
  channelCustomAdTagUrl?: string;
  channelCustomAdTagStatus?: ChannelAdTagStatus;
  onSaveChannelAdTag: (customAdTagUrl: string) => Promise<{ ok: boolean; message: string; status?: ChannelAdTagStatus }>;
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
  onSubmitKyc: (payload: {
    legalEntityType: LegalEntityType;
    businessName: string;
    countryCode: string;
    payoutChannel: PayoutChannel;
    maskedReference: string;
    complianceAck: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRequestPayout: (payload: {
    amountBdt: number;
    channel: PayoutChannel;
    maskedAccountRef: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSaveAdPlacement: (payload: {
    videoId: string;
    adFormat: AdFormat;
    status: 'integration_ready' | 'paused';
  }) => Promise<{ ok: boolean; message: string }>;
  onCheckVastReadiness: (payload: {
    videoId: string;
    adFormat: AdFormat;
    vastTagUrl?: string;
  }) => Promise<{ ok: boolean; message: string }>;
}

const STUDIO_THUMBNAILS = [
  { label: 'Dhaka Broadcast Studio', url: '/src/assets/images/hero_nexora_studio_1798625775276.jpg' },
  { label: 'Dhaka Fintech Engineering', url: '/src/assets/images/thumb_dhaka_fintech_1798625775845.jpg' },
  { label: 'Bengali Acoustic Session', url: '/src/assets/images/thumb_acoustic_session_1798625776918.jpg' },
  { label: 'Cloud Datacenter', url: '/src/assets/images/thumb_cloud_datacenter_1798625776462.jpg' },
  { label: 'Creator Documentary', url: '/src/assets/images/thumb_creator_documentary_1798625776693.jpg' },
];

export const CreatorStudioView: React.FC<CreatorStudioViewProps> = ({
  lang,
  currentUid,
  currentName,
  videos,
  ledgerEntries,
  kycProfiles,
  payoutRequests,
  adPlacements,
  gamConfigured,
  channelCustomAdTagUrl = '',
  channelCustomAdTagStatus = 'not_set',
  onSaveChannelAdTag,
  onPublishVideo,
  onSubmitKyc,
  onRequestPayout,
  onSaveAdPlacement,
  onCheckVastReadiness,
}) => {
  const t = getCopy(lang);

  const creatorVideos = useMemo(
    () => videos.filter((v) => v.creatorUid === currentUid || currentUid === 'demo_creator'),
    [videos, currentUid],
  );
  const creatorLedger = useMemo(
    () =>
      ledgerEntries.filter(
        (e) => e.creatorUid === currentUid || (currentUid === 'demo_creator' && e.creatorUid === 'creator_nexora_media'),
      ),
    [ledgerEntries, currentUid],
  );
  const creatorPayouts = useMemo(
    () =>
      payoutRequests.filter(
        (p) => p.creatorUid === currentUid || (currentUid === 'demo_creator' && p.creatorUid === 'creator_nexora_media'),
      ),
    [payoutRequests, currentUid],
  );
  const creatorKyc = useMemo(
    () =>
      kycProfiles.find(
        (k) => k.creatorUid === currentUid || (currentUid === 'demo_creator' && k.creatorUid === 'creator_nexora_media'),
      ) ?? null,
    [kycProfiles, currentUid],
  );

  const wallet = useMemo(() => computeWalletSummary(creatorLedger, creatorPayouts), [creatorLedger, creatorPayouts]);
  const analyticsTotals = useMemo(() => {
    const valid = creatorVideos.reduce((acc, v) => acc + v.validViews, 0);
    const flagged = creatorVideos.reduce((acc, v) => acc + v.flaggedViews, 0);
    return { valid, flagged, releaseCount: creatorVideos.length };
  }, [creatorVideos]);

  // Video form state
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionBn, setDescriptionBn] = useState('');
  const [category, setCategory] = useState<VideoCategory>('tech');
  const [priceBdt, setPriceBdt] = useState('0');
  const [durationSec, setDurationSec] = useState('300');
  const [thumbnailUrl, setThumbnailUrl] = useState(STUDIO_THUMBNAILS[1].url);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);

  // KYC form state
  const [legalEntityType, setLegalEntityType] = useState<LegalEntityType>(creatorKyc?.legalEntityType ?? 'individual');
  const [businessName, setBusinessName] = useState(creatorKyc?.businessName ?? currentName);
  const [payoutChannel, setPayoutChannel] = useState<PayoutChannel>(creatorKyc?.payoutChannel ?? 'bkash_manual');
  const [maskedReference, setMaskedReference] = useState(creatorKyc?.maskedReference ?? '');
  const [complianceAck, setComplianceAck] = useState(true);
  const [kycNotice, setKycNotice] = useState<string | null>(null);

  // Payout form state
  const [payoutAmount, setPayoutAmount] = useState('600');
  const [payoutChannelInput, setPayoutChannelInput] = useState<PayoutChannel>('bkash_manual');
  const [payoutMaskedRef, setPayoutMaskedRef] = useState('bKash ***814');
  const [payoutNotice, setPayoutNotice] = useState<string | null>(null);

  // Ad placement readiness form state
  const [adVideoId, setAdVideoId] = useState(videos[0]?.id ?? '');
  const [adFormat, setAdFormat] = useState<AdFormat>('pre_roll');
  const [adStatus, setAdStatus] = useState<'integration_ready' | 'paused'>('integration_ready');
  const [vastUrlInput, setVastUrlInput] = useState(channelCustomAdTagUrl);
  const [adTagSaving, setAdTagSaving] = useState(false);
  const [adNotice, setAdNotice] = useState<string | null>(null);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  async function handleAiAssist() {
    if (!aiPrompt.trim()) {
      setAiNotice('Enter a brief topic or idea for the AI assistant.');
      return;
    }
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await fetch('/api/ai/creator-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt, mode: 'video_ideas' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiNotice(data.error || 'AI generation failed.');
        return;
      }
      const text = String(data.output || '');
      setTitle(aiPrompt.slice(0, 100));
      setTitleBn(aiPrompt.slice(0, 100) + ' (বাংলা)');
      setDescription(text);
      setDescriptionBn(text);
      setAiNotice('Generated title and description successfully with Gemini AI.');
    } catch {
      setAiNotice('Failed to reach AI assistant endpoint.');
    } finally {
      setAiBusy(false);
    }
  }

  const [streamUrl, setStreamUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);

  function handleVideoFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) {
      setVideoFile(f);
      const url = URL.createObjectURL(f);
      setStreamUrl(url);
      if (!title.trim()) {
        setTitle(f.name.replace(/\.[^.]+$/, '').slice(0, 100));
      }
      setVideoNotice(
        lang === 'bn'
          ? `লোকাল ভিডিও ফাইল লোড হয়েছে: ${f.name} (${Math.round(f.size / (1024 * 1024))} MB)`
          : `Loaded local video file: ${f.name} (${Math.round(f.size / (1024 * 1024))} MB)`,
      );
    }
  }

  async function handlePublishSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      setVideoNotice('Enter a video title (at least 2 characters).');
      return;
    }
    await onPublishVideo({
      title: title.trim(),
      titleBn: titleBn.trim() || title.trim(),
      description: description.trim() || 'Creator release on NEXORA.TUBE.',
      descriptionBn: descriptionBn.trim() || description.trim() || 'NEXORA.TUBE-এ প্রকাশিত ভিডিও।',
      category,
      priceBdt: Math.max(0, Number(priceBdt) || 0),
      durationSec: Math.max(30, Number(durationSec) || 300),
      thumbnailUrl,
      streamUrl: streamUrl || undefined,
    });
    setTitle('');
    setTitleBn('');
    setDescription('');
    setDescriptionBn('');
    setStreamUrl('');
    setVideoFile(null);
    setVideoNotice(lang === 'bn' ? 'ভিডিও সফলভাবে প্রকাশিত হয়েছে।' : 'Video release published to catalog.');
  }

  async function handleKycSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (containsSensitiveIdentityNumber(maskedReference)) {
      setKycNotice('Rejected: Do not enter full NID, TIN, phone, or bank numbers. Use a masked reference like bKash ***814.');
      return;
    }
    if (!complianceAck) {
      setKycNotice('Please acknowledge the privacy & manual review terms.');
      return;
    }
    const res = await onSubmitKyc({
      legalEntityType,
      businessName: businessName.trim(),
      countryCode: 'BD',
      payoutChannel,
      maskedReference: maskedReference.trim(),
      complianceAck,
    });
    setKycNotice(res.ok ? 'KYC metadata submitted for Admin review.' : res.error || 'KYC submission failed.');
  }

  async function handlePayoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(payoutAmount);
    const check = validatePayoutRequest({
      amountBdt: numericAmount,
      withdrawableBdt: wallet.withdrawableBdt,
      kycProfile: creatorKyc,
      channel: payoutChannelInput,
      maskedAccountRef: payoutMaskedRef,
    });
    if (!check.ok) {
      setPayoutNotice(check.error || 'Payout validation failed.');
      return;
    }
    const res = await onRequestPayout({
      amountBdt: numericAmount,
      channel: payoutChannelInput,
      maskedAccountRef: payoutMaskedRef.trim(),
    });
    setPayoutNotice(res.ok ? 'Payout request queued for manual finance review.' : res.error || 'Payout failed.');
  }

  async function handleSaveAdConfig(e: React.FormEvent) {
    e.preventDefault();
    const targetVideoId = adVideoId || creatorVideos[0]?.id || '';
    if (!targetVideoId) {
      setAdNotice('Select or publish a video first.');
      return;
    }
    const res = await onSaveAdPlacement({
      videoId: targetVideoId,
      adFormat,
      status: adStatus,
    });
    setAdNotice(res.message);
  }

  async function handleTestVast() {
    const targetVideoId = adVideoId || creatorVideos[0]?.id || '';
    const res = await onCheckVastReadiness({
      videoId: targetVideoId,
      adFormat,
      vastTagUrl: vastUrlInput.trim() || undefined,
    });
    setAdNotice(res.message);
  }

  async function handleSaveCustomChannelTag() {
    setAdTagSaving(true);
    setAdNotice(null);
    try {
      const res = await onSaveChannelAdTag(vastUrlInput.trim());
      setAdNotice(res.message);
    } finally {
      setAdTagSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="bg-gradient-to-br from-[#0B1E3B] to-[#112A52] rounded-2xl p-7 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#D9B45A]">
            NEXORA STUDIO · CHANNEL WORKSPACE
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.creatorTitle}</h1>
          <p className="text-sm text-slate-300 max-w-2xl">{t.creatorSubtitle}</p>
        </div>
        <div className="text-xs font-mono-tabular bg-white/10 border border-white/15 rounded-xl px-4 py-3 shrink-0">
          <p className="text-[#D9B45A] font-semibold">Channel Analytics</p>
          <p className="mt-1">{analyticsTotals.releaseCount} releases · {analyticsTotals.valid.toLocaleString()} clean views</p>
        </div>
      </section>

      {/* Wallet KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletGross}</span>
          <p className="text-2xl font-bold text-[#0B1E3B] font-mono-tabular">BDT {wallet.grossEarnedBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500 font-mono-tabular">Platform Fee: BDT {wallet.platformFeesBdt.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletAvailable}</span>
          <p className="text-2xl font-bold text-[#0B1E3B] font-mono-tabular">BDT {wallet.availableBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500 font-mono-tabular">Held: BDT {wallet.heldBdt.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletPending}</span>
          <p className="text-2xl font-bold text-[#9A7426] font-mono-tabular">BDT {wallet.pendingSettlementBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500">Flagged views excluded</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletWithdrawable}</span>
          <p className="text-2xl font-bold text-emerald-700 font-mono-tabular">BDT {wallet.withdrawableBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500 font-mono-tabular">Paid Out: BDT {wallet.paidOutBdt.toLocaleString()}</p>
        </div>
      </section>

      {/* Publish Video + KYC & Payout Forms */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Publish Video */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0B1E3B]">{t.publishVideoTitle}</h2>
          </div>

          <div className="p-4 bg-[#FAF6EC] border border-[#E9DFC4] rounded-xl space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0B1E3B]">
              <Sparkles className="w-4 h-4 text-[#9A7426]" />
              <span>Gemini AI Video Assistant (Server-Side API)</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="e.g., Bangladesh Sovereign Cloud & Creator Economy"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0B1E3B]"
              />
              <button
                type="button"
                onClick={() => void handleAiAssist()}
                disabled={aiBusy}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#C89F45] text-[#0B1E3B] rounded-lg hover:bg-[#B78F38] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {aiBusy ? 'Generating...' : 'AI Generate'}
              </button>
            </div>
            {aiNotice && <p className="text-xs text-[#0B1E3B]">{aiNotice}</p>}
          </div>

          <form onSubmit={handlePublishSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="vid-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Title (English)
                </label>
                <input
                  id="vid-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
                />
              </div>
              <div>
                <label htmlFor="vid-title-bn" className="block text-xs font-medium text-slate-700 mb-1">
                  শিরোনাম (বাংলা)
                </label>
                <input
                  id="vid-title-bn"
                  type="text"
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="vid-desc" className="block text-xs font-medium text-slate-700 mb-1">
                Description
              </label>
              <textarea
                id="vid-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="vid-cat" className="block text-xs font-medium text-slate-700 mb-1">
                  Category
                </label>
                <select
                  id="vid-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VideoCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="tech">Engineering</option>
                  <option value="music">Music</option>
                  <option value="education">Education</option>
                  <option value="documentary">Documentary</option>
                  <option value="business">Business</option>
                </select>
              </div>
              <div>
                <label htmlFor="vid-price" className="block text-xs font-medium text-slate-700 mb-1">
                  Pass Price (BDT)
                </label>
                <input
                  id="vid-price"
                  type="number"
                  min={0}
                  value={priceBdt}
                  onChange={(e) => setPriceBdt(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="vid-duration" className="block text-xs font-medium text-slate-700 mb-1">
                  Duration (sec)
                </label>
                <input
                  id="vid-duration"
                  type="number"
                  min={30}
                  value={durationSec}
                  onChange={(e) => setDurationSec(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <label htmlFor="vid-thumb" className="block text-xs font-medium text-slate-700 mb-1">
                Studio Cover Asset
              </label>
              <select
                id="vid-thumb"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {STUDIO_THUMBNAILS.map((item) => (
                  <option key={item.url} value={item.url}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="vid-file-upload" className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'bn' ? 'ভিডিও ফাইল আপলোড (.mp4, .webm)' : 'Upload Video File (.mp4, .webm)'}
              </label>
              <input
                id="vid-file-upload"
                type="file"
                accept="video/*"
                onChange={handleVideoFileSelect}
                className="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-200 file:text-xs file:font-medium file:bg-slate-100 file:text-[#0F1E36] hover:file:bg-slate-200 cursor-pointer"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] transition-colors cursor-pointer"
            >
              {t.publishVideoTitle}
            </button>
            {videoNotice && (
              <p className="text-xs text-[#0B1E3B] bg-[#FAF6EC] border border-[#E9DFC4] rounded-lg p-2.5">
                {videoNotice}
              </p>
            )}
          </form>
        </div>

        {/* KYC Metadata & Manual Payout */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#9A7426]" />
                <h2 className="text-base font-bold text-[#0B1E3B]">{t.kycTitle}</h2>
              </div>
              <span className="text-xs font-medium text-slate-700">
                Status: <strong>{creatorKyc?.status ?? 'not_submitted'}</strong>
              </span>
            </div>

            <div className="p-3 bg-[#FAF6EC] border border-[#E9DFC4] rounded-lg text-xs text-[#705318]">
              {t.kycWarning}
            </div>

            <form onSubmit={handleKycSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="kyc-entity" className="block text-xs font-medium text-slate-700 mb-1">
                    Legal Entity
                  </label>
                  <select
                    id="kyc-entity"
                    value={legalEntityType}
                    onChange={(e) => setLegalEntityType(e.target.value as LegalEntityType)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="individual">Individual Creator</option>
                    <option value="proprietorship">Sole Proprietorship</option>
                    <option value="ltd">Private Limited (Ltd.)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="kyc-channel" className="block text-xs font-medium text-slate-700 mb-1">
                    Manual Payout Channel
                  </label>
                  <select
                    id="kyc-channel"
                    value={payoutChannel}
                    onChange={(e) => setPayoutChannel(e.target.value as PayoutChannel)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="bkash_manual">bKash (Manual Review)</option>
                    <option value="nagad_manual">Nagad (Manual Review)</option>
                    <option value="bank_manual">BEFTN / NPSB Bank (Manual)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="kyc-biz" className="block text-xs font-medium text-slate-700 mb-1">
                    Studio / Business Name
                  </label>
                  <input
                    id="kyc-biz"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="kyc-ref" className="block text-xs font-medium text-slate-700 mb-1">
                    Masked Reference (no full numbers)
                  </label>
                  <input
                    id="kyc-ref"
                    type="text"
                    required
                    placeholder="e.g., bKash ***814"
                    value={maskedReference}
                    onChange={(e) => setMaskedReference(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={complianceAck}
                  onChange={(e) => setComplianceAck(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm no raw NID, TIN, or bank account numbers are entered here and understand payouts require manual verification.
                </span>
              </label>

              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] cursor-pointer"
              >
                Save KYC Metadata
              </button>
              {kycNotice && <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">{kycNotice}</p>}
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-[#9A7426]" />
              <h2 className="text-base font-bold text-[#0B1E3B]">{t.payoutTitle}</h2>
            </div>

            <form onSubmit={handlePayoutSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label htmlFor="payout-amt" className="block text-xs font-medium text-slate-700 mb-1">
                  Amount (BDT)
                </label>
                <input
                  id="payout-amt"
                  type="number"
                  min={500}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="payout-ch" className="block text-xs font-medium text-slate-700 mb-1">
                  Channel
                </label>
                <select
                  id="payout-ch"
                  value={payoutChannelInput}
                  onChange={(e) => setPayoutChannelInput(e.target.value as PayoutChannel)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="bkash_manual">bKash Manual</option>
                  <option value="nagad_manual">Nagad Manual</option>
                  <option value="bank_manual">Bank Manual</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="payout-ref" className="block text-xs font-medium text-slate-700 mb-1">
                  Masked Ref
                </label>
                <input
                  id="payout-ref"
                  type="text"
                  value={payoutMaskedRef}
                  onChange={(e) => setPayoutMaskedRef(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-12">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#C89F45] text-[#0B1E3B] rounded-lg hover:bg-[#B78F38] cursor-pointer"
                >
                  Submit Payout Request (Min BDT 500)
                </button>
              </div>
            </form>
            {payoutNotice && (
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">{payoutNotice}</p>
            )}
          </div>
        </div>
      </section>

      {/* Channel Video Management & Analytics */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0B1E3B]">Channel Video Management & Analytics</h2>
          </div>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {analyticsTotals.valid.toLocaleString()} clean · {analyticsTotals.flagged.toLocaleString()} flagged
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Release Title</th>
                <th className="py-2.5 pr-4 font-medium">Category</th>
                <th className="py-2.5 pr-4 font-medium text-right">Valid Views</th>
                <th className="py-2.5 pr-4 font-medium text-right">Flagged</th>
                <th className="py-2.5 pr-4 font-medium text-right">Pass (BDT)</th>
                <th className="py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {creatorVideos.map((vid) => (
                <tr key={vid.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-semibold text-[#0B1E3B]">{lang === 'bn' ? vid.titleBn : vid.title}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{vid.category}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-800">{vid.validViews.toLocaleString()}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-tabular text-amber-700">{vid.flaggedViews}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-700">{vid.priceBdt}</td>
                  <td className="py-2.5 font-mono-tabular text-emerald-700">{vid.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0B1E3B]">Creator Double-Entry Ledger</h2>
          </div>
          <span className="text-xs text-slate-500 font-mono-tabular">{creatorLedger.length} entries</span>
        </div>

        {creatorLedger.length === 0 ? (
          <p className="text-sm text-slate-500">{t.emptyLedger}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Entry Type</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Gross (BDT)</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Platform Fee</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Net Creator</th>
                  <th className="py-2.5 pr-4 font-medium">Reference & Note</th>
                  <th className="py-2.5 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody>
                {creatorLedger.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-medium text-[#0B1E3B]">{entry.entryType}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{entry.status}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-800">
                      {entry.grossBdt.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-600">
                      {entry.platformFeeBdt.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular font-semibold text-emerald-700">
                      {entry.netCreatorBdt.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{entry.note}</td>
                    <td className="py-2.5 text-right font-mono-tabular text-slate-500">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Video Ad Placement Readiness (GAM / IMA) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0B1E3B]">{t.adsTitle}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular">
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              Channel Tag: <strong>{channelCustomAdTagStatus}</strong>
            </span>
            <span className="px-2 py-0.5 rounded bg-[#FAF6EC] text-[#7A5B18] border border-[#E9DFC4]">
              Platform Fallback: <strong>{gamConfigured ? 'active' : 'optional'}</strong>
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {lang === 'bn'
            ? 'যে চ্যানেল খুলবে সে এখানে নিজের Google Ad Manager / VAST HTTPS ট্যাগ URL জমা দিতে পারবে। নিরাপত্তা ও নীতিমালা যাচাইয়ের পর ট্যাগটি অনুমোদিত হবে। GAM_VIDEO_AD_TAG শুধু প্ল্যাটফর্মের ডিফল্ট ব্যাকআপ হিসেবে কাজ করে।'
            : 'Each channel owner can submit their own public HTTPS Google Ad Manager / VAST tag URL here. Tags activate after platform review. GAM_VIDEO_AD_TAG serves strictly as the optional platform default fallback.'}
        </p>

        <p className="text-[11px] text-slate-500">{t.adsDisclaimer}</p>

        <form onSubmit={handleSaveAdConfig} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label htmlFor="ad-video" className="block text-xs font-medium text-slate-700 mb-1">
              Target Video
            </label>
            <select
              id="ad-video"
              value={adVideoId}
              onChange={(e) => setAdVideoId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {creatorVideos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ad-format" className="block text-xs font-medium text-slate-700 mb-1">
              Ad Slot
            </label>
            <select
              id="ad-format"
              value={adFormat}
              onChange={(e) => setAdFormat(e.target.value as AdFormat)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="pre_roll">pre_roll</option>
              <option value="mid_roll">mid_roll</option>
              <option value="sponsor_card">sponsor_card</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ad-status" className="block text-xs font-medium text-slate-700 mb-1">
              Status
            </label>
            <select
              id="ad-status"
              value={adStatus}
              onChange={(e) => setAdStatus(e.target.value as 'integration_ready' | 'paused')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="integration_ready">integration_ready</option>
              <option value="paused">paused</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="ad-vast-url" className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'bn' ? 'আপনার চ্যানেলের HTTPS VAST / GAM ট্যাগ URL' : 'Your Channel HTTPS VAST / GAM Tag URL'}
            </label>
            <input
              id="ad-vast-url"
              type="url"
              placeholder="https://pubads.g.doubleclick.net/gampad/ads..."
              value={vastUrlInput}
              onChange={(e) => setVastUrlInput(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
            />
          </div>
          <div className="sm:col-span-12 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={adTagSaving}
              onClick={() => void handleSaveCustomChannelTag()}
              className="px-4 py-2 text-xs font-semibold bg-[#C89F45] text-[#0B1E3B] rounded-lg hover:bg-[#B78F38] disabled:opacity-50 cursor-pointer"
            >
              {adTagSaving
                ? lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'
                : lang === 'bn' ? 'চ্যানেল Ad Tag জমা দিন' : 'Save Channel Ad Tag'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] cursor-pointer"
            >
              {t.adsSaveBtn}
            </button>
            <button
              type="button"
              onClick={() => void handleTestVast()}
              className="px-4 py-2 text-xs font-semibold bg-[#FAF6EC] text-[#8A6721] border border-[#E9DFC4] rounded-lg hover:bg-[#F3EBD6] cursor-pointer"
            >
              {t.adsTestBtn}
            </button>
          </div>
        </form>

        {adNotice && (
          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">{adNotice}</p>
        )}

        <div className="overflow-x-auto pt-2 border-t border-slate-100">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Video ID</th>
                <th className="py-2 pr-4 font-medium">Slot Format</th>
                <th className="py-2 pr-4 font-medium">GAM Env Tag</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {adPlacements.map((slot) => (
                <tr key={slot.id} className="border-b border-slate-100">
                  <td className="py-2 pr-4 font-mono-tabular text-[#0B1E3B]">{slot.videoId}</td>
                  <td className="py-2 pr-4 font-mono-tabular text-slate-700">{slot.adFormat}</td>
                  <td className="py-2 pr-4 text-slate-600">{slot.gamTagConfigured ? 'configured' : 'missing'}</td>
                  <td className="py-2 font-mono-tabular text-slate-800">{slot.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
