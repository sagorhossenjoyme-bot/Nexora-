import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Pause,
  Play,
  Share2,
  ThumbsUp,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatCompactCount,
  formatDuration,
  formatRelativeDate,
  stepShortIndex,
  validateCommentText,
} from '../core/engagement';
import { getCopy } from '../core/i18n';
import type { Lang, ShortVideo, VideoAsset, VideoComment } from '../core/types';
import { SupportCreatorModal } from './SupportCreatorModal';

interface ShortsFeedViewProps {
  lang: Lang;
  shorts: ShortVideo[];
  activeShortId?: string;
  videos: VideoAsset[];
  likedIds: string[];
  savedIds: string[];
  likedCommentIds: string[];
  subscribedCreatorUids: string[];
  comments: VideoComment[];
  defaultAuthorName?: string;
  onSelectShort: (shortId: string) => void;
  onOpenFullVideo: (videoId: string) => void;
  onToggleLike: (mediaId: string) => void;
  onToggleSave: (mediaId: string) => void;
  onToggleSubscribe: (creatorUid: string) => void;
  onToggleCommentLike: (commentId: string) => void;
  onAddComment: (mediaId: string, authorName: string, text: string) => void;
  onSupportCreator: (
    video: VideoAsset,
    amountBdt: number,
    entryType: 'viewer_tip' | 'channel_pass',
  ) => Promise<{ ok: boolean; message: string }>;
}

export const ShortsFeedView: React.FC<ShortsFeedViewProps> = ({
  lang,
  shorts,
  activeShortId,
  videos,
  likedIds,
  savedIds,
  likedCommentIds,
  subscribedCreatorUids,
  comments,
  defaultAuthorName,
  onSelectShort,
  onOpenFullVideo,
  onToggleLike,
  onToggleSave,
  onToggleSubscribe,
  onToggleCommentLike,
  onAddComment,
  onSupportCreator,
}) => {
  const t = getCopy(lang);
  const videoRef = useRef<HTMLVideoElement>(null);

  const currentIndex = useMemo(() => {
    if (!activeShortId) return 0;
    const found = shorts.findIndex((s) => s.id === activeShortId);
    return found >= 0 ? found : 0;
  }, [shorts, activeShortId]);

  const activeShort = shorts[currentIndex] ?? shorts[0];

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [progressPct, setProgressPct] = useState(0);
  const [mediaError, setMediaError] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);

  const [commentAuthor, setCommentAuthor] = useState(defaultAuthorName ?? '');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);

  useEffect(() => {
    setProgressPct(0);
    setMediaError(false);
    setCopiedShare(false);
    setIsPlaying(false);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
  }, [activeShort?.id]);

  // Smooth preview loop timer when external video stream cannot load in offline/sandbox
  useEffect(() => {
    if (!mediaError || !isPlaying || !activeShort) return;
    const stepMs = 200;
    const stepPct = (stepMs / 1000 / Math.max(1, activeShort.durationSec)) * 100;
    const timer = window.setInterval(() => {
      setProgressPct((prev) => (prev + stepPct >= 100 ? 0 : prev + stepPct));
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [mediaError, isPlaying, activeShort]);

  // Keyboard navigation (ArrowUp / ArrowDown / Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIdx = stepShortIndex(currentIndex, 1, shorts.length);
        if (nextIdx !== currentIndex) onSelectShort(shorts[nextIdx].id);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIdx = stepShortIndex(currentIndex, -1, shorts.length);
        if (prevIdx !== currentIndex) onSelectShort(shorts[prevIdx].id);
      } else if (e.key === ' ') {
        e.preventDefault();
        void handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!activeShort) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        {t.emptyVideos}
      </div>
    );
  }

  const isLiked = likedIds.includes(activeShort.id);
  const isSaved = savedIds.includes(activeShort.id);
  const isSubscribed = subscribedCreatorUids.includes(activeShort.creatorUid);
  const shortComments = comments.filter((c) => c.mediaId === activeShort.id);

  const relatedVideo = activeShort.relatedVideoId
    ? videos.find((v) => v.id === activeShort.relatedVideoId)
    : undefined;

  const fallbackSupportVideo: VideoAsset = relatedVideo ?? {
    id: activeShort.id,
    creatorUid: activeShort.creatorUid,
    creatorName: activeShort.creatorName,
    title: activeShort.title,
    titleBn: activeShort.titleBn,
    description: activeShort.caption,
    descriptionBn: activeShort.captionBn,
    category: activeShort.category,
    thumbnailUrl: activeShort.posterUrl,
    streamUrl: activeShort.streamUrl,
    durationSec: activeShort.durationSec,
    priceBdt: 0,
    status: 'published',
    validViews: activeShort.views,
    flaggedViews: 0,
    createdAt: activeShort.createdAt,
    updatedAt: activeShort.createdAt,
  };

  async function handleTogglePlay() {
    if (mediaError) {
      setIsPlaying((prev) => !prev);
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }

  function handleToggleMute() {
    const next = !isMuted;
    setIsMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  }

  function handleStep(delta: number) {
    const nextIdx = stepShortIndex(currentIndex, delta, shorts.length);
    if (nextIdx !== currentIndex) {
      onSelectShort(shorts[nextIdx].id);
    }
  }

  async function handleShare() {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/shorts/${activeShort.id}`
        : `/shorts/${activeShort.id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard may be unavailable in restricted preview contexts
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2200);
  }

  function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    const checked = validateCommentText(commentDraft);
    if (!checked.ok) {
      setCommentError(
        lang === 'bn'
          ? 'পোস্ট করার আগে অন্তত ২ অক্ষরের মন্তব্য লিখুন (সর্বোচ্চ ৫০০ অক্ষর)।'
          : checked.error,
      );
      return;
    }
    onAddComment(activeShort.id, commentAuthor, checked.text);
    setCommentDraft('');
    setCommentError(null);
  }

  const displayTitle = lang === 'bn' ? activeShort.titleBn : activeShort.title;
  const displayCaption = lang === 'bn' ? activeShort.captionBn : activeShort.caption;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9A7426]">{t.shortsEyebrow}</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F1E36]">{t.shortsHeading}</h1>
        </div>
        <span className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
          {currentIndex + 1} / {shorts.length}
          <span className="hidden sm:inline"> · {lang === 'bn' ? '↑↓ বোতামে পরিবর্তন করুন' : 'Use ↑↓ keys to browse'}</span>
        </span>
      </div>

      {/* Main Theater Stage */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Centered Vertical 9:16 Player + Action Rail */}
        <div className={`${commentsOpen ? 'xl:col-span-5' : 'xl:col-span-7'} flex items-center justify-center gap-4`}>
          {/* Vertical 9:16 Frame */}
          <div className="relative w-full max-w-[390px] aspect-[9/16] max-h-[76vh] bg-[#08152B] rounded-2xl overflow-hidden shadow-lg border border-[#162945] sm:shrink-0">
            {!mediaError ? (
              <video
                ref={videoRef}
                poster={activeShort.posterUrl}
                src={activeShort.streamUrl}
                playsInline
                loop
                muted={isMuted}
                onClick={() => void handleTogglePlay()}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => {
                  const dur = e.currentTarget.duration || activeShort.durationSec;
                  if (dur > 0) setProgressPct(Math.min(100, (e.currentTarget.currentTime / dur) * 100));
                }}
                onError={() => setMediaError(true)}
                className="w-full h-full object-cover cursor-pointer"
              />
            ) : (
              <div
                className="relative w-full h-full cursor-pointer overflow-hidden"
                onClick={() => void handleTogglePlay()}
              >
                <img
                  src={activeShort.posterUrl}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-700 ${
                    isPlaying ? 'scale-[1.04]' : 'scale-100'
                  }`}
                />
              </div>
            )}

            {/* Measured Top Gradient Scrim + Top Bar */}
            <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-[#061020]/75 via-[#061020]/25 to-transparent p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleTogglePlay()}
                  aria-label={isPlaying ? 'Pause short' : 'Play short'}
                  className="w-9 h-9 rounded-full bg-[#0F1E36]/75 hover:bg-[#0F1E36] text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Unmute short' : 'Mute short'}
                  className="w-9 h-9 rounded-full bg-[#0F1E36]/75 hover:bg-[#0F1E36] text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>

              <span className="text-[11px] font-mono-tabular font-semibold text-white/95 tracking-wide">
                {formatDuration(activeShort.durationSec)}
              </span>
            </div>

            {/* Subtle Center Play Button while paused */}
            {!isPlaying && (
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                aria-label={lang === 'bn' ? 'শর্টস চালান' : 'Play short video'}
                className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#C9A353]/95 text-[#0F1E36] flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
              >
                <Play className="w-7 h-7 fill-current ml-0.5" />
              </button>
            )}

            {/* Mobile-only In-Frame Action Rail (prevents horizontal overflow on 390px screens) */}
            <div className="sm:hidden absolute right-2.5 bottom-36 flex flex-col items-center gap-2.5 z-10" aria-label="Mobile short actions">
              <button
                type="button"
                onClick={() => onToggleLike(activeShort.id)}
                aria-pressed={isLiked}
                aria-label={t.watchLike}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md ${
                    isLiked ? 'bg-[#C9A353] text-[#0F1E36]' : 'bg-[#0F1E36]/75 text-white'
                  }`}
                >
                  <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                </span>
                <span className="text-[10px] font-mono-tabular font-semibold text-white drop-shadow">
                  {formatCompactCount(activeShort.likes + (isLiked ? 1 : 0))}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCommentsOpen((prev) => !prev)}
                aria-label={t.watchCommentsTitle}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full bg-[#0F1E36]/75 text-white flex items-center justify-center shadow-md">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <span className="text-[10px] font-mono-tabular font-semibold text-white drop-shadow">
                  {shortComments.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSave(activeShort.id)}
                aria-label={isSaved ? t.watchSaved : t.watchSave}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md ${
                    isSaved ? 'bg-[#C9A353] text-[#0F1E36]' : 'bg-[#0F1E36]/75 text-white'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowSupportModal(true)}
                aria-label={t.tipCreator}
                className="w-10 h-10 rounded-full bg-[#C9A353] text-[#0F1E36] flex items-center justify-center shadow-md cursor-pointer"
              >
                <Wallet className="w-4 h-4" />
              </button>
            </div>

            {/* Measured Bottom Scrim + Creator Info & Caption */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061020]/95 via-[#061020]/65 to-transparent px-4 pr-14 sm:pr-4 pt-16 pb-5 space-y-2.5 text-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#162945] border border-[#DFB967]/50 text-[#DFB967] font-bold text-xs flex items-center justify-center shrink-0">
                    {activeShort.creatorName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{activeShort.creatorName}</p>
                    <p className="text-[11px] text-slate-300 font-mono-tabular whitespace-nowrap">
                      {formatCompactCount(activeShort.views)} {lang === 'bn' ? 'ভিউ' : 'views'} · {t.categories[activeShort.category]}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSubscribe(activeShort.creatorUid)}
                  className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSubscribed
                      ? 'bg-white/20 text-white hover:bg-white/30'
                      : 'bg-[#C9A353] text-[#0F1E36] hover:bg-[#BA9342]'
                  }`}
                >
                  {isSubscribed ? t.watchSubscribed : t.watchSubscribe}
                </button>
              </div>

              <div className="space-y-1">
                <h2 className="text-[15px] font-bold leading-snug text-white">{displayTitle}</h2>
                <p className="text-xs text-slate-200 leading-relaxed line-clamp-2">{displayCaption}</p>
              </div>

              {relatedVideo && (
                <button
                  type="button"
                  onClick={() => onOpenFullVideo(relatedVideo.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFB967] hover:text-white transition-colors cursor-pointer pt-0.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t.watchFullVideo}</span>
                </button>
              )}
            </div>

            {/* Bottom Gold Progress Line */}
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
              <div
                className="h-full bg-[#DFB967] transition-[width] duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Right Vertical Action Rail (Desktop / Tablet >= sm) */}
          <div className="hidden sm:flex flex-col items-center gap-3 shrink-0" aria-label="Short actions">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              disabled={currentIndex === 0}
              aria-label={lang === 'bn' ? 'আগের শর্টস' : 'Previous short'}
              className="w-11 h-11 rounded-full border border-slate-200 bg-white text-[#0F1E36] hover:bg-[#FAF6EC] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            >
              <ChevronUp className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => onToggleLike(activeShort.id)}
              aria-pressed={isLiked}
              aria-label={t.watchLike}
              className="flex flex-col items-center gap-1 cursor-pointer group"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors shadow-xs ${
                  isLiked
                    ? 'bg-[#FDF9EE] border-[#C89F45] text-[#8A6721]'
                    : 'bg-white border-slate-200 text-[#0F1E36] group-hover:bg-slate-50'
                }`}
              >
                <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
              </span>
              <span className="text-[11px] font-mono-tabular font-medium text-slate-600">
                {formatCompactCount(activeShort.likes + (isLiked ? 1 : 0))}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen((prev) => !prev)}
              aria-expanded={commentsOpen}
              aria-label={t.watchCommentsTitle}
              className="flex flex-col items-center gap-1 cursor-pointer group"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors shadow-xs ${
                  commentsOpen
                    ? 'bg-[#0F1E36] border-[#0F1E36] text-white'
                    : 'bg-white border-slate-200 text-[#0F1E36] group-hover:bg-slate-50'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-mono-tabular font-medium text-slate-600">{shortComments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(activeShort.id)}
              aria-pressed={isSaved}
              aria-label={isSaved ? t.watchSaved : t.watchSave}
              className="flex flex-col items-center gap-1 cursor-pointer group"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors shadow-xs ${
                  isSaved
                    ? 'bg-[#FDF9EE] border-[#C89F45] text-[#8A6721]'
                    : 'bg-white border-slate-200 text-[#0F1E36] group-hover:bg-slate-50'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              </span>
              <span className="text-[11px] font-medium text-slate-600">{isSaved ? t.watchSaved : t.watchSave}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label={t.watchShare}
              className="flex flex-col items-center gap-1 cursor-pointer group"
            >
              <span className="w-11 h-11 rounded-full border border-slate-200 bg-white text-[#0F1E36] group-hover:bg-slate-50 flex items-center justify-center transition-colors shadow-xs">
                {copiedShare ? <Check className="w-4 h-4 text-emerald-700" /> : <Share2 className="w-4 h-4" />}
              </span>
              <span className="text-[11px] font-medium text-slate-600">
                {copiedShare ? (lang === 'bn' ? 'কপি' : 'Copied') : t.watchShare}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              aria-label={t.tipCreator}
              className="flex flex-col items-center gap-1 cursor-pointer group"
            >
              <span className="w-11 h-11 rounded-full bg-[#C9A353] text-[#0F1E36] hover:bg-[#BA9342] flex items-center justify-center transition-colors shadow-xs">
                <Wallet className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-medium text-[#7A5B18]">{t.tipCreator}</span>
            </button>

            <button
              type="button"
              onClick={() => handleStep(1)}
              disabled={currentIndex === shorts.length - 1}
              aria-label={lang === 'bn' ? 'পরবর্তী শর্টস' : 'Next short'}
              className="w-11 h-11 rounded-full border border-slate-200 bg-white text-[#0F1E36] hover:bg-[#FAF6EC] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Comments Panel (opens cleanly beside the frame on xl screens, below on smaller viewports) */}
        {commentsOpen && (
          <section
            className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm"
            aria-label={t.watchCommentsTitle}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[#0F1E36]">
                {t.watchCommentsTitle}{' '}
                <span className="text-slate-500 font-mono-tabular font-medium">({shortComments.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                aria-label={lang === 'bn' ? 'মন্তব্য প্যানেল বন্ধ করুন' : 'Close comments'}
                className="p-1.5 text-slate-500 hover:text-[#0F1E36] rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCommentSubmit} className="space-y-2.5">
              <input
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder={t.watchCommentAuthorPlaceholder}
                aria-label={t.watchCommentAuthorPlaceholder}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-[#0F1E36] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => {
                    setCommentDraft(e.target.value);
                    if (commentError) setCommentError(null);
                  }}
                  placeholder={t.watchCommentPlaceholder}
                  aria-label={t.watchCommentPlaceholder}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-[#0F1E36] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] whitespace-nowrap cursor-pointer"
                >
                  {lang === 'bn' ? 'পোস্ট' : 'Post'}
                </button>
              </div>
              {commentError && <p className="text-xs text-red-700">{commentError}</p>}
            </form>

            {shortComments.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">{t.watchEmptyComments}</p>
            ) : (
              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                {shortComments.map((cmt) => {
                  const likedCmt = likedCommentIds.includes(cmt.id);
                  return (
                    <div key={cmt.id} className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#FAF5E8] text-[#7A5B18] font-bold text-xs flex items-center justify-center shrink-0">
                        {cmt.authorName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="font-semibold text-[#0F1E36] truncate">{cmt.authorName}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 shrink-0">{formatRelativeDate(cmt.createdAt, lang)}</span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{cmt.text}</p>
                        <button
                          type="button"
                          onClick={() => onToggleCommentLike(cmt.id)}
                          className={`inline-flex items-center gap-1 text-[11px] cursor-pointer ${
                            likedCmt ? 'text-[#8A6721] font-semibold' : 'text-slate-500 hover:text-[#0F1E36]'
                          }`}
                        >
                          <ThumbsUp className={`w-3 h-3 ${likedCmt ? 'fill-current' : ''}`} />
                          <span className="font-mono-tabular">{cmt.likes}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Right Shorts Queue Rail (always visible on xl, 2-col row on mobile/tablet) */}
        <aside className={`${commentsOpen ? 'xl:col-span-3' : 'xl:col-span-5'} space-y-3`}>
          <h2 className="text-sm font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'আরও শর্টস' : 'More in Shorts'}
          </h2>
          <div className={`grid gap-3 ${commentsOpen ? 'grid-cols-2 xl:grid-cols-1' : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-2'}`}>
            {shorts.map((item) => {
              const isCurrent = item.id === activeShort.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectShort(item.id)}
                  className={`text-left flex ${
                    commentsOpen ? 'xl:flex-row flex-col items-start gap-2.5' : 'flex-col gap-2'
                  } p-2 rounded-xl border transition-all cursor-pointer ${
                    isCurrent
                      ? 'border-[#C89F45] bg-[#FDF9EE]/70'
                      : 'border-slate-200 bg-white hover:border-[#C89F45]/60'
                  }`}
                >
                  <div
                    className={`relative rounded-lg overflow-hidden bg-[#162945] shrink-0 ${
                      commentsOpen ? 'w-full xl:w-16 aspect-[9/16]' : 'w-full aspect-[9/16]'
                    }`}
                  >
                    <img
                      src={item.posterUrl}
                      alt={lang === 'bn' ? item.titleBn : item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#0F1E36]/85 text-white text-[10px] font-mono-tabular">
                      {formatDuration(item.durationSec)}
                    </span>
                  </div>
                  <div className="min-w-0 space-y-0.5 px-0.5">
                    <p className="text-xs font-semibold text-[#0F1E36] leading-snug line-clamp-2">
                      {lang === 'bn' ? item.titleBn : item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono-tabular">
                      {formatCompactCount(item.views)} {lang === 'bn' ? 'ভিউ' : 'views'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {showSupportModal && (
        <SupportCreatorModal
          lang={lang}
          video={fallbackSupportVideo}
          initialEntryType="viewer_tip"
          onClose={() => setShowSupportModal(false)}
          onSubmit={onSupportCreator}
        />
      )}
    </div>
  );
};
