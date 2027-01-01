import React, { useMemo, useState } from 'react';
import {
  Film,
  Globe,
  Landmark,
  LayoutDashboard,
  MonitorPlay,
  Music2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { getCopy } from '../core/i18n';
import type { AdPlacement, Lang, VideoAsset, VideoCategory } from '../core/types';

export type ExploreTargetTab = 'creator' | 'music' | 'copyright' | 'domains' | 'admin';

interface VideoPlatformViewProps {
  lang: Lang;
  videos: VideoAsset[];
  adPlacements: AdPlacement[];
  gamConfigured: boolean;
  onRecordView: (
    video: VideoAsset,
    watchSeconds: number,
  ) => Promise<{ fraudStatus: string; riskScore: number; reasons: string[] }>;
  onSupportCreator: (
    video: VideoAsset,
    amountBdt: number,
    entryType?: 'viewer_tip' | 'channel_pass',
  ) => Promise<{ ok: boolean; message: string }>;
  onNavigate: (tab: ExploreTargetTab) => void;
}

const CATEGORIES: ReadonlyArray<'all' | VideoCategory> = [
  'all',
  'tech',
  'music',
  'education',
  'documentary',
  'business',
];

export const VideoPlatformView: React.FC<VideoPlatformViewProps> = ({
  lang,
  videos,
  adPlacements,
  gamConfigured,
  onRecordView,
  onSupportCreator,
  onNavigate,
}) => {
  const t = getCopy(lang);
  const [selectedCategory, setSelectedCategory] = useState<'all' | VideoCategory>('all');
  const [selectedChannel, setSelectedChannel] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideo, setActiveVideo] = useState<VideoAsset | null>(null);
  const [watchFeedback, setWatchFeedback] = useState<{ status: string; riskScore: number; reasons: string[] } | null>(
    null,
  );
  const [watchBusy, setWatchBusy] = useState(false);

  const [tipVideo, setTipVideo] = useState<VideoAsset | null>(null);
  const [tipEntryType, setTipEntryType] = useState<'viewer_tip' | 'channel_pass'>('viewer_tip');
  const [tipAmount, setTipAmount] = useState('150');
  const [tipStatus, setTipStatus] = useState<string | null>(null);
  const [tipBusy, setTipBusy] = useState(false);

  const channels = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; count: number; totalViews: number; sampleVideo: VideoAsset }>();
    for (const v of videos) {
      if (v.status !== 'published') continue;
      const existing = map.get(v.creatorUid);
      if (existing) {
        existing.count += 1;
        existing.totalViews += v.validViews;
      } else {
        map.set(v.creatorUid, {
          uid: v.creatorUid,
          name: v.creatorName,
          count: 1,
          totalViews: v.validViews,
          sampleVideo: v,
        });
      }
    }
    return Array.from(map.values());
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (v.status !== 'published') return false;
      if (selectedCategory !== 'all' && v.category !== selectedCategory) return false;
      if (selectedChannel !== 'all' && v.creatorUid !== selectedChannel) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.titleBn.toLowerCase().includes(q) ||
        v.creatorName.toLowerCase().includes(q)
      );
    });
  }, [videos, selectedCategory, selectedChannel, searchQuery]);

  async function handleRecordSession(seconds: number) {
    if (!activeVideo) return;
    setWatchBusy(true);
    try {
      const result = await onRecordView(activeVideo, seconds);
      setWatchFeedback({
        status: result.fraudStatus,
        riskScore: result.riskScore,
        reasons: result.reasons,
      });
    } finally {
      setWatchBusy(false);
    }
  }

  async function handleTipSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tipVideo) return;
    const numericAmount = Number(tipAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 10) {
      setTipStatus(lang === 'bn' ? 'সর্বনিম্ন পরিমাণ ১০ টাকা।' : 'Minimum amount is BDT 10.');
      return;
    }
    setTipBusy(true);
    try {
      const res = await onSupportCreator(tipVideo, numericAmount, tipEntryType);
      setTipStatus(res.message);
    } finally {
      setTipBusy(false);
    }
  }

  function scrollToCatalog() {
    const el = document.getElementById('discover-catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="space-y-12">
      {/* Reference Screenshot Navy Blue + Gold Hero */}
      <section className="bg-[#162945] rounded-2xl px-8 py-11 sm:px-12 sm:py-14 text-white shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#C9A353]">
              {t.heroKicker}
            </p>
            <h1 className="text-4xl sm:text-[46px] font-extrabold tracking-tight leading-[1.08]">
              <span className="block text-white">{t.heroTitleLine1}</span>
              <span className="block text-[#DFB967]">{t.heroTitleLine2}</span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              {t.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="px-5 py-2.5 text-[13px] font-semibold bg-[#C9A353] hover:bg-[#BA9342] text-[#0F1E36] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.heroPrimaryCta}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('creator')}
                className="px-5 py-2.5 text-[13px] font-semibold bg-[#0F1F38] hover:bg-[#19335A] text-white border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.heroSecondaryCta}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center py-2 lg:py-0">
            <div
              className="w-56 h-56 sm:w-60 sm:h-60 rounded-full bg-white/[0.03] border border-white/[0.05] flex items-center justify-center"
              aria-hidden="true"
            >
              <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full border border-white/20 bg-[#182E4E]/70 flex items-center justify-center">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#DFB967]">N</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* THE PLATFORM · Ecosystem Cards matching reference screenshot */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9A7426]">
              {t.platformEyebrow}
            </p>
            <h2 className="text-[22px] font-bold tracking-tight text-[#0F1E36]">{t.platformHeading}</h2>
          </div>
          <span className="text-xs text-slate-500">{t.platformTagline}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={scrollToCatalog}
            className="text-left bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 hover:border-[#C89F45]/70 shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
                <Play className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#0F1E36]">{t.cardVideoTitle}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{t.cardVideoDesc}</p>
            </div>
            <div>
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase text-[#7A5B18] bg-[#FDF9EE] border border-[#E5D3A3] rounded-full px-2.5 py-0.5">
                {t.cardVideoBadge}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('creator')}
            className="text-left bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 hover:border-[#C89F45]/70 shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
                <LayoutDashboard className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#0F1E36]">{t.cardCreatorTitle}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{t.cardCreatorDesc}</p>
            </div>
            <div>
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase text-[#7A5B18] bg-[#FDF9EE] border border-[#E5D3A3] rounded-full px-2.5 py-0.5">
                {t.cardCreatorBadge}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('music')}
            className="text-left bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 hover:border-[#C89F45]/70 shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
                <Music2 className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#0F1E36]">{t.cardMusicTitle}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{t.cardMusicDesc}</p>
            </div>
            <div>
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase text-[#7A5B18] bg-[#FDF9EE] border border-[#E5D3A3] rounded-full px-2.5 py-0.5">
                {t.cardMusicBadge}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('copyright')}
            className="text-left bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 hover:border-[#C89F45]/70 shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#0F1E36]">{t.cardCopyrightTitle}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{t.cardCopyrightDesc}</p>
            </div>
            <div>
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase text-[#7A5B18] bg-[#FDF9EE] border border-[#E5D3A3] rounded-full px-2.5 py-0.5">
                {t.cardCopyrightBadge}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('domains')}
            className="text-left bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 hover:border-[#C89F45]/70 shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
                <Globe className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#0F1E36]">{t.cardDomainsTitle}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{t.cardDomainsDesc}</p>
            </div>
            <div>
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase text-[#7A5B18] bg-[#FDF9EE] border border-[#E5D3A3] rounded-full px-2.5 py-0.5">
                {t.cardDomainsBadge}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="text-left bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 hover:border-[#C89F45]/70 shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
                <Landmark className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#0F1E36]">{t.cardGovTitle}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{t.cardGovDesc}</p>
            </div>
            <div>
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase text-[#7A5B18] bg-[#FDF9EE] border border-[#E5D3A3] rounded-full px-2.5 py-0.5">
                {t.cardGovBadge}
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Featured Creator Channels & Subscription Passes */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-lg font-bold text-[#0B1E3B]">{t.channelsHeading}</h2>
          </div>
          {selectedChannel !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedChannel('all')}
              className="text-xs font-semibold text-[#9A7426] hover:underline cursor-pointer"
            >
              {lang === 'bn' ? 'সকল চ্যানেল দেখান' : 'Show all channels'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {channels.map((ch) => {
            const active = selectedChannel === ch.uid;
            return (
              <div
                key={ch.uid}
                className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                  active
                    ? 'border-[#C89F45] bg-[#FDF9EE]/60 shadow-xs'
                    : 'border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,30,54,0.03)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedChannel(active ? 'all' : ch.uid)}
                  className="text-left flex items-center gap-3 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-[#162945] text-[#DFB967] font-bold text-sm flex items-center justify-center shrink-0">
                    {ch.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F1E36] truncate">{ch.name}</p>
                    <p className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                      {ch.count} releases · {ch.totalViews.toLocaleString()} views
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipVideo(ch.sampleVideo);
                    setTipEntryType('channel_pass');
                    setTipAmount('199');
                    setTipStatus(null);
                  }}
                  className="w-full px-3.5 py-2 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.channelSubscribeBtn}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Video Discovery Catalog */}
      <section id="discover-catalog" className="space-y-5 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="Video categories"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-[#0F1E36] font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-[#0F1E36]'
                }`}
              >
                {t.categories[cat]}
              </button>
            ))}
          </div>

          <div className="w-full md:w-72">
            <label htmlFor="video-search" className="sr-only">
              {lang === 'bn' ? 'ভিডিও খুঁজুন' : 'Search videos'}
            </label>
            <input
              id="video-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'ভিডিও বা ক্রিয়েটর খুঁজুন...' : 'Search videos or creators...'}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1E36] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
            />
          </div>
        </div>

        {filteredVideos.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
            {t.emptyVideos}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => {
              const mins = Math.floor(video.durationSec / 60);
              const secs = String(video.durationSec % 60).padStart(2, '0');
              return (
                <article
                  key={video.id}
                  className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_1px_2px_rgba(15,30,54,0.03)] hover:border-[#C89F45]/70 transition-colors"
                >
                  <div>
                    <div className="relative aspect-video bg-[#162945] overflow-hidden">
                      {video.thumbnailUrl ? (
                        <img
                          src={video.thumbnailUrl}
                          alt={lang === 'bn' ? video.titleBn : video.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <Film className="w-8 h-8" />
                        </div>
                      )}
                      <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-[#0F1E36]/85 text-white text-[11px] font-mono-tabular">
                        {mins}:{secs}
                      </span>
                      {video.priceBdt > 0 && (
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#C9A353] text-[#0F1E36] text-[11px] font-bold font-mono-tabular">
                          BDT {video.priceBdt}
                        </span>
                      )}
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-[#0F1E36] truncate">{video.creatorName}</span>
                        <span className="whitespace-nowrap shrink-0 text-[#8A6721] font-medium">
                          {t.categories[video.category]}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#0F1E36] leading-snug line-clamp-2">
                        {lang === 'bn' ? video.titleBn : video.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {lang === 'bn' ? video.descriptionBn : video.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                      {video.validViews.toLocaleString()} {lang === 'bn' ? 'ভিউ' : 'views'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setTipVideo(video);
                          setTipEntryType('viewer_tip');
                          setTipAmount(video.priceBdt > 0 ? String(video.priceBdt) : '150');
                          setTipStatus(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-[#FDF9EE] text-[#7A5B18] border border-[#E5D3A3] rounded-lg hover:bg-[#F5EBD0] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        {t.tipCreator}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVideo(video);
                          setWatchFeedback(null);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {t.watchNow}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Platform Scope & Pre-Production Notice Card matching bottom reference section */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 shadow-[0_1px_2px_rgba(15,30,54,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-3 max-w-3xl">
            <h2 className="text-lg font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'প্ল্যাটফর্মের বর্তমান পরিসর' : 'Platform scope'}
            </h2>
            <p className="text-sm text-slate-600">
              {lang === 'bn'
                ? 'এটি লোকাল ফাউন্ডেশন বিল্ড, কোনো পাবলিক প্রোডাকশন সার্ভিস নয়।'
                : 'This is the local foundation build, not a public production service.'}
            </p>
            <p className="text-xs text-slate-500 leading-relaxed pt-1">
              {lang === 'bn'
                ? 'বাহ্যিক স্টোর ডেলিভারি, পেমেন্ট প্রসেসিং, লাইভ স্ট্রিমিং অবকাঠামো, ট্রান্সকোডিং ওয়ার্কার, অ্যাকুস্টিক ফিঙ্গারপ্রিন্টিং, লাইভ ডোমেইন রেজিস্ট্রার ও এক্সটার্নাল Content ID এই ফাউন্ডেশন প্যাকেজে যুক্ত নয়।'
                : 'External store delivery, live payment processing, live streaming infrastructure, transcoding workers, acoustic fingerprinting, live domain registrars and external Content ID access are not connected in this foundation package.'}
            </p>
          </div>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            {lang === 'bn' ? 'স্যান্ডবক্স · লোকাল ফাউন্ডেশন' : 'sandbox · local-foundation'}
          </span>
        </div>
      </section>

      {/* Active Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-[#08152B]/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? activeVideo.titleBn : activeVideo.title}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-[#9A7426] font-semibold">{activeVideo.creatorName}</p>
                <h3 className="text-lg font-bold text-[#0B1E3B]">
                  {lang === 'bn' ? activeVideo.titleBn : activeVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label={t.closePlayer}
                className="p-2 text-slate-500 hover:text-[#0B1E3B] rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#08152B] aspect-video">
              <video
                controls
                poster={activeVideo.thumbnailUrl}
                src={activeVideo.streamUrl}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-600">
                {lang === 'bn' ? activeVideo.descriptionBn : activeVideo.description}
              </p>

              {(() => {
                const slot = adPlacements.find((p) => p.videoId === activeVideo.id);
                return (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2">
                    <MonitorPlay className="w-4 h-4 text-[#9A7426] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-medium text-[#0B1E3B]">
                        {gamConfigured ? t.adPlayerNoticeReady : t.adPlayerNoticeNoGam}
                      </p>
                      {slot && (
                        <p className="font-mono-tabular text-slate-500">
                          Slot: {slot.adFormat} · Status: {slot.status} · GAM Tag:{' '}
                          {gamConfigured ? 'env_configured' : 'not_configured'}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={watchBusy}
                  onClick={() => void handleRecordSession(45)}
                  className="px-4 py-2 text-xs font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {t.recordWatchSignal}
                </button>
                <button
                  type="button"
                  disabled={watchBusy}
                  onClick={() => void handleRecordSession(6)}
                  className="px-4 py-2 text-xs font-medium bg-[#FAF6EC] text-[#8A6721] border border-[#E9DFC4] rounded-lg hover:bg-[#F3EBD6] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {t.simulateShortView}
                </button>
              </div>

              {watchFeedback && (
                <div
                  className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                    watchFeedback.status === 'clean'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  {watchFeedback.status === 'clean' ? (
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="font-medium">
                      {watchFeedback.status === 'clean' ? t.watchFeedbackClean : t.watchFeedbackFlagged}
                    </p>
                    <p className="font-mono-tabular text-slate-700">
                      Risk Score: {watchFeedback.riskScore}/100
                      {watchFeedback.reasons.length > 0 ? ` · Signals: ${watchFeedback.reasons.join(', ')}` : ''}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Viewer Support / Channel Pass Checkout Readiness Modal */}
      {tipVideo && (
        <div
          className="fixed inset-0 z-50 bg-[#08152B]/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.tipCreator}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0B1E3B]">
                {tipEntryType === 'channel_pass'
                  ? lang === 'bn'
                    ? 'চ্যানেল পাস (স্যান্ডবক্স)'
                    : 'Channel Pass Checkout (Sandbox)'
                  : t.tipCreator}
              </h3>
              <button
                type="button"
                onClick={() => setTipVideo(null)}
                aria-label="Close"
                className="p-1.5 text-slate-500 hover:text-[#0B1E3B] rounded-md hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              {tipVideo.creatorName} — {lang === 'bn' ? tipVideo.titleBn : tipVideo.title}
            </p>

            <div className="p-3 bg-[#FAF6EC] border border-[#E9DFC4] rounded-lg text-xs text-[#705318]">
              {t.tipNotice}
            </div>

            <form onSubmit={handleTipSubmit} className="space-y-4">
              <div>
                <label htmlFor="tip-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  {t.tipAmountLabel}
                </label>
                <input
                  id="tip-amount"
                  type="number"
                  min={10}
                  max={50000}
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
                />
              </div>
              <button
                type="submit"
                disabled={tipBusy}
                className="w-full py-2.5 text-sm font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {t.tipSubmit}
              </button>
            </form>

            {tipStatus && (
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                {tipStatus}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
