import React, { useMemo, useState } from 'react';
import { Film, MonitorPlay, Play, ShieldAlert, ShieldCheck, Wallet, X } from 'lucide-react';
import { getCopy } from '../core/i18n';
import type { AdPlacement, Lang, VideoAsset, VideoCategory } from '../core/types';

interface VideoPlatformViewProps {
  lang: Lang;
  videos: VideoAsset[];
  adPlacements: AdPlacement[];
  gamConfigured: boolean;
  onRecordView: (video: VideoAsset, watchSeconds: number) => Promise<{ fraudStatus: string; riskScore: number; reasons: string[] }>;
  onSupportCreator: (video: VideoAsset, amountBdt: number) => Promise<{ ok: boolean; message: string }>;
  onJumpToDomains: () => void;
}

const CATEGORIES: ReadonlyArray<'all' | VideoCategory> = ['all', 'tech', 'music', 'education', 'documentary', 'business'];

export const VideoPlatformView: React.FC<VideoPlatformViewProps> = ({
  lang,
  videos,
  adPlacements,
  gamConfigured,
  onRecordView,
  onSupportCreator,
  onJumpToDomains,
}) => {
  const t = getCopy(lang);
  const [selectedCategory, setSelectedCategory] = useState<'all' | VideoCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideo, setActiveVideo] = useState<VideoAsset | null>(null);
  const [watchFeedback, setWatchFeedback] = useState<{ status: string; riskScore: number; reasons: string[] } | null>(null);
  const [watchBusy, setWatchBusy] = useState(false);

  const [tipVideo, setTipVideo] = useState<VideoAsset | null>(null);
  const [tipAmount, setTipAmount] = useState('150');
  const [tipStatus, setTipStatus] = useState<string | null>(null);
  const [tipBusy, setTipBusy] = useState(false);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (v.status !== 'published') return false;
      if (selectedCategory !== 'all' && v.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.titleBn.toLowerCase().includes(q) ||
        v.creatorName.toLowerCase().includes(q)
      );
    });
  }, [videos, selectedCategory, searchQuery]);

  const featuredVideo = videos[0] ?? null;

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
      setTipStatus(lang === 'bn' ? 'সর্বনিম্ন সাপোর্ট পরিমাণ ১০ টাকা।' : 'Minimum support amount is BDT 10.');
      return;
    }
    setTipBusy(true);
    try {
      const res = await onSupportCreator(tipVideo, numericAmount);
      setTipStatus(res.message);
    } finally {
      setTipBusy(false);
    }
  }

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-teal-700 tracking-wide">{t.heroKicker}</p>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">{t.heroSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                if (featuredVideo) {
                  setActiveVideo(featuredVideo);
                  setWatchFeedback(null);
                }
              }}
              className="px-5 py-2.5 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.heroPrimaryCta}
            </button>
            <button
              type="button"
              onClick={onJumpToDomains}
              className="px-5 py-2.5 text-sm font-semibold bg-slate-100 text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.heroSecondaryCta}
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-64 lg:h-full min-h-[260px] rounded-lg overflow-hidden bg-slate-900 border border-slate-200">
            {featuredVideo ? (
              <img
                src={featuredVideo.thumbnailUrl}
                alt={lang === 'bn' ? featuredVideo.titleBn : featuredVideo.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-300">
                <Film className="w-10 h-10" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent flex flex-col justify-end p-5">
              {featuredVideo && (
                <div className="space-y-1">
                  <p className="text-xs text-slate-300">
                    {featuredVideo.creatorName} · {Math.round(featuredVideo.durationSec / 60)} {t.durationMin}
                  </p>
                  <p className="text-base font-semibold text-white">
                    {lang === 'bn' ? featuredVideo.titleBn : featuredVideo.title}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Video categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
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
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
        </div>

        {/* Video Grid */}
        {filteredVideos.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            {t.emptyVideos}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => (
              <article
                key={video.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-slate-900 overflow-hidden">
                    <img
                      src={video.thumbnailUrl}
                      alt={lang === 'bn' ? video.titleBn : video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                      <span>{video.creatorName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[video.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{Math.round(video.durationSec / 60)} {t.durationMin}</span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 leading-snug">
                      {lang === 'bn' ? video.titleBn : video.title}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {lang === 'bn' ? video.descriptionBn : video.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 font-mono-tabular">
                    {video.validViews.toLocaleString()} {t.viewsLabel}
                    {video.priceBdt > 0 ? ` · BDT ${video.priceBdt}` : ''}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setTipVideo(video);
                        setTipStatus(null);
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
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
                      className="px-3 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {t.watchNow}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Active Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? activeVideo.titleBn : activeVideo.title}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">{activeVideo.creatorName}</p>
                <h3 className="text-lg font-semibold text-slate-900">
                  {lang === 'bn' ? activeVideo.titleBn : activeVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label={t.closePlayer}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-950 aspect-video">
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
                    <MonitorPlay className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-medium text-slate-900">
                        {gamConfigured ? t.adPlayerNoticeReady : t.adPlayerNoticeNoGam}
                      </p>
                      {slot && (
                        <p className="font-mono-tabular text-slate-500">
                          Slot: {slot.adFormat} · Status: {slot.status} · GAM Tag: {gamConfigured ? 'env_configured' : 'not_configured'}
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
                  className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {t.recordWatchSignal}
                </button>
                <button
                  type="button"
                  disabled={watchBusy}
                  onClick={() => void handleRecordSession(6)}
                  className="px-4 py-2 text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200 rounded-lg hover:bg-amber-100 disabled:opacity-50 transition-colors cursor-pointer"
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

      {/* Viewer Tip / Checkout Readiness Modal */}
      {tipVideo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.tipCreator}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">{t.tipCreator}</h3>
              <button
                type="button"
                onClick={() => setTipVideo(null)}
                aria-label="Close"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              {tipVideo.creatorName} — {lang === 'bn' ? tipVideo.titleBn : tipVideo.title}
            </p>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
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
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <button
                type="submit"
                disabled={tipBusy}
                className="w-full py-2.5 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors cursor-pointer"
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
