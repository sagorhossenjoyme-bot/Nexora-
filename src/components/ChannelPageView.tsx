import React, { useMemo, useState } from 'react';
import { Bell, Film, Search, Smartphone } from 'lucide-react';
import { formatCompactCount, formatDuration } from '../core/engagement';
import type { Lang, ShortVideo, VideoAsset } from '../core/types';

export interface PublicChannelInfo {
  uid: string;
  name: string;
  handle: string;
  bio: string;
  isOwner: boolean;
}

interface ChannelPageViewProps {
  lang: Lang;
  channel: PublicChannelInfo;
  videos: VideoAsset[];
  shorts: ShortVideo[];
  isSubscribed: boolean;
  onToggleSubscribe: (creatorUid: string) => void;
  onWatchVideo: (videoId: string) => void;
  onOpenShort: (shortId: string) => void;
  onCustomiseChannel: () => void;
  onManageVideos: () => void;
  onUploadVideo: () => void;
}

type ChannelTab = 'videos' | 'shorts' | 'about';

export const ChannelPageView: React.FC<ChannelPageViewProps> = ({
  lang,
  channel,
  videos,
  shorts,
  isSubscribed,
  onToggleSubscribe,
  onWatchVideo,
  onOpenShort,
  onCustomiseChannel,
  onManageVideos,
  onUploadVideo,
}) => {
  const [activeTab, setActiveTab] = useState<ChannelTab>('videos');
  const [bioExpanded, setBioExpanded] = useState(false);
  const [channelSearchOpen, setChannelSearchOpen] = useState(false);
  const [channelQuery, setChannelQuery] = useState('');

  const channelVideos = useMemo(() => {
    const q = channelQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (v.status !== 'published') return false;
      if (!q) return true;
      return v.title.toLowerCase().includes(q) || v.titleBn.toLowerCase().includes(q);
    });
  }, [videos, channelQuery]);

  const totalViews = useMemo(
    () => videos.reduce((acc, v) => acc + v.validViews, 0),
    [videos],
  );

  return (
    <div className="max-w-[1160px] mx-auto space-y-6">
      {/* Subtle Channel Banner */}
      <div className="h-32 sm:h-44 rounded-2xl bg-gradient-to-r from-[#0F1E36] via-[#1B3357] to-[#162945] flex items-end justify-end px-6 sm:px-8 pb-4 overflow-hidden">
        <p className="text-xs font-semibold tracking-wider text-[#DFB967]/85">
          @{channel.handle}
        </p>
      </div>

      {/* Channel Header (YouTube-style Avatar + Name + @handle + Bio + Actions) */}
      <section className="flex flex-col sm:flex-row items-start gap-5 sm:gap-7 px-1">
        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-[#162945] text-[#DFB967] text-4xl sm:text-5xl font-extrabold flex items-center justify-center shrink-0 ring-4 ring-white shadow-sm -mt-12 sm:-mt-16">
          {channel.name.charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0 space-y-2.5 pt-0.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1E36]">
            {channel.name}
          </h1>

          <p className="text-sm text-slate-600 tabular-nums">
            <span className="font-semibold text-[#0F1E36]">@{channel.handle}</span>
            <span aria-hidden="true"> · </span>
            {videos.length} {lang === 'bn' ? 'টি ভিডিও' : videos.length === 1 ? 'video' : 'videos'}
            <span aria-hidden="true"> · </span>
            {formatCompactCount(totalViews)} {lang === 'bn' ? 'ভিউ' : 'views'}
          </p>

          {channel.bio && (
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              {bioExpanded ? channel.bio : channel.bio.slice(0, 140)}
              {channel.bio.length > 140 && (
                <button
                  type="button"
                  onClick={() => setBioExpanded((p) => !p)}
                  className="ml-1.5 font-semibold text-[#0F1E36] hover:underline cursor-pointer"
                >
                  {bioExpanded
                    ? lang === 'bn'
                      ? 'কম দেখুন'
                      : 'Show less'
                    : lang === 'bn'
                      ? '...আরও'
                      : '...more'}
                </button>
              )}
            </p>
          )}

          {/* Action Buttons: Owner sees Customise channel + Manage videos; Viewer sees Subscribe */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {channel.isOwner ? (
              <>
                <button
                  type="button"
                  onClick={onCustomiseChannel}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-[13px] font-semibold text-[#0F1E36] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'চ্যানেল কাস্টমাইজ করুন' : 'Customise channel'}
                </button>
                <button
                  type="button"
                  onClick={onManageVideos}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-[13px] font-semibold text-[#0F1E36] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'ভিডিও পরিচালনা করুন' : 'Manage videos'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onToggleSubscribe(channel.uid)}
                className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isSubscribed
                    ? 'bg-slate-100 text-[#0F1E36] hover:bg-slate-200'
                    : 'bg-[#0F1E36] text-white hover:bg-[#19335A]'
                }`}
              >
                {isSubscribed && <Bell className="w-3.5 h-3.5 text-[#9A7426]" />}
                <span>
                  {isSubscribed
                    ? lang === 'bn'
                      ? 'সাবস্ক্রাইব করা আছে'
                      : 'Subscribed'
                    : lang === 'bn'
                      ? 'সাবস্ক্রাইব'
                      : 'Subscribe'}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Channel Navigation Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto">
        {(['videos', 'shorts', 'about'] as ChannelTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab
                ? 'border-[#0F1E36] text-[#0F1E36]'
                : 'border-transparent text-slate-600 hover:text-[#0F1E36]'
            }`}
          >
            {tab === 'videos'
              ? lang === 'bn'
                ? 'ভিডিও'
                : 'Videos'
              : tab === 'shorts'
                ? lang === 'bn'
                  ? 'শর্টস'
                  : 'Shorts'
                : lang === 'bn'
                  ? 'সম্পর্কে'
                  : 'About'}
          </button>
        ))}

        {activeTab === 'videos' && (
          <div className="flex items-center gap-2 pb-2 ml-2">
            {channelSearchOpen ? (
              <input
                type="search"
                autoFocus
                value={channelQuery}
                onChange={(e) => setChannelQuery(e.target.value)}
                onBlur={() => {
                  if (!channelQuery.trim()) setChannelSearchOpen(false);
                }}
                placeholder={lang === 'bn' ? 'চ্যানেলে খুঁজুন...' : 'Search channel...'}
                className="h-8 px-3 text-xs bg-slate-50 border border-slate-300 rounded-full focus:outline-none focus:ring-1 focus:ring-[#0F1E36]"
              />
            ) : (
              <button
                type="button"
                onClick={() => setChannelSearchOpen(true)}
                aria-label={lang === 'bn' ? 'চ্যানেলে ভিডিও খুঁজুন' : 'Search channel videos'}
                className="p-1.5 rounded-full text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Videos Tab */}
      {activeTab === 'videos' && (
        channelVideos.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-12 text-center space-y-3">
            <Film className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-[#0F1E36]">
              {channelQuery.trim()
                ? lang === 'bn'
                  ? 'কোনো ভিডিও পাওয়া যায়নি।'
                  : 'No videos match your search.'
                : lang === 'bn'
                  ? 'এই চ্যানেলে এখনো কোনো ভিডিও আপলোড করা হয়নি।'
                  : 'This channel has no videos yet.'}
            </p>
            {channel.isOwner && !channelQuery.trim() && (
              <button
                type="button"
                onClick={onUploadVideo}
                className="px-5 py-2 text-xs font-semibold bg-[#0F1E36] text-white rounded-full hover:bg-[#19335A] cursor-pointer"
              >
                {lang === 'bn' ? 'প্রথম ভিডিও আপলোড করুন' : 'Upload video'}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8">
            {channelVideos.map((video) => (
              <article key={video.id} className="group flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => onWatchVideo(video.id)}
                  className="relative aspect-video rounded-xl overflow-hidden bg-[#162945] block w-full cursor-pointer"
                >
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={lang === 'bn' ? video.titleBn : video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Film className="w-8 h-8" />
                    </div>
                  )}
                  <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-semibold tabular-nums">
                    {formatDuration(video.durationSec)}
                  </span>
                </button>
                <div className="space-y-0.5 px-0.5">
                  <h2 className="text-[15px] font-semibold text-[#0F1E36] leading-snug line-clamp-2">
                    <button
                      type="button"
                      onClick={() => onWatchVideo(video.id)}
                      className="text-left hover:text-[#9A7426] cursor-pointer"
                    >
                      {lang === 'bn' ? video.titleBn : video.title}
                    </button>
                  </h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatCompactCount(video.validViews)}{' '}
                    {lang === 'bn' ? 'ভিউ' : video.validViews === 1 ? 'view' : 'views'}
                    <span aria-hidden="true"> · </span>
                    {new Date(video.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {/* Shorts Tab */}
      {activeTab === 'shorts' && (
        shorts.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-12 text-center space-y-2">
            <Smartphone className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-600">
              {lang === 'bn' ? 'এই চ্যানেলে এখনো কোনো শর্টস নেই।' : 'No shorts published on this channel yet.'}
            </p>
          </div>
        ) : (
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
                  <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 to-transparent" />
                  <div className="absolute inset-x-3 bottom-3 space-y-0.5">
                    <p className="text-xs font-bold text-white line-clamp-2">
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
        )
      )}

      {/* About Tab */}
      {activeTab === 'about' && (
        <div className="max-w-2xl bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'চ্যানেল বিবরণ' : 'Description'}
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {channel.bio || (lang === 'bn' ? 'কোনো বিবরণ যুক্ত করা হয়নি।' : 'No channel description provided yet.')}
          </p>
          <div className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-4 text-xs text-slate-600 tabular-nums">
            <div>
              <span className="block text-slate-400">{lang === 'bn' ? 'হ্যান্ডেল' : 'Handle'}</span>
              <span className="font-semibold text-[#0F1E36]">@{channel.handle}</span>
            </div>
            <div>
              <span className="block text-slate-400">{lang === 'bn' ? 'মোট ভিউ' : 'Total views'}</span>
              <span className="font-semibold text-[#0F1E36]">{totalViews.toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
