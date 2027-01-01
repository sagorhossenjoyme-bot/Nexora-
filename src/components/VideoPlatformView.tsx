import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Film,
  MoreVertical,
  Smartphone,
} from 'lucide-react';
import { getChannelHandleForCreator } from '../core/channel';
import { formatCompactCount, formatDuration } from '../core/engagement';
import { getCopy } from '../core/i18n';
import type { Lang, ShortVideo, VideoAsset, VideoCategory } from '../core/types';

interface VideoPlatformViewProps {
  lang: Lang;
  videos: VideoAsset[];
  shorts: ShortVideo[];
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onWatchVideo: (videoId: string) => void;
  onOpenChannel: (handle: string) => void;
  onOpenShort: (shortId?: string) => void;
  onToggleSave?: (videoId: string) => void;
  savedIds?: string[];
  /** Optional channel UID filter when viewing /channels or selecting a channel chip */
  initialShowChannels?: boolean;
}

const CATEGORIES: ReadonlyArray<'all' | VideoCategory> = [
  'all',
  'music',
  'tech',
  'education',
  'documentary',
  'business',
];

function formatRelativeDate(iso: string, lang: Lang): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.max(0, Math.floor(diffMs / 86_400_000));
  if (days === 0) return lang === 'bn' ? 'আজ' : 'Today';
  if (days === 1) return lang === 'bn' ? '১ দিন আগে' : '1 day ago';
  if (days < 30) return lang === 'bn' ? `${days} দিন আগে` : `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return lang === 'bn' ? `${months} মাস আগে` : `${months} mo ago`;
  const years = Math.floor(months / 12);
  return lang === 'bn' ? `${years} বছর আগে` : `${years} yr ago`;
}

export const VideoPlatformView: React.FC<VideoPlatformViewProps> = ({
  lang,
  videos,
  shorts,
  searchQuery: externalSearchQuery,
  onSearchChange,
  onWatchVideo,
  onOpenChannel,
  onOpenShort,
  onToggleSave,
  savedIds = [],
  initialShowChannels = false,
}) => {
  const t = getCopy(lang);
  const [selectedCategory, setSelectedCategory] = useState<'all' | VideoCategory>('all');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [openMenuVideoId, setOpenMenuVideoId] = useState<string | null>(null);
  const searchQuery = externalSearchQuery ?? localSearchQuery;
  const setSearchQuery = onSearchChange ?? setLocalSearchQuery;

  const channels = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; name: string; handle: string; count: number; totalViews: number }
    >();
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
          handle: getChannelHandleForCreator(v.creatorName, v.creatorUid),
          count: 1,
          totalViews: v.validViews,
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
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.titleBn.toLowerCase().includes(q) ||
        v.creatorName.toLowerCase().includes(q)
      );
    });
  }, [videos, selectedCategory, searchQuery]);

  const hasAnyPublishedVideos = useMemo(
    () => videos.some((v) => v.status === 'published'),
    [videos],
  );

  if (!hasAnyPublishedVideos && shorts.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-sm text-slate-400">
          {lang === 'bn' ? 'এখনো কোনো ভিডিও প্রকাশ করা হয়নি।' : 'No videos published yet.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8" onClick={() => openMenuVideoId && setOpenMenuVideoId(null)}>
      {/* Optional full channels directory when visiting /channels */}
      {initialShowChannels && channels.length > 0 && (
        <section className="space-y-4">
          <h1 className="text-2xl font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'চ্যানেলসমূহ' : 'Channels'}
          </h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {channels.map((ch) => (
              <button
                key={ch.uid}
                type="button"
                onClick={() => onOpenChannel(ch.handle)}
                className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#C89F45] transition-colors flex items-center gap-3.5 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-full bg-[#162945] text-[#DFB967] font-bold text-base flex items-center justify-center shrink-0">
                  {ch.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F1E36] truncate">{ch.name}</p>
                  <p className="text-xs text-slate-500 truncate">
                    @{ch.handle} · {ch.count} {lang === 'bn' ? 'ভিডিও' : 'videos'} · {formatCompactCount(ch.totalViews)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Clean Category Chips Row (YouTube-style instant filtering) */}
      <section id="discover-catalog" className="space-y-5 scroll-mt-20">
        {hasAnyPublishedVideos && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full"
              role="tablist"
              aria-label="Video categories"
            >
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#0F1E36] text-white'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  {t.categories[cat]}
                </button>
              ))}
            </div>

            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-2.5 py-1 rounded-md bg-slate-100 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer whitespace-nowrap"
              >
                “{searchQuery.trim()}” ×
              </button>
            )}
          </div>
        )}

        {/* Clean 3-Column YouTube-style Video & Music Grid */}
        {filteredVideos.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-12 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0F1E36]">{t.emptyVideos}</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[#9A7426] hover:underline cursor-pointer"
            >
              {lang === 'bn' ? 'সব ভিডিও দেখান' : 'Reset filters'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8">
            {filteredVideos.map((video) => {
              const handle = getChannelHandleForCreator(video.creatorName, video.creatorUid);
              const isSaved = savedIds.includes(video.id);
              const menuOpen = openMenuVideoId === video.id;
              return (
                <article key={video.id} className="group flex flex-col gap-3">
                  {/* Thumbnail */}
                  <div className="relative aspect-video rounded-xl bg-[#162945] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onWatchVideo(video.id)}
                      className="w-full h-full block cursor-pointer"
                      aria-label={`${t.watchNow}: ${lang === 'bn' ? video.titleBn : video.title}`}
                    >
                      {video.thumbnailUrl ? (
                        <img
                          src={video.thumbnailUrl}
                          alt={lang === 'bn' ? video.titleBn : video.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[radial-gradient(ellipse_at_center,_#1B3458_0%,_#08152B_72%)] text-[#D9B66A]">
                          <Film className="w-8 h-8 opacity-90" />
                          <span className="text-[10px] font-bold tracking-[0.24em]">NEXORA</span>
                        </div>
                      )}
                    </button>
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-semibold tabular-nums pointer-events-none">
                      {formatDuration(video.durationSec)}
                    </span>
                  </div>

                  {/* Clean YouTube Metadata Row */}
                  <div className="flex gap-3 items-start px-0.5 relative">
                    <button
                      type="button"
                      onClick={() => onOpenChannel(handle)}
                      title={video.creatorName}
                      className="w-9 h-9 rounded-full bg-[#162945] text-[#DFB967] font-bold text-xs flex items-center justify-center shrink-0 cursor-pointer mt-0.5 hover:ring-2 hover:ring-[#C89F45]/60 transition-all"
                    >
                      {video.creatorName.charAt(0).toUpperCase()}
                    </button>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h2 className="text-[15px] font-semibold text-[#0F1E36] leading-snug line-clamp-2">
                        <button
                          type="button"
                          onClick={() => onWatchVideo(video.id)}
                          className="text-left hover:text-[#9A7426] transition-colors cursor-pointer"
                        >
                          {lang === 'bn' ? video.titleBn : video.title}
                        </button>
                      </h2>
                      <p className="text-[13px] text-slate-600 truncate">
                        <button
                          type="button"
                          onClick={() => onOpenChannel(handle)}
                          className="hover:text-[#0F1E36] cursor-pointer"
                        >
                          {video.creatorName}
                        </button>
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatCompactCount(video.validViews)}{' '}
                        {lang === 'bn' ? 'ভিউ' : video.validViews === 1 ? 'view' : 'views'}
                        <span aria-hidden="true"> · </span>
                        {formatRelativeDate(video.createdAt, lang)}
                      </p>
                    </div>

                    {onToggleSave && (
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuVideoId(menuOpen ? null : video.id);
                          }}
                          aria-label={lang === 'bn' ? 'আরও অপশন' : 'More actions'}
                          className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#0F1E36] cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {menuOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-20"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onToggleSave(video.id);
                                setOpenMenuVideoId(null);
                              }}
                              className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer"
                            >
                              {isSaved
                                ? lang === 'bn'
                                  ? 'সেভ তালিকা থেকে সরান'
                                  : 'Remove from Saved'
                                : lang === 'bn'
                                  ? 'পরে দেখার জন্য সেভ করুন'
                                  : 'Save to Watch later'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuVideoId(null);
                                onOpenChannel(handle);
                              }}
                              className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer"
                            >
                              {lang === 'bn' ? 'চ্যানেল দেখুন' : 'Go to channel'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Shorts Shelf */}
      {shorts.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-slate-200/80">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-[#9A7426]" />
              <h2 className="text-lg font-bold text-[#0F1E36]">{t.navShorts}</h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenShort()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A7426] hover:text-[#0F1E36] whitespace-nowrap cursor-pointer"
            >
              <span>{t.shortsViewAll}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {shorts.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => onOpenShort(sh.id)}
                className="text-left group cursor-pointer"
              >
                <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#162945]">
                  <img
                    src={sh.posterUrl}
                    alt={lang === 'bn' ? sh.titleBn : sh.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                  <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-semibold tabular-nums">
                    {formatDuration(sh.durationSec)}
                  </span>
                  <div className="absolute inset-x-3 bottom-3 space-y-0.5">
                    <p className="text-xs font-bold text-white leading-snug line-clamp-2">
                      {lang === 'bn' ? sh.titleBn : sh.title}
                    </p>
                    <p className="text-[11px] text-slate-200 tabular-nums">
                      {formatCompactCount(sh.views)} {lang === 'bn' ? 'ভিউ' : 'views'}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
