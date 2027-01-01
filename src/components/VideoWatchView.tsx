import {
  ArrowLeft,
  Bookmark,
  Check,
  Maximize,
  Minimize,
  MonitorPlay,
  Pause,
  Play,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ThumbsUp,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatCompactCount,
  formatDuration,
  formatRelativeDate,
  resolveBaseSubscriberCount,
  validateCommentText,
} from '../core/engagement';
import { getCopy } from '../core/i18n';
import type { AdPlacement, Lang, ShortVideo, VideoAsset, VideoComment } from '../core/types';
import { useNexoraSound } from '../lib/useNexoraSound';
import { SoundHdControl } from './SoundHdControl';
import { SupportCreatorModal } from './SupportCreatorModal';

interface VideoWatchViewProps {
  lang: Lang;
  video: VideoAsset;
  allVideos: VideoAsset[];
  shorts: ShortVideo[];
  adPlacements: AdPlacement[];
  gamConfigured: boolean;
  likedIds: string[];
  savedIds: string[];
  likedCommentIds: string[];
  subscribedCreatorUids: string[];
  comments: VideoComment[];
  defaultAuthorName?: string;
  onToggleLike: (mediaId: string) => void;
  onToggleSave: (mediaId: string) => void;
  onToggleSubscribe: (creatorUid: string) => void;
  onToggleCommentLike: (commentId: string) => void;
  onAddComment: (mediaId: string, authorName: string, text: string) => void;
  onSelectVideo: (videoId: string) => void;
  onSelectShort: (shortId: string) => void;
  onBack: () => void;
  onRecordView: (
    video: VideoAsset,
    watchSeconds: number,
  ) => Promise<{ fraudStatus: string; riskScore: number; reasons: string[] }>;
  onSupportCreator: (
    video: VideoAsset,
    amountBdt: number,
    entryType: 'viewer_tip' | 'channel_pass',
  ) => Promise<{ ok: boolean; message: string }>;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

export const VideoWatchView: React.FC<VideoWatchViewProps> = ({
  lang,
  video,
  allVideos,
  shorts,
  adPlacements,
  gamConfigured,
  likedIds,
  savedIds,
  likedCommentIds,
  subscribedCreatorUids,
  comments,
  defaultAuthorName,
  onToggleLike,
  onToggleSave,
  onToggleSubscribe,
  onToggleCommentLike,
  onAddComment,
  onSelectVideo,
  onSelectShort,
  onBack,
  onRecordView,
  onSupportCreator,
}) => {
  const t = getCopy(lang);
  const playerShellRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const sound = useNexoraSound(videoRef, video.streamUrl);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(video.durationSec);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [theaterMode, setTheaterMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoLoadError, setVideoLoadError] = useState(false);

  const [descExpanded, setDescExpanded] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [supportEntryType, setSupportEntryType] = useState<'viewer_tip' | 'channel_pass'>('viewer_tip');

  const [commentAuthor, setCommentAuthor] = useState(defaultAuthorName ?? '');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);

  const [watchBusy, setWatchBusy] = useState(false);
  const [watchFeedback, setWatchFeedback] = useState<{ status: string; riskScore: number; reasons: string[] } | null>(
    null,
  );

  // Reset player state when switching videos
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(video.durationSec);
    setVideoLoadError(false);
    setWatchFeedback(null);
    setCopiedShare(false);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.playbackRate = playbackRate;
    }
  }, [video.id, video.durationSec, playbackRate]);

  // Smooth local preview timer when external MP4 stream is unreachable offline/sandbox
  useEffect(() => {
    if (!videoLoadError || !isPlaying) return;
    const stepMs = 250;
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        const total = duration || video.durationSec;
        const next = prev + (stepMs / 1000) * playbackRate;
        if (next >= total) {
          setIsPlaying(false);
          return total;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [videoLoadError, isPlaying, duration, video.durationSec, playbackRate]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const isLiked = likedIds.includes(video.id);
  const isSaved = savedIds.includes(video.id);
  const isSubscribed = subscribedCreatorUids.includes(video.creatorUid);
  const baseSubscribers = resolveBaseSubscriberCount(video.creatorUid);
  const subscriberCount = baseSubscribers + (isSubscribed ? 1 : 0);

  const baseLikes = useMemo(() => {
    return Math.max(48, Math.round(video.validViews * 0.085));
  }, [video.validViews]);

  const videoComments = useMemo(
    () => comments.filter((c) => c.mediaId === video.id),
    [comments, video.id],
  );

  const upNextVideos = useMemo(
    () => allVideos.filter((v) => v.status === 'published' && v.id !== video.id),
    [allVideos, video.id],
  );

  const adSlot = adPlacements.find((p) => p.videoId === video.id);
  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  async function handleTogglePlay() {
    if (videoLoadError) {
      setIsPlaying((prev) => {
        if (!prev && currentTime >= (duration || video.durationSec)) {
          setCurrentTime(0);
        }
        return !prev;
      });
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      sound.resumeIfNeeded();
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

  function handleSeekBy(deltaSeconds: number) {
    const next = Math.max(0, Math.min(duration || video.durationSec, currentTime + deltaSeconds));
    if (videoRef.current && !videoLoadError) {
      videoRef.current.currentTime = next;
    }
    setCurrentTime(next);
  }

  function handleProgressClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * (duration || video.durationSec);
    if (videoRef.current) {
      videoRef.current.currentTime = targetSec;
    }
    setCurrentTime(targetSec);
  }

  function handleToggleMute() {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  }

  function handleVolumeChange(val: number) {
    setVolume(val);
    setIsMuted(val === 0);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
    }
  }

  function handleCycleSpeed() {
    const idx = SPEED_OPTIONS.indexOf(playbackRate as (typeof SPEED_OPTIONS)[number]);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
    if (videoRef.current) {
      videoRef.current.playbackRate = next;
    }
  }

  async function handleToggleFullscreen() {
    const shell = playerShellRef.current;
    if (!shell) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await shell.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  }

  async function handleShare() {
    const shareUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/watch/${video.id}` : `/watch/${video.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2400);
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
    onAddComment(video.id, commentAuthor, checked.text);
    setCommentDraft('');
    setCommentError(null);
  }

  async function handleRecordSession(seconds: number) {
    setWatchBusy(true);
    try {
      const result = await onRecordView(video, seconds);
      setWatchFeedback({
        status: result.fraudStatus,
        riskScore: result.riskScore,
        reasons: result.reasons,
      });
    } finally {
      setWatchBusy(false);
    }
  }

  const displayTitle = lang === 'bn' ? video.titleBn : video.title;
  const displayDesc = lang === 'bn' ? video.descriptionBn : video.description;

  const playerFrame = (
    <div
      ref={playerShellRef}
      className="relative bg-[#08152B] rounded-2xl shadow-md border border-[#162945] group"
    >
      <div className="relative aspect-video w-full bg-[#08152B] rounded-2xl">
        <div className="w-full h-full rounded-2xl overflow-hidden">
          {!videoLoadError ? (
            <video
              ref={videoRef}
              poster={video.thumbnailUrl}
              src={video.streamUrl}
              playsInline
              muted={isMuted}
              onClick={() => void handleTogglePlay()}
              onPlay={() => {
                sound.resumeIfNeeded();
                setIsPlaying(true);
              }}
              onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                setDuration(e.currentTarget.duration);
              }
              e.currentTarget.volume = volume;
              e.currentTarget.playbackRate = playbackRate;
            }}
            onError={() => setVideoLoadError(true)}
            className="w-full h-full object-contain cursor-pointer"
          />
        ) : (
          <div
            className="relative w-full h-full cursor-pointer overflow-hidden"
            onClick={() => void handleTogglePlay()}
          >
            {video.thumbnailUrl ? (
              <img
                src={video.thumbnailUrl}
                alt={displayTitle}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover transition-transform duration-700 ${
                  isPlaying ? 'scale-[1.03]' : 'scale-100'
                }`}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_at_center,_#1B3458_0%,_#08152B_72%)] text-[#D9B66A]">
                <MonitorPlay className="w-12 h-12 opacity-90" />
                <span className="text-xs font-bold tracking-[0.28em]">NEXORA</span>
              </div>
            )}
            <span className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-md bg-[#08152B]/75 text-slate-200 text-[11px] font-medium pointer-events-none">
              {lang === 'bn' ? 'প্রিভিউ প্লেব্যাক' : 'Preview playback'}
            </span>
          </div>
        )}
        </div>

        {/* Center Play Affordance when paused */}
        {!isPlaying && (
          <button
            type="button"
            onClick={() => void handleTogglePlay()}
            aria-label={lang === 'bn' ? 'ভিডিও চালান' : 'Play video'}
            className="absolute inset-0 flex items-center justify-center rounded-2xl bg-gradient-to-t from-[#08152B]/65 via-transparent to-[#08152B]/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB967]"
          >
            <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#C9A353] text-[#0F1E36] flex items-center justify-center shadow-lg transition-transform duration-150 group-hover:scale-105">
              <Play className="w-7 h-7 sm:w-8 sm:h-8 ml-0.5 fill-current" />
            </span>
          </button>
        )}

        {/* Custom Bottom Control Bar */}
        <div className="absolute inset-x-0 bottom-0 rounded-b-2xl bg-gradient-to-t from-[#061020]/95 via-[#061020]/70 to-transparent px-4 pt-8 pb-3 space-y-2">
          {/* Interactive Progress Scrubber */}
          <div
            role="slider"
            tabIndex={0}
            aria-label={lang === 'bn' ? 'ভিডিও অগ্রগতি' : 'Video progress'}
            aria-valuemin={0}
            aria-valuemax={Math.round(duration || video.durationSec)}
            aria-valuenow={Math.round(currentTime)}
            onClick={handleProgressClick}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') handleSeekBy(10);
              if (e.key === 'ArrowLeft') handleSeekBy(-10);
            }}
            className="h-2.5 flex items-center cursor-pointer group/bar"
          >
            <div className="w-full h-1 bg-white/25 rounded-full overflow-hidden group-hover/bar:h-1.5 transition-all">
              <div
                className="h-full bg-[#DFB967] rounded-full transition-[width] duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => handleSeekBy(-10)}
                aria-label={lang === 'bn' ? '১০ সেকেন্ড পেছনে' : 'Rewind 10 seconds'}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer hidden sm:inline-flex"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSeekBy(10)}
                aria-label={lang === 'bn' ? '১০ সেকেন্ড সামনে' : 'Forward 10 seconds'}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer hidden sm:inline-flex"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label={lang === 'bn' ? 'ভলিউম' : 'Volume'}
                  className="w-16 accent-[#DFB967] hidden md:block cursor-pointer"
                />
              </div>
              <span className="text-xs font-mono-tabular text-slate-200 pl-1 whitespace-nowrap">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <SoundHdControl
                lang={lang}
                settings={sound.settings}
                status={sound.status}
                onToggleEnabled={sound.toggleEnabled}
                onSelectPreset={sound.selectPreset}
                onSetEqBand={sound.setEqBand}
                onSetClearBass={sound.setClearBass}
                onSetClarity={sound.setClarity}
                onSetStereoWidth={sound.setStereoWidth}
                onToggleLoudnessNormalize={sound.toggleLoudnessNormalize}
                onReset={sound.resetSound}
              />
              <button
                type="button"
                onClick={handleCycleSpeed}
                aria-label={lang === 'bn' ? 'প্লেব্যাক গতি পরিবর্তন' : 'Playback speed'}
                className="px-2 py-1 text-xs font-mono-tabular text-slate-100 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {playbackRate}x
              </button>
              <button
                type="button"
                onClick={() => setTheaterMode((prev) => !prev)}
                aria-label={theaterMode ? t.watchDefaultMode : t.watchTheaterMode}
                title={theaterMode ? t.watchDefaultMode : t.watchTheaterMode}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors hidden lg:inline-flex cursor-pointer"
              >
                <RectangleHorizontal className={`w-4 h-4 ${theaterMode ? 'text-[#DFB967]' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const watchInfoAndComments = (
    <div className="space-y-6">
      {/* Title & Unboxed Quiet Metadata */}
      <div className="space-y-2">
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F1E36] leading-snug text-balance">
          {displayTitle}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-mono-tabular text-[#0F1E36] font-medium">
            {video.validViews.toLocaleString()} {lang === 'bn' ? 'ভিউ' : 'views'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{t.categories[video.category]}</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeDate(video.createdAt, lang)}</span>
          {video.priceBdt > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#8A6721] font-mono-tabular">
                {lang === 'bn' ? `প্রিমিয়াম BDT ${video.priceBdt}` : `Paid pass BDT ${video.priceBdt}`}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Channel Row + Viewer Action Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="flex items-center justify-between md:justify-start gap-4 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#162945] text-[#DFB967] font-bold text-base flex items-center justify-center shrink-0">
              {video.creatorName.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F1E36] truncate">{video.creatorName}</p>
              <p className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                {formatCompactCount(subscriberCount)} {lang === 'bn' ? 'সাবস্ক্রাইবার' : 'subscribers'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleSubscribe(video.creatorUid)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
              isSubscribed
                ? 'bg-slate-100 text-[#0F1E36] border border-slate-200 hover:bg-slate-200'
                : 'bg-[#0F1E36] text-white hover:bg-[#19335A]'
            }`}
          >
            {isSubscribed && <Check className="w-3.5 h-3.5 text-[#9A7426]" />}
            <span>{isSubscribed ? t.watchSubscribed : t.watchSubscribe}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleLike(video.id)}
            aria-pressed={isLiked}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
              isLiked
                ? 'bg-[#FDF9EE] border-[#C89F45] text-[#7A5B18]'
                : 'bg-white border-slate-200 text-[#0F1E36] hover:bg-slate-50'
            }`}
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
            <span className="font-mono-tabular">{formatCompactCount(baseLikes + (isLiked ? 1 : 0))}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleSave(video.id)}
            aria-pressed={isSaved}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
              isSaved
                ? 'bg-[#FDF9EE] border-[#C89F45] text-[#7A5B18]'
                : 'bg-white border-slate-200 text-[#0F1E36] hover:bg-slate-50'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? t.watchSaved : t.watchSave}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-[#0F1E36] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedShare ? t.watchCopied : t.watchShare}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSupportEntryType('viewer_tip');
              setShowSupportModal(true);
            }}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#C9A353] text-[#0F1E36] hover:bg-[#BA9342] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>{t.tipCreator}</span>
          </button>
        </div>
      </div>

      {/* Expandable Description & Ad Readiness Note */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 space-y-3">
        <p className={`text-sm text-slate-700 leading-relaxed max-w-3xl ${descExpanded ? '' : 'line-clamp-2'}`}>
          {displayDesc}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setDescExpanded((prev) => !prev)}
            className="text-xs font-semibold text-[#0F1E36] hover:text-[#9A7426] cursor-pointer"
          >
            {descExpanded ? t.watchDescriptionLess : t.watchDescriptionMore}
          </button>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <MonitorPlay className="w-3.5 h-3.5 text-[#9A7426] shrink-0" />
            <span>
              {gamConfigured ? t.adPlayerNoticeReady : t.adPlayerNoticeNoGam}
              {adSlot ? ` (${adSlot.adFormat})` : ''}
            </span>
          </div>
        </div>

        {descExpanded && (
          <div className="pt-3 border-t border-slate-200/80 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={watchBusy}
                onClick={() => void handleRecordSession(45)}
                className="px-3.5 py-2 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {t.recordWatchSignal}
              </button>
              <button
                type="button"
                disabled={watchBusy}
                onClick={() => void handleRecordSession(6)}
                className="px-3.5 py-2 text-xs font-medium bg-[#FAF6EC] text-[#7A5B18] border border-[#E5D3A3] rounded-lg hover:bg-[#F3EBD6] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {t.simulateShortView}
              </button>
            </div>
            {watchFeedback && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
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
                <div className="space-y-0.5">
                  <p className="font-medium">
                    {watchFeedback.status === 'clean' ? t.watchFeedbackClean : t.watchFeedbackFlagged}
                  </p>
                  <p className="font-mono-tabular">
                    Risk Score: {watchFeedback.riskScore}/100
                    {watchFeedback.reasons.length > 0 ? ` · ${watchFeedback.reasons.join(', ')}` : ''}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive Comments Section */}
      <section className="space-y-5 pt-2" aria-labelledby="watch-comments-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="watch-comments-heading" className="text-lg font-bold text-[#0F1E36]">
            {t.watchCommentsTitle}{' '}
            <span className="text-slate-500 font-mono-tabular text-base font-medium">
              ({videoComments.length})
            </span>
          </h2>
        </div>

        <form onSubmit={handleCommentSubmit} className="space-y-3 pb-4 border-b border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label htmlFor="watch-comment-author" className="sr-only">
                {t.watchCommentAuthorPlaceholder}
              </label>
              <input
                id="watch-comment-author"
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder={t.watchCommentAuthorPlaceholder}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1E36] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              />
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <label htmlFor="watch-comment-text" className="sr-only">
                {t.watchCommentPlaceholder}
              </label>
              <input
                id="watch-comment-text"
                type="text"
                value={commentDraft}
                onChange={(e) => {
                  setCommentDraft(e.target.value);
                  if (commentError) setCommentError(null);
                }}
                placeholder={t.watchCommentPlaceholder}
                className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1E36] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.watchCommentPost}
              </button>
            </div>
          </div>
          {commentError && <p className="text-xs text-red-700">{commentError}</p>}
        </form>

        {videoComments.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">{t.watchEmptyComments}</p>
        ) : (
          <div className="space-y-4">
            {videoComments.map((cmt) => {
              const likedCmt = likedCommentIds.includes(cmt.id);
              return (
                <div key={cmt.id} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#FAF5E8] text-[#7A5B18] font-bold text-xs flex items-center justify-center shrink-0">
                    {cmt.authorName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#0F1E36]">{cmt.authorName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">{formatRelativeDate(cmt.createdAt, lang)}</span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{cmt.text}</p>
                    <button
                      type="button"
                      onClick={() => onToggleCommentLike(cmt.id)}
                      className={`inline-flex items-center gap-1 text-xs cursor-pointer transition-colors pt-0.5 ${
                        likedCmt ? 'text-[#8A6721] font-semibold' : 'text-slate-500 hover:text-[#0F1E36]'
                      }`}
                    >
                      <ThumbsUp className={`w-3.5 h-3.5 ${likedCmt ? 'fill-current' : ''}`} />
                      <span className="font-mono-tabular">{cmt.likes}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  const sidebarContent = (
    <aside className="space-y-6" aria-label={t.watchUpNext}>
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[#0F1E36] tracking-tight">{t.watchUpNext}</h2>
        <div className="space-y-3">
          {upNextVideos.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectVideo(item.id)}
              className="w-full text-left flex gap-3 p-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer group"
            >
              <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-[#162945] shrink-0">
                <img
                  src={item.thumbnailUrl}
                  alt={lang === 'bn' ? item.titleBn : item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150"
                />
                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#0F1E36]/85 text-white text-[10px] font-mono-tabular">
                  {formatDuration(item.durationSec)}
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-[13px] font-semibold text-[#0F1E36] leading-snug line-clamp-2 group-hover:text-[#8A6721] transition-colors">
                  {lang === 'bn' ? item.titleBn : item.title}
                </h3>
                <p className="text-xs text-slate-500 truncate">{item.creatorName}</p>
                <p className="text-[11px] text-slate-500 font-mono-tabular">
                  {formatCompactCount(item.validViews)} {lang === 'bn' ? 'ভিউ' : 'views'}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Compact Related Shorts Shelf */}
      {shorts.length > 0 && (
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0F1E36] tracking-tight">{t.watchRelatedShorts}</h2>
            <button
              type="button"
              onClick={() => onSelectShort(shorts[0].id)}
              className="text-xs font-semibold text-[#9A7426] hover:text-[#0F1E36] whitespace-nowrap cursor-pointer"
            >
              {lang === 'bn' ? 'সব দেখুন' : 'View all'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {shorts.slice(0, 4).map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => onSelectShort(sh.id)}
                className="text-left space-y-1.5 group cursor-pointer"
              >
                <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#162945]">
                  <img
                    src={sh.posterUrl}
                    alt={lang === 'bn' ? sh.titleBn : sh.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
                  <span className="absolute bottom-2 left-2 right-2 text-[11px] font-semibold text-white line-clamp-2 leading-tight">
                    {lang === 'bn' ? sh.titleBn : sh.title}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F1E36] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.watchBackToExplore}</span>
        </button>
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {lang === 'bn' ? 'ভিডিও প্লেয়ার' : 'Video watch page'}
        </span>
      </div>

      {theaterMode ? (
        <div className="space-y-8">
          {playerFrame}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8">{watchInfoAndComments}</div>
            <div className="lg:col-span-4">{sidebarContent}</div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {playerFrame}
            {watchInfoAndComments}
          </div>
          <div className="lg:col-span-4">{sidebarContent}</div>
        </div>
      )}

      {showSupportModal && (
        <SupportCreatorModal
          lang={lang}
          video={video}
          initialEntryType={supportEntryType}
          onClose={() => setShowSupportModal(false)}
          onSubmit={onSupportCreator}
        />
      )}
    </div>
  );
};
