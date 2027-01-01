import React, { useMemo, useState } from 'react';
import { Banknote, FileCheck2, Megaphone, Music2, ShieldCheck, Upload, Wallet } from 'lucide-react';
import { getCopy } from '../core/i18n';
import { computeWalletSummary, containsSensitiveIdentityNumber, validatePayoutRequest } from '../core/ledger';
import { isValidSha256, normalizeSha256, validateMusicReleaseInput } from '../core/rights';
import type {
  AdFormat,
  AdPlacement,
  KycProfile,
  Lang,
  LedgerEntry,
  LegalEntityType,
  MusicRelease,
  PayoutChannel,
  PayoutRequest,
  RightsReference,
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
  musicReleases: MusicRelease[];
  rightsReferences: RightsReference[];
  adPlacements: AdPlacement[];
  gamConfigured: boolean;
  onPublishVideo: (payload: {
    title: string;
    titleBn: string;
    description: string;
    descriptionBn: string;
    category: VideoCategory;
    priceBdt: number;
    durationSec: number;
    thumbnailUrl: string;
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
  onCreateMusicRelease: (payload: {
    artistName: string;
    title: string;
    titleBn: string;
    genre: string;
    rightsConfirmed: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRegisterRightsReference: (payload: {
    title: string;
    sha256: string;
    mediaType: 'audio' | 'video';
    rightsConfirmed: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onCheckRightsHash: (sha256: string) => Promise<{
    ok: boolean;
    sha256?: string;
    matchCount?: number;
    matches?: RightsReference[];
    exactFileOnlyDisclaimer?: string;
    error?: string;
  }>;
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
  musicReleases,
  rightsReferences,
  adPlacements,
  gamConfigured,
  onPublishVideo,
  onSubmitKyc,
  onRequestPayout,
  onCreateMusicRelease,
  onRegisterRightsReference,
  onCheckRightsHash,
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

  // Music release form state
  const [musicArtist, setMusicArtist] = useState(currentName);
  const [musicTitle, setMusicTitle] = useState('');
  const [musicTitleBn, setMusicTitleBn] = useState('');
  const [musicGenre, setMusicGenre] = useState('Bengali Acoustic');
  const [musicRightsConfirmed, setMusicRightsConfirmed] = useState(false);
  const [musicNotice, setMusicNotice] = useState<string | null>(null);

  // Rights SHA-256 registry form state
  const [rightsTitle, setRightsTitle] = useState('');
  const [rightsMediaType, setRightsMediaType] = useState<'audio' | 'video'>('audio');
  const [rightsSha256, setRightsSha256] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [rightsNotice, setRightsNotice] = useState<string | null>(null);
  const [rightsCheckResult, setRightsCheckResult] = useState<string | null>(null);

  // Ad placement readiness form state
  const [adVideoId, setAdVideoId] = useState(videos[0]?.id ?? '');
  const [adFormat, setAdFormat] = useState<AdFormat>('pre_roll');
  const [adStatus, setAdStatus] = useState<'integration_ready' | 'paused'>('integration_ready');
  const [vastUrlInput, setVastUrlInput] = useState('');
  const [adNotice, setAdNotice] = useState<string | null>(null);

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
    });
    setTitle('');
    setTitleBn('');
    setDescription('');
    setDescriptionBn('');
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

  async function handleMusicSubmit(e: React.FormEvent) {
    e.preventDefault();
    const check = validateMusicReleaseInput({
      artistName: musicArtist,
      title: musicTitle,
      genre: musicGenre,
      rightsConfirmed: musicRightsConfirmed,
    });
    if (!check.ok) {
      setMusicNotice(check.error || 'Invalid music release input.');
      return;
    }
    const res = await onCreateMusicRelease({
      artistName: musicArtist.trim(),
      title: musicTitle.trim(),
      titleBn: musicTitleBn.trim() || musicTitle.trim(),
      genre: musicGenre.trim(),
      rightsConfirmed: musicRightsConfirmed,
    });
    if (res.ok) {
      setMusicTitle('');
      setMusicTitleBn('');
      setMusicRightsConfirmed(false);
      setMusicNotice('Saved as draft_local. External music DSPs & Content ID are not connected.');
    } else {
      setMusicNotice(res.error || 'Failed to save music release draft.');
    }
  }

  async function handleFileHashSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const buf = await file.arrayBuffer();
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setRightsSha256(hex);
      if (!rightsTitle.trim()) {
        setRightsTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 120));
      }
      setRightsNotice(`Computed local SHA-256 in browser for ${file.name} (${file.size.toLocaleString()} bytes).`);
    }
  }

  async function handleRegisterRights(e: React.FormEvent) {
    e.preventDefault();
    if (!rightsConfirmed) {
      setRightsNotice('Confirm copyright ownership before registering a reference hash.');
      return;
    }
    if (rightsTitle.trim().length < 2) {
      setRightsNotice('Enter a reference title (at least 2 characters).');
      return;
    }
    const normalized = normalizeSha256(rightsSha256);
    if (!isValidSha256(normalized)) {
      setRightsNotice('Provide a valid 64-character SHA-256 hex digest or select a media file.');
      return;
    }
    const res = await onRegisterRightsReference({
      title: rightsTitle.trim(),
      sha256: normalized,
      mediaType: rightsMediaType,
      rightsConfirmed: true,
    });
    if (res.ok) {
      setRightsTitle('');
      setRightsConfirmed(false);
      setRightsNotice('SHA-256 reference saved to registry (exact-file matching only).');
    } else {
      setRightsNotice(res.error || 'Failed to register rights reference.');
    }
  }

  async function handleCheckRights() {
    const normalized = normalizeSha256(rightsSha256);
    if (!isValidSha256(normalized)) {
      setRightsCheckResult('Enter a valid 64-character SHA-256 hex digest or pick a media file first.');
      return;
    }
    const res = await onCheckRightsHash(normalized);
    if (!res.ok) {
      setRightsCheckResult(res.error || 'Hash verification request failed.');
      return;
    }
    if ((res.matchCount ?? 0) > 0 && res.matches) {
      const titles = res.matches.map((m) => `${m.title} (${m.id})`).join(', ');
      setRightsCheckResult(`Exact SHA-256 match found (${res.matchCount}): ${titles}. ${res.exactFileOnlyDisclaimer || ''}`);
    } else {
      setRightsCheckResult(`No exact SHA-256 match found in current registry. ${res.exactFileOnlyDisclaimer || ''}`);
    }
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

  return (
    <div className="space-y-8">
      <section className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">{t.creatorTitle}</h1>
        <p className="text-sm text-slate-600">{t.creatorSubtitle}</p>
      </section>

      {/* Wallet KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletGross}</span>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">BDT {wallet.grossEarnedBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500 font-mono-tabular">Platform Fee: BDT {wallet.platformFeesBdt.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletAvailable}</span>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">BDT {wallet.availableBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500 font-mono-tabular">Held: BDT {wallet.heldBdt.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletPending}</span>
          <p className="text-2xl font-bold text-amber-700 font-mono-tabular">BDT {wallet.pendingSettlementBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500">Flagged views excluded</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">{t.walletWithdrawable}</span>
          <p className="text-2xl font-bold text-teal-700 font-mono-tabular">BDT {wallet.withdrawableBdt.toLocaleString()}</p>
          <p className="text-xs text-slate-500 font-mono-tabular">Paid Out: BDT {wallet.paidOutBdt.toLocaleString()}</p>
        </div>
      </section>

      {/* Publish Video + KYC & Payout Forms */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Publish Video */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">{t.publishVideoTitle}</h2>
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
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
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
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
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
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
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

            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
            >
              {t.publishVideoTitle}
            </button>
            {videoNotice && <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-2.5">{videoNotice}</p>}
          </form>
        </div>

        {/* KYC Metadata & Manual Payout */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">{t.kycTitle}</h2>
              </div>
              <span className="text-xs font-medium text-slate-700">
                Status: <strong>{creatorKyc?.status ?? 'not_submitted'}</strong>
              </span>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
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
                className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Save KYC Metadata
              </button>
              {kycNotice && <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">{kycNotice}</p>}
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">{t.payoutTitle}</h2>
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
                  className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 cursor-pointer"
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

      {/* Immutable Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-slate-600" />
            <h2 className="text-base font-semibold text-slate-900">Creator Double-Entry Ledger</h2>
          </div>
          <span className="text-xs text-slate-500 font-mono-tabular">{creatorVideos.length} channel releases</span>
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
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{entry.entryType}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{entry.status}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-800">
                      {entry.grossBdt.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-600">
                      {entry.platformFeeBdt.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular font-semibold text-teal-800">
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

      {/* Music Releases + Exact-File Rights Registry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Music Release Drafts */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Music2 className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">{t.musicTitle}</h2>
          </div>
          <p className="text-xs text-slate-600">{t.musicSubtitle}</p>

          <form onSubmit={handleMusicSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mus-artist" className="block text-xs font-medium text-slate-700 mb-1">
                  Artist / Collective
                </label>
                <input
                  id="mus-artist"
                  type="text"
                  required
                  value={musicArtist}
                  onChange={(e) => setMusicArtist(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="mus-genre" className="block text-xs font-medium text-slate-700 mb-1">
                  Genre
                </label>
                <input
                  id="mus-genre"
                  type="text"
                  required
                  value={musicGenre}
                  onChange={(e) => setMusicGenre(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mus-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Track / Album Title (EN)
                </label>
                <input
                  id="mus-title"
                  type="text"
                  required
                  value={musicTitle}
                  onChange={(e) => setMusicTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="mus-title-bn" className="block text-xs font-medium text-slate-700 mb-1">
                  গানের শিরোনাম (বাংলা)
                </label>
                <input
                  id="mus-title-bn"
                  type="text"
                  value={musicTitleBn}
                  onChange={(e) => setMusicTitleBn(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={musicRightsConfirmed}
                onChange={(e) => setMusicRightsConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span>{t.musicRightsLabel}</span>
            </label>

            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 cursor-pointer"
            >
              {t.musicSubmit}
            </button>
            {musicNotice && (
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">{musicNotice}</p>
            )}
          </form>

          <div className="overflow-x-auto pt-2 border-t border-slate-100">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Title</th>
                  <th className="py-2 pr-3 font-medium">Artist</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {musicReleases.map((rel) => (
                  <tr key={rel.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-medium text-slate-900">{lang === 'bn' ? rel.titleBn : rel.title}</td>
                    <td className="py-2 pr-3 text-slate-600">{rel.artistName}</td>
                    <td className="py-2 pr-3 font-mono-tabular text-slate-700">{rel.distributionStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Exact-File SHA-256 Rights Registry */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">{t.rightsTitle}</h2>
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
            {t.rightsDisclaimer}
          </div>

          <form onSubmit={handleRegisterRights} className="space-y-3">
            <div>
              <label htmlFor="rights-file" className="block text-xs font-medium text-slate-700 mb-1">
                Compute Local SHA-256 from Media File (Browser WebCrypto)
              </label>
              <input
                id="rights-file"
                type="file"
                accept="audio/*,video/*"
                onChange={(e) => void handleFileHashSelect(e)}
                className="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-200 file:text-xs file:font-medium file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="rights-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Asset Title
                </label>
                <input
                  id="rights-title"
                  type="text"
                  value={rightsTitle}
                  onChange={(e) => setRightsTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="rights-type" className="block text-xs font-medium text-slate-700 mb-1">
                  Media Type
                </label>
                <select
                  id="rights-type"
                  value={rightsMediaType}
                  onChange={(e) => setRightsMediaType(e.target.value as 'audio' | 'video')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="audio">Audio</option>
                  <option value="video">Video</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="rights-sha" className="block text-xs font-medium text-slate-700 mb-1">
                Exact SHA-256 Digest (64 hex characters)
              </label>
              <input
                id="rights-sha"
                type="text"
                placeholder="e.g., e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
                value={rightsSha256}
                onChange={(e) => setRightsSha256(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={rightsConfirmed}
                onChange={(e) => setRightsConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span>{t.musicRightsLabel}</span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                {t.rightsRegisterBtn}
              </button>
              <button
                type="button"
                onClick={() => void handleCheckRights()}
                className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 cursor-pointer"
              >
                {t.rightsCheckBtn}
              </button>
            </div>
            {rightsNotice && (
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">{rightsNotice}</p>
            )}
            {rightsCheckResult && (
              <p className="text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-lg p-2.5">{rightsCheckResult}</p>
            )}
          </form>

          <div className="overflow-x-auto pt-2 border-t border-slate-100">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Reference</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 font-medium">SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {rightsReferences.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-medium text-slate-900">{item.title}</td>
                    <td className="py-2 pr-3 text-slate-600">{item.mediaType}</td>
                    <td className="py-2 font-mono-tabular text-slate-700">{item.sha256.slice(0, 16)}...</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Video Ad Placement Readiness (GAM / IMA) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">{t.adsTitle}</h2>
          </div>
          <span className="text-xs font-mono-tabular text-slate-600">
            GAM_VIDEO_AD_TAG: {gamConfigured ? 'configured_env' : 'missing_sandbox_only'}
          </span>
        </div>

        <p className="text-xs text-slate-600">{t.adsDisclaimer}</p>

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
              Optional HTTPS VAST Tag Check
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
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 cursor-pointer"
            >
              {t.adsSaveBtn}
            </button>
            <button
              type="button"
              onClick={() => void handleTestVast()}
              className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer"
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
                  <td className="py-2 pr-4 font-mono-tabular text-slate-900">{slot.videoId}</td>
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
