import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  BarChart3,
  DollarSign,
  ExternalLink,
  Film,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Music2,
  Palette,
  PlaySquare,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import { validateChannelInput, type LocalChannelProfile } from '../core/channel';
import { formatCompactCount, formatDuration } from '../core/engagement';
import { getChannelPath, getStudioPath, type StudioSectionKey } from '../core/routing';
import type {
  AdFormat,
  AdPlacement,
  ChannelAdTagStatus,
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
  VideoComment,
} from '../core/types';
import { CopyrightRightsView } from './CopyrightRightsView';
import { CreatorStudioView } from './CreatorStudioView';
import { MusicServicesView } from './MusicServicesView';
import { StudioSettingsModal, StudioUploadModal } from './studio/StudioModals';

interface StudioAppProps {
  lang: Lang;
  section: StudioSectionKey;
  isSignedIn: boolean;
  userEmail: string;
  channelProfile: LocalChannelProfile | null;
  currentUid: string;
  videos: VideoAsset[];
  comments: VideoComment[];
  ledgerEntries: LedgerEntry[];
  kycProfiles: KycProfile[];
  payoutRequests: PayoutRequest[];
  adPlacements: AdPlacement[];
  gamConfigured: boolean;
  musicReleases: MusicRelease[];
  rightsReferences: RightsReference[];
  onNavigatePath: (path: string) => void;
  onToggleLang: () => void;
  onOpenSignIn: () => void;
  onOpenCreateChannel: () => void;
  onSignOut: () => void;
  onUpdateChannelProfile: (next: LocalChannelProfile) => void;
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
  onDeleteVideo?: (videoId: string) => Promise<void>;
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
  onCheckRightsHash: (sha256: string) => Promise<any>;
}

export const StudioApp: React.FC<StudioAppProps> = ({
  lang,
  section,
  isSignedIn,
  userEmail,
  channelProfile,
  currentUid,
  videos,
  comments,
  ledgerEntries,
  kycProfiles,
  payoutRequests,
  adPlacements,
  gamConfigured,
  musicReleases,
  rightsReferences,
  onNavigatePath,
  onToggleLang,
  onOpenSignIn,
  onOpenCreateChannel,
  onSignOut,
  onUpdateChannelProfile,
  onSaveChannelAdTag,
  onPublishVideo,
  onDeleteVideo,
  onSubmitKyc,
  onRequestPayout,
  onSaveAdPlacement,
  onCheckVastReadiness,
  onCreateMusicRelease,
  onRegisterRightsReference,
  onCheckRightsHash,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(() =>
    typeof window !== 'undefined' && window.location.search.includes('upload=1'),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingDeleteVideo, setPendingDeleteVideo] = useState<VideoAsset | null>(null);
  const [deletingVideo, setDeletingVideo] = useState(false);
  const [currency, setCurrency] = useState<'BDT' | 'USD'>('BDT');
  const [studioQuery, setStudioQuery] = useState('');
  const [contentTab, setContentTab] = useState<'videos' | 'shorts' | 'posts' | 'playlists'>('videos');

  // Customisation form state
  const [editName, setEditName] = useState(channelProfile?.name ?? '');
  const [editHandle, setEditHandle] = useState(channelProfile?.handle ?? '');
  const [editBio, setEditBio] = useState(channelProfile?.bio ?? '');
  const [editCategory, setEditCategory] = useState<VideoCategory>(channelProfile?.category ?? 'music');
  const [customNote, setCustomNote] = useState<string | null>(null);

  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (channelProfile) {
      setEditName(channelProfile.name);
      setEditHandle(channelProfile.handle);
      setEditBio(channelProfile.bio);
      setEditCategory(channelProfile.category);
    }
  }, [channelProfile]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const channelVideos = useMemo(() => {
    const own = videos.filter((v) => v.creatorUid === currentUid);
    const list = own.length > 0 ? own : [];
    const q = studioQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (v) => v.title.toLowerCase().includes(q) || v.titleBn.toLowerCase().includes(q),
    );
  }, [videos, currentUid, studioQuery]);

  const totalViews = useMemo(
    () => channelVideos.reduce((acc, v) => acc + v.validViews, 0),
    [channelVideos],
  );
  const totalFlagged = useMemo(
    () => channelVideos.reduce((acc, v) => acc + v.flaggedViews, 0),
    [channelVideos],
  );
  const channelVideoIds = useMemo(() => new Set(channelVideos.map((v) => v.id)), [channelVideos]);
  const channelComments = useMemo(
    () => comments.filter((c) => channelVideoIds.has(c.mediaId)),
    [comments, channelVideoIds],
  );

  // Gate: Standalone Studio requires Sign In -> Create Channel first
  if (!isSignedIn || !channelProfile) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] text-[#0F1E36] flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigatePath('/')}
            className="text-lg font-extrabold tracking-tight flex items-baseline gap-1.5 cursor-pointer"
          >
            <span className="text-[#0F1E36]">NEXORA</span>
            <span className="text-[#C89F45]">Studio</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigatePath('/')}
            className="text-xs font-semibold text-slate-600 hover:text-[#0F1E36] cursor-pointer"
          >
            {lang === 'bn' ? 'NEXORA.TUBE-এ ফিরুন' : 'Back to NEXORA.TUBE'}
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FAF5E8] text-[#9A7426] flex items-center justify-center mx-auto">
              <Tv className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#0F1E36]">
              {!isSignedIn
                ? lang === 'bn'
                  ? 'NEXORA Studio-তে সাইন ইন করুন'
                  : 'Sign in to NEXORA Studio'
                : lang === 'bn'
                  ? 'প্রথমে আপনার চ্যানেল তৈরি করুন'
                  : 'Create your channel to open Studio'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {!isSignedIn
                ? lang === 'bn'
                  ? 'ভিডিও আপলোড, চ্যানেল পরিচালনা ও আয় দেখতে সাইন ইন করুন।'
                  : 'Sign in to upload videos, manage your channel, and track performance.'
                : lang === 'bn'
                  ? 'আপনার চ্যানেল নাম ও @হ্যান্ডেল সেট করলেই আলাদা Studio ড্যাশবোর্ড খুলে যাবে।'
                  : 'Set your channel name and @handle to unlock your dedicated Studio workspace.'}
            </p>
            <button
              type="button"
              onClick={!isSignedIn ? onOpenSignIn : onOpenCreateChannel}
              className="px-6 py-2.5 rounded-full bg-[#0F1E36] text-white text-sm font-semibold hover:bg-[#19335A] cursor-pointer"
            >
              {!isSignedIn
                ? lang === 'bn'
                  ? 'সাইন ইন করুন'
                  : 'Sign in'
                : lang === 'bn'
                  ? 'চ্যানেল তৈরি করুন'
                  : 'Create channel'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  const navItems: Array<{ key: StudioSectionKey; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { key: 'content', label: lang === 'bn' ? 'কন্টেন্ট' : 'Content', icon: <PlaySquare className="w-4 h-4 shrink-0" /> },
    { key: 'insights', label: lang === 'bn' ? 'ইনসাইটস' : 'Insights', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { key: 'community', label: lang === 'bn' ? 'কমিউনিটি' : 'Community', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
    { key: 'copyright', label: lang === 'bn' ? 'কপিরাইট' : 'Content detection', icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
    { key: 'earn', label: lang === 'bn' ? 'আয়' : 'Earn', icon: <DollarSign className="w-4 h-4 shrink-0" /> },
    { key: 'customisation', label: lang === 'bn' ? 'কাস্টমাইজেশন' : 'Customisation', icon: <Palette className="w-4 h-4 shrink-0" /> },
    { key: 'audio', label: lang === 'bn' ? 'অডিও লাইব্রেরি' : 'Audio library', icon: <Music2 className="w-4 h-4 shrink-0" /> },
  ];

  function handleSaveCustomisation(e: React.FormEvent) {
    e.preventDefault();
    const res = validateChannelInput({ name: editName, handle: editHandle, bio: editBio });
    if (!res.ok) {
      setCustomNote(res.error);
      return;
    }
    const updated: LocalChannelProfile = {
      ...channelProfile!,
      name: res.name,
      handle: res.handle,
      bio: res.bio,
      category: editCategory,
    };
    onUpdateChannelProfile(updated);
    setCustomNote(lang === 'bn' ? 'চ্যানেলের তথ্য সফলভাবে আপডেট হয়েছে।' : 'Channel profile updated successfully.');
  }

  const renderSidebar = (expanded: boolean) => (
    <div className="flex flex-col h-full py-4">
      {expanded && (
        <div className="flex flex-col items-center text-center px-4 pb-5 border-b border-slate-100">
          <div className="w-24 h-24 rounded-full bg-[#162945] text-[#DFB967] text-3xl font-extrabold flex items-center justify-center mb-3">
            {channelProfile.name.charAt(0).toUpperCase()}
          </div>
          <p className="text-xs font-semibold text-[#0F1E36]">
            {lang === 'bn' ? 'আপনার চ্যানেল' : 'Your channel'}
          </p>
          <p className="text-xs text-slate-500 truncate max-w-full mt-0.5">{channelProfile.name}</p>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5" aria-label="Studio navigation">
        {navItems.map((item) => {
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onNavigatePath(getStudioPath(item.key));
                setMobileMenuOpen(false);
              }}
              title={expanded ? undefined : item.label}
              className={`w-full flex items-center ${
                expanded ? 'gap-3.5 px-3.5 py-2.5 text-left' : 'justify-center py-3'
              } rounded-xl text-[13px] transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-100 text-[#0F1E36] font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F1E36]'
              }`}
            >
              <span className={active ? 'text-[#9A7426]' : 'text-slate-500'}>{item.icon}</span>
              {expanded && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 px-2 pt-2">
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
          title={expanded ? undefined : lang === 'bn' ? 'সেটিংস' : 'Settings'}
          className={`w-full flex items-center ${
            expanded ? 'gap-3.5 px-3.5 py-2.5 text-left' : 'justify-center py-3'
          } rounded-xl text-[13px] text-slate-600 hover:bg-slate-50 hover:text-[#0F1E36] cursor-pointer`}
        >
          <Settings className="w-4 h-4 text-slate-500 shrink-0" />
          {expanded && <span>{lang === 'bn' ? 'সেটিংস' : 'Settings'}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      {/* Standalone Studio Top Bar (YouTube Studio style) */}
      <header className="sticky top-0 z-40 h-16 bg-white border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                setMobileMenuOpen((p) => !p);
              } else {
                setSidebarOpen((p) => !p);
              }
            }}
            aria-label={lang === 'bn' ? 'মেনু' : 'Toggle Studio menu'}
            className="p-2 rounded-full hover:bg-slate-100 text-[#0F1E36] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigatePath('/studio')}
            className="text-lg font-extrabold tracking-tight flex items-baseline gap-1 cursor-pointer whitespace-nowrap"
          >
            <span className="text-[#0F1E36]">NEXORA</span>
            <span className="text-[#C89F45]">Studio</span>
          </button>
        </div>

        {/* Centered Studio Search */}
        <div className="hidden md:flex items-center flex-1 max-w-[480px] mx-auto">
          <div className="flex items-center w-full h-10 rounded-full border border-slate-300 bg-slate-50 focus-within:bg-white focus-within:border-[#0F1E36] px-4 gap-2.5">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={studioQuery}
              onChange={(e) => setStudioQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'আপনার চ্যানেলে খুঁজুন' : 'Search across your channel'}
              className="flex-1 bg-transparent text-sm text-[#0F1E36] placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Right Controls: + Create (opens Upload modal) & Studio Profile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F1E36] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#0F1E36]" />
            <span>{lang === 'bn' ? 'তৈরি করুন' : 'Create'}</span>
          </button>

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((p) => !p)}
              aria-label={lang === 'bn' ? 'চ্যানেল মেনু' : 'Channel menu'}
              className="w-9 h-9 rounded-full bg-[#162945] text-[#DFB967] font-bold text-sm flex items-center justify-center hover:ring-2 hover:ring-[#C89F45]/60 cursor-pointer"
            >
              {channelProfile.name.charAt(0).toUpperCase()}
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-50">
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#162945] text-[#DFB967] font-bold text-sm flex items-center justify-center shrink-0">
                    {channelProfile.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F1E36] truncate">{channelProfile.name}</p>
                    <p className="text-xs text-slate-500 truncate">@{channelProfile.handle}</p>
                  </div>
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigatePath(getChannelPath(channelProfile.handle));
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                  >
                    <Tv className="w-4 h-4 text-slate-500" />
                    <span>{lang === 'bn' ? 'আপনার চ্যানেল' : 'Your channel'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigatePath('/');
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4 text-slate-500" />
                    <span>NEXORA.TUBE</span>
                  </button>
                </div>
                <div className="border-t border-slate-100 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleLang();
                      setProfileOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#9A7426] hover:bg-slate-50 cursor-pointer"
                  >
                    {lang === 'en' ? 'Language: English → বাংলা' : 'ভাষা: বাংলা → English'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onSignOut();
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-3 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign out'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Studio Body */}
      <div className="flex flex-1 min-w-0">
        <aside
          className={`hidden lg:block shrink-0 border-r border-slate-200 bg-white sticky top-16 h-[calc(100vh-4rem)] transition-[width] duration-150 ${
            sidebarOpen ? 'w-[240px]' : 'w-[72px]'
          }`}
        >
          {renderSidebar(sidebarOpen)}
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
            <aside className="relative w-64 max-w-[82vw] bg-white h-full shadow-2xl z-10 flex flex-col">
              <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
                <span className="text-lg font-extrabold tracking-tight flex items-baseline gap-1">
                  <span className="text-[#0F1E36]">NEXORA</span>
                  <span className="text-[#C89F45]">Studio</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-full hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderSidebar(true)}</div>
            </aside>
          </div>
        )}

        <main className="flex-1 min-w-0 bg-[#F8F9FB] p-5 sm:p-8">
          {/* 1. DASHBOARD */}
          {section === 'dashboard' && (
            <div className="max-w-[1160px] space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-[#0F1E36]">
                  {lang === 'bn' ? 'চ্যানেল ড্যাশবোর্ড' : 'Channel dashboard'}
                </h1>
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0F1E36] text-white text-xs font-semibold hover:bg-[#19335A] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ভিডিও আপলোড করুন' : 'Upload videos'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Latest Upload Card */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <h2 className="text-base font-bold text-[#0F1E36]">
                    {lang === 'bn' ? 'সর্বশেষ আপলোড পারফরম্যান্স' : 'Latest upload performance'}
                  </h2>

                  {channelVideos.length === 0 ? (
                    <div className="py-8 text-center space-y-3 border border-dashed border-slate-300 rounded-xl">
                      <Film className="w-8 h-8 text-slate-400 mx-auto" />
                      <p className="text-xs text-slate-600">
                        {lang === 'bn'
                          ? 'এখানে পারফরম্যান্স দেখতে আপনার প্রথম ভিডিও আপলোড করুন।'
                          : 'Upload your first video to see live channel performance here.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setUploadOpen(true)}
                        className="px-4 py-2 rounded-full bg-[#0F1E36] text-white text-xs font-semibold cursor-pointer"
                      >
                        {lang === 'bn' ? 'ভিডিও আপলোড করুন' : 'Upload videos'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-[#162945]">
                        <img
                          src={channelVideos[0].thumbnailUrl}
                          alt={channelVideos[0].title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
                        <p className="absolute inset-x-3 bottom-2 text-xs font-semibold text-white truncate">
                          {lang === 'bn' ? channelVideos[0].titleBn : channelVideos[0].title}
                        </p>
                      </div>
                      <div className="space-y-2 text-xs tabular-nums">
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'bn' ? 'ভিউ' : 'Views'}</span>
                          <span className="font-semibold text-[#0F1E36]">{channelVideos[0].validViews}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'bn' ? 'মন্তব্য' : 'Comments'}</span>
                          <span className="font-semibold text-[#0F1E36]">
                            {comments.filter((c) => c.mediaId === channelVideos[0].id).length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'bn' ? 'স্ট্যাটাস' : 'Visibility'}</span>
                          <span className="font-semibold text-emerald-700">Public</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Channel Analytics Summary Card */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <h2 className="text-base font-bold text-[#0F1E36]">
                    {lang === 'bn' ? 'চ্যানেল অ্যানালিটিক্স' : 'Channel analytics'}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-100 pb-5 tabular-nums">
                    <div>
                      <p className="text-xs text-slate-500">{lang === 'bn' ? 'মোট ভিডিও' : 'Published videos'}</p>
                      <p className="text-3xl font-bold text-[#0F1E36] mt-1">{channelVideos.length}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{lang === 'bn' ? 'মোট বৈধ ভিউ' : 'Valid views'}</p>
                      <p className="text-3xl font-bold text-[#0F1E36] mt-1">{formatCompactCount(totalViews)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{lang === 'bn' ? 'মোট মন্তব্য' : 'Comments'}</p>
                      <p className="text-3xl font-bold text-[#0F1E36] mt-1">{channelComments.length}</p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-[#0F1E36]">
                        {lang === 'bn' ? 'শীর্ষ কন্টেন্ট' : 'Top content'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigatePath(getStudioPath('insights'))}
                        className="text-xs font-semibold text-[#9A7426] hover:underline cursor-pointer"
                      >
                        {lang === 'bn' ? 'বিস্তারিত দেখুন' : 'Go to insights'}
                      </button>
                    </div>
                    {channelVideos.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {lang === 'bn' ? 'এখনো কোনো ডেটা নেই।' : 'No uploads yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {channelVideos.slice(0, 4).map((v) => (
                          <div key={v.id} className="flex items-center justify-between gap-3 text-xs">
                            <span className="text-slate-700 truncate">{lang === 'bn' ? v.titleBn : v.title}</span>
                            <span className="font-semibold text-[#0F1E36] tabular-nums shrink-0">
                              {v.validViews.toLocaleString()} {lang === 'bn' ? 'ভিউ' : 'views'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. CONTENT TABLE (Matches YouTube Studio screenshot image_93f14724.png) */}
          {section === 'content' && (
            <div className="max-w-[1200px] space-y-5">
              <h1 className="text-2xl font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'চ্যানেল কন্টেন্ট' : 'Channel content'}
              </h1>

              <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto">
                {(['videos', 'shorts', 'posts', 'playlists'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setContentTab(tab)}
                    className={`pb-3 text-sm font-semibold border-b-2 whitespace-nowrap cursor-pointer ${
                      contentTab === tab
                        ? 'border-[#0F1E36] text-[#0F1E36]'
                        : 'border-transparent text-slate-500 hover:text-[#0F1E36]'
                    }`}
                  >
                    {tab === 'videos'
                      ? lang === 'bn' ? 'ভিডিও' : 'Videos'
                      : tab === 'shorts'
                        ? lang === 'bn' ? 'শর্টস' : 'Shorts'
                        : tab === 'posts'
                          ? lang === 'bn' ? 'পোস্ট' : 'Posts'
                          : lang === 'bn' ? 'প্লেলিস্ট' : 'Playlists'}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                {contentTab !== 'videos' || channelVideos.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <Film className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm text-slate-600">
                      {contentTab === 'videos'
                        ? lang === 'bn'
                          ? 'এখনো কোনো ভিডিও আপলোড করা হয়নি।'
                          : 'No videos uploaded to this channel yet.'
                        : lang === 'bn'
                          ? 'এই ট্যাবে এখনো কোনো কন্টেন্ট নেই।'
                          : `No ${contentTab} created yet.`}
                    </p>
                    {contentTab === 'videos' && (
                      <button
                        type="button"
                        onClick={() => setUploadOpen(true)}
                        className="px-5 py-2 rounded-full bg-[#0F1E36] text-white text-xs font-semibold cursor-pointer"
                      >
                        {lang === 'bn' ? 'ভিডিও আপলোড করুন' : 'Upload video'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-3 px-5 font-medium">{lang === 'bn' ? 'ভিডিও' : 'Video'}</th>
                          <th className="py-3 px-4 font-medium">{lang === 'bn' ? 'দৃশ্যমানতা' : 'Visibility'}</th>
                          <th className="py-3 px-4 font-medium">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                          <th className="py-3 px-4 font-medium text-right">{lang === 'bn' ? 'ভিউ' : 'Views'}</th>
                          <th className="py-3 px-4 font-medium text-right">{lang === 'bn' ? 'মন্তব্য' : 'Comments'}</th>
                          <th className="py-3 px-5 font-medium text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {channelVideos.map((vid) => (
                          <tr key={vid.id} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="py-3 px-5">
                              <div className="flex items-center gap-3.5 min-w-[260px]">
                                <button
                                  type="button"
                                  onClick={() => onNavigatePath(`/watch/${encodeURIComponent(vid.id)}`)}
                                  className="relative w-28 aspect-video rounded-lg overflow-hidden bg-[#162945] shrink-0 cursor-pointer"
                                >
                                  <img
                                    src={vid.thumbnailUrl}
                                    alt={vid.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-white text-[10px] tabular-nums">
                                    {formatDuration(vid.durationSec)}
                                  </span>
                                </button>
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold text-[#0F1E36] truncate max-w-[320px]">
                                    {lang === 'bn' ? vid.titleBn : vid.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 line-clamp-1 max-w-[320px]">
                                    {lang === 'bn' ? vid.descriptionBn : vid.description}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-emerald-700 font-medium whitespace-nowrap">Public</td>
                            <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                              {new Date(vid.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#0F1E36] tabular-nums">
                              {vid.validViews.toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                              {comments.filter((c) => c.mediaId === vid.id).length}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              {onDeleteVideo && vid.creatorUid === currentUid && (
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteVideo(vid)}
                                  aria-label={lang === 'bn' ? `${vid.titleBn} মুছুন` : `Delete ${vid.title}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. INSIGHTS */}
          {section === 'insights' && (
            <div className="max-w-[1160px] space-y-5">
              <h1 className="text-2xl font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'চ্যানেল ইনসাইটস' : 'Channel insights'}
              </h1>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">{lang === 'bn' ? 'বৈধ ভিউ' : 'Valid views'}</p>
                  <p className="text-2xl font-bold text-[#0F1E36] mt-1">{totalViews.toLocaleString()}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">{lang === 'bn' ? 'পর্যালোচনায় ভিউ' : 'Held / flagged views'}</p>
                  <p className="text-2xl font-bold text-amber-700 mt-1">{totalFlagged.toLocaleString()}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">{lang === 'bn' ? 'প্রকাশিত ভিডিও' : 'Published videos'}</p>
                  <p className="text-2xl font-bold text-[#0F1E36] mt-1">{channelVideos.length}</p>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-medium">{lang === 'bn' ? 'ভিডিও' : 'Video'}</th>
                      <th className="py-2.5 pr-4 font-medium text-right">{lang === 'bn' ? 'বৈধ ভিউ' : 'Valid'}</th>
                      <th className="py-2.5 font-medium text-right">{lang === 'bn' ? 'ফ্ল্যাগড' : 'Flagged'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {channelVideos.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-500">
                          {lang === 'bn' ? 'কোনো ডেটা নেই।' : 'Upload videos to view analytics.'}
                        </td>
                      </tr>
                    ) : (
                      channelVideos.map((v) => (
                        <tr key={v.id} className="border-b border-slate-100">
                          <td className="py-2.5 pr-4 font-medium text-[#0F1E36]">{lang === 'bn' ? v.titleBn : v.title}</td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">{v.validViews.toLocaleString()}</td>
                          <td className="py-2.5 text-right tabular-nums text-amber-700">{v.flaggedViews}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. COMMUNITY */}
          {section === 'community' && (
            <div className="max-w-3xl space-y-5">
              <h1 className="text-2xl font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'কমিউনিটি মন্তব্য' : 'Community'}
              </h1>
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {channelComments.length === 0 ? (
                  <p className="p-10 text-center text-sm text-slate-500">
                    {lang === 'bn' ? 'আপনার ভিডিওতে এখনো কোনো মন্তব্য আসেনি।' : 'No comments on your channel videos yet.'}
                  </p>
                ) : (
                  channelComments.map((c) => (
                    <div key={c.id} className="p-5 space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-bold text-[#0F1E36]">{c.authorName}</span>
                        <span className="text-slate-400 tabular-nums">{new Date(c.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm text-slate-700">{c.text}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 5. CONTENT DETECTION (COPYRIGHT) */}
          {section === 'copyright' && (
            <div className="max-w-[1160px]">
              <CopyrightRightsView
                lang={lang}
                rightsReferences={rightsReferences}
                onRegisterRightsReference={onRegisterRightsReference}
                onCheckRightsHash={onCheckRightsHash}
              />
            </div>
          )}

          {/* 6. EARN (Wallet, KYC, Payouts, Custom Channel Ad Tag, Ledger) */}
          {section === 'earn' && (
            <div className="max-w-[1160px]">
              <CreatorStudioView
                lang={lang}
                currentUid={currentUid}
                currentName={channelProfile.name}
                videos={videos}
                ledgerEntries={ledgerEntries}
                kycProfiles={kycProfiles}
                payoutRequests={payoutRequests}
                adPlacements={adPlacements}
                gamConfigured={gamConfigured}
                channelCustomAdTagUrl={channelProfile.customAdTagUrl}
                channelCustomAdTagStatus={channelProfile.customAdTagStatus}
                onSaveChannelAdTag={onSaveChannelAdTag}
                onPublishVideo={onPublishVideo}
                onSubmitKyc={onSubmitKyc}
                onRequestPayout={onRequestPayout}
                onSaveAdPlacement={onSaveAdPlacement}
                onCheckVastReadiness={onCheckVastReadiness}
              />
            </div>
          )}

          {/* 7. CUSTOMISATION */}
          {section === 'customisation' && (
            <div className="max-w-2xl space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h1 className="text-2xl font-bold text-[#0F1E36]">
                  {lang === 'bn' ? 'চ্যানেল কাস্টমাইজেশন' : 'Channel customisation'}
                </h1>
                <button
                  type="button"
                  onClick={() => onNavigatePath(getChannelPath(channelProfile.handle))}
                  className="text-xs font-semibold text-[#9A7426] hover:underline cursor-pointer"
                >
                  {lang === 'bn' ? 'চ্যানেল দেখুন' : 'View channel'}
                </button>
              </div>

              <form onSubmit={handleSaveCustomisation} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div>
                  <label htmlFor="cust-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'চ্যানেলের নাম' : 'Channel name'}
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="cust-handle" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'হ্যান্ডেল' : 'Handle'}
                  </label>
                  <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden">
                    <span className="px-3 py-2 bg-slate-50 text-slate-500 text-sm border-r border-slate-200">@</span>
                    <input
                      id="cust-handle"
                      type="text"
                      required
                      value={editHandle}
                      onChange={(e) => setEditHandle(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="cust-category" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'প্রধান ক্যাটাগরি' : 'Primary category'}
                  </label>
                  <select
                    id="cust-category"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as VideoCategory)}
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
                  <label htmlFor="cust-bio" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'বিবরণ' : 'Description'}
                  </label>
                  <textarea
                    id="cust-bio"
                    rows={4}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                {customNote && (
                  <p className="text-xs font-medium text-[#0F1E36] bg-[#FAF6EC] border border-[#E5D3A3] rounded-lg p-2.5">
                    {customNote}
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2 rounded-full bg-[#0F1E36] text-white text-xs font-semibold hover:bg-[#19335A] cursor-pointer"
                  >
                    {lang === 'bn' ? 'প্রকাশ করুন' : 'Publish'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 8. AUDIO LIBRARY (MUSIC RELEASES) */}
          {section === 'audio' && (
            <div className="max-w-[1160px]">
              <MusicServicesView
                lang={lang}
                currentName={channelProfile.name}
                musicReleases={musicReleases}
                onCreateMusicRelease={onCreateMusicRelease}
              />
            </div>
          )}
        </main>
      </div>

      {uploadOpen && (
        <StudioUploadModal
          lang={lang}
          onClose={() => setUploadOpen(false)}
          onNavigateTerms={() => onNavigatePath('/terms')}
          onPublishVideo={onPublishVideo}
        />
      )}

      {settingsOpen && (
        <StudioSettingsModal
          lang={lang}
          channelProfile={channelProfile}
          userEmail={userEmail}
          defaultCurrency={currency}
          onSaveCurrency={setCurrency}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {pendingDeleteVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'ভিডিও মুছবেন?' : 'Delete video?'}
          onClick={(e) => {
            if (!deletingVideo && e.target === e.currentTarget) setPendingDeleteVideo(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'ভিডিওটি স্থায়ীভাবে মুছবেন?' : 'Permanently delete this video?'}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? `"${pendingDeleteVideo.titleBn}" শুধুমাত্র আপনার অনুমতিতে স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফিরিয়ে আনা যাবে না।`
                : `"${pendingDeleteVideo.title}" will be permanently removed from your channel and the database.`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingVideo}
                onClick={() => setPendingDeleteVideo(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer disabled:opacity-50"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingVideo}
                onClick={async () => {
                  if (!onDeleteVideo) return;
                  setDeletingVideo(true);
                  try {
                    await onDeleteVideo(pendingDeleteVideo.id);
                    setPendingDeleteVideo(null);
                  } finally {
                    setDeletingVideo(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-full cursor-pointer disabled:opacity-50"
              >
                {deletingVideo
                  ? lang === 'bn'
                    ? 'মুছা হচ্ছে...'
                    : 'Deleting...'
                  : lang === 'bn'
                    ? 'হ্যাঁ, মুছুন'
                    : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
