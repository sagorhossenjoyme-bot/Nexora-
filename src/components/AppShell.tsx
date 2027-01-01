import {
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  History,
  Home,
  LayoutDashboard,
  ListVideo,
  LogOut,
  Menu,
  Music2,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { LocalChannelProfile } from '../core/channel';
import { getCopy } from '../core/i18n';
import { getChannelPath, getPublicPath, getStudioPath, type PublicRouteKey } from '../core/routing';
import type { Lang } from '../core/types';

export interface SidebarSubscription {
  uid: string;
  name: string;
  handle: string;
}

interface AppShellProps {
  lang: Lang;
  activeRoute: PublicRouteKey;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onNavigatePath: (path: string) => void;
  onToggleLang: () => void;
  isSignedIn: boolean;
  userDisplayName: string;
  userEmail: string;
  channelProfile: LocalChannelProfile | null;
  subscriptions: SidebarSubscription[];
  onOpenSignIn: () => void;
  onOpenCreateChannel: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  lang,
  activeRoute,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onNavigatePath,
  onToggleLang,
  isSignedIn,
  userDisplayName,
  userEmail,
  channelProfile,
  subscriptions,
  onOpenSignIn,
  onOpenCreateChannel,
  onSignOut,
  children,
}) => {
  const t = getCopy(lang);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [moreExpanded, setMoreExpanded] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const createRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeRoute === 'watch') {
      setSidebarExpanded(false);
    }
  }, [activeRoute]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (createRef.current && !createRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function goToPath(path: string) {
    onNavigatePath(path);
    setMobileDrawerOpen(false);
    setCreateMenuOpen(false);
    setProfileMenuOpen(false);
  }

  function goTo(route: PublicRouteKey) {
    goToPath(getPublicPath(route));
  }

  function handleSearchForm(e: React.FormEvent) {
    e.preventDefault();
    onSearchSubmit(searchQuery);
    setMobileSearchOpen(false);
  }

  function handleCreateClick() {
    if (!isSignedIn) {
      onOpenSignIn();
      return;
    }
    if (!channelProfile) {
      onOpenCreateChannel();
      return;
    }
    setCreateMenuOpen((prev) => !prev);
  }

  const avatarInitial = (channelProfile?.name || userDisplayName || 'N').charAt(0).toUpperCase();

  const isHomeActive = activeRoute === 'home' || activeRoute === 'explore';

  const renderDrawerLinks = (expanded: boolean) => (
    <div className="flex flex-col h-full py-3 px-2.5 gap-3 overflow-y-auto">
      {/* Primary Public Feed Links */}
      <nav className="space-y-0.5" aria-label="Primary">
        <button
          type="button"
          onClick={() => goTo('home')}
          title={expanded ? undefined : lang === 'bn' ? 'হোম' : 'Home'}
          className={`w-full flex items-center ${
            expanded ? 'gap-4 px-3 py-2.5 text-left' : 'flex-col justify-center gap-1 px-1 py-2.5'
          } rounded-xl transition-colors cursor-pointer ${
            isHomeActive
              ? 'bg-slate-100 text-[#0F1E36] font-semibold'
              : 'text-slate-700 hover:bg-slate-100/70 hover:text-[#0F1E36]'
          }`}
        >
          <Home className={`w-5 h-5 shrink-0 ${isHomeActive ? 'text-[#0F1E36]' : 'text-slate-600'}`} />
          <span className={`${expanded ? 'text-[14px] truncate' : 'text-[10px] leading-tight'} whitespace-nowrap`}>
            {lang === 'bn' ? 'হোম' : 'Home'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => goTo('shorts')}
          title={expanded ? undefined : t.navShorts}
          className={`w-full flex items-center ${
            expanded ? 'gap-4 px-3 py-2.5 text-left' : 'flex-col justify-center gap-1 px-1 py-2.5'
          } rounded-xl transition-colors cursor-pointer ${
            activeRoute === 'shorts'
              ? 'bg-slate-100 text-[#0F1E36] font-semibold'
              : 'text-slate-700 hover:bg-slate-100/70 hover:text-[#0F1E36]'
          }`}
        >
          <Smartphone className={`w-5 h-5 shrink-0 ${activeRoute === 'shorts' ? 'text-[#0F1E36]' : 'text-slate-600'}`} />
          <span className={`${expanded ? 'text-[14px] truncate' : 'text-[10px] leading-tight'} whitespace-nowrap`}>
            {t.navShorts}
          </span>
        </button>
      </nav>

      {expanded && (
        <>
          {/* Section 2: You (History, Playlists, Watch Later) */}
          <div className="border-t border-slate-200/80 pt-3 space-y-0.5">
            {!isSignedIn ? (
              <div className="px-3 py-2 space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'bn'
                    ? 'লাইক, সেভ, সাবস্ক্রাইব ও নিজের চ্যানেল খুলতে সাইন ইন করুন।'
                    : 'Sign in to like videos, save playlists, subscribe, and create your channel.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onOpenSignIn();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-300 text-xs font-semibold text-[#0F1E36] hover:bg-[#FAF6EC] hover:border-[#C89F45] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#9A7426]" />
                  <span>{t.signIn}</span>
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => goTo('account')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[14px] font-semibold text-[#0F1E36] hover:bg-slate-100/70 transition-colors cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'আপনি' : 'You'}</span>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
                <button
                  type="button"
                  onClick={() => goToPath('/account')}
                  className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] text-slate-700 hover:bg-slate-100/70 cursor-pointer"
                >
                  <History className="w-4 h-4 text-slate-600 shrink-0" />
                  <span className="truncate">{lang === 'bn' ? 'হিস্ট্রি' : 'History'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToPath('/account')}
                  className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] text-slate-700 hover:bg-slate-100/70 cursor-pointer"
                >
                  <ListVideo className="w-4 h-4 text-slate-600 shrink-0" />
                  <span className="truncate">{lang === 'bn' ? 'প্লেলিস্ট' : 'Playlists'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToPath('/account')}
                  className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] text-slate-700 hover:bg-slate-100/70 cursor-pointer"
                >
                  <Clock className="w-4 h-4 text-slate-600 shrink-0" />
                  <span className="truncate">{lang === 'bn' ? 'পরে দেখবেন' : 'Watch Later'}</span>
                </button>

                {channelProfile ? (
                  <button
                    type="button"
                    onClick={() => goToPath(getChannelPath(channelProfile.handle))}
                    className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] text-slate-700 hover:bg-slate-100/70 cursor-pointer"
                  >
                    <Video className="w-4 h-4 text-[#9A7426] shrink-0" />
                    <span className="truncate">{lang === 'bn' ? 'আপনার চ্যানেল' : 'Your channel'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      onOpenCreateChannel();
                    }}
                    className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] font-semibold text-[#9A7426] hover:bg-[#FAF6EC] cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span className="truncate">{lang === 'bn' ? 'চ্যানেল তৈরি করুন' : 'Create channel'}</span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Section 3: Subscriptions */}
          {subscriptions.length > 0 && (
            <div className="border-t border-slate-200/80 pt-3 space-y-0.5">
              <p className="px-3 pb-1 text-[13px] font-semibold text-[#0F1E36]">
                {lang === 'bn' ? 'সাবস্ক্রিপশন' : 'Subscriptions'}
              </p>
              {subscriptions.map((sub) => (
                <button
                  key={sub.uid}
                  type="button"
                  onClick={() => goToPath(getChannelPath(sub.handle))}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] text-slate-700 hover:bg-slate-100/70 cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-full bg-[#162945] text-[#DFB967] text-[10px] font-bold flex items-center justify-center shrink-0">
                    {sub.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate">{sub.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* Section 4: Collapsible More (Explore, Music, Copyright — collapsed by default like YouTube) */}
          <div className="border-t border-slate-200/80 pt-3 space-y-0.5">
            <button
              type="button"
              onClick={() => setMoreExpanded((prev) => !prev)}
              aria-expanded={moreExpanded}
              className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-100/70 cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 text-slate-600 transition-transform ${moreExpanded ? 'rotate-180' : ''}`}
              />
              <span>{lang === 'bn' ? 'আরও' : 'More'}</span>
            </button>

            {moreExpanded && (
              <div className="space-y-0.5 pl-1">
                <button
                  type="button"
                  onClick={() => goTo('channels')}
                  className={`w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] cursor-pointer ${
                    activeRoute === 'channels'
                      ? 'bg-slate-100 text-[#0F1E36] font-semibold'
                      : 'text-slate-700 hover:bg-slate-100/70'
                  }`}
                >
                  <Compass className="w-4 h-4 text-slate-600 shrink-0" />
                  <span className="truncate">{lang === 'bn' ? 'সব চ্যানেল' : 'All channels'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => goTo('music')}
                  className={`w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] cursor-pointer ${
                    activeRoute === 'music'
                      ? 'bg-slate-100 text-[#0F1E36] font-semibold'
                      : 'text-slate-700 hover:bg-slate-100/70'
                  }`}
                >
                  <Music2 className="w-4 h-4 text-slate-600 shrink-0" />
                  <span className="truncate">{t.navMusic}</span>
                </button>
                {isSignedIn && channelProfile && (
                  <>
                    <button
                      type="button"
                      onClick={() => goToPath(getStudioPath('dashboard'))}
                      className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] text-slate-700 hover:bg-slate-100/70 cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4 text-[#9A7426] shrink-0" />
                      <span className="truncate">NEXORA Studio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => goTo('copyright')}
                      className={`w-full flex items-center gap-4 px-3 py-2 rounded-xl text-[13px] cursor-pointer ${
                        activeRoute === 'copyright'
                          ? 'bg-slate-100 text-[#0F1E36] font-semibold'
                          : 'text-slate-700 hover:bg-slate-100/70'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-slate-600 shrink-0" />
                      <span className="truncate">{t.navCopyright}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Quiet YouTube-style Footer Links */}
          <div className="mt-auto border-t border-slate-100 pt-3 px-3 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-slate-500">
              <button type="button" onClick={() => goTo('about')} className="hover:text-[#0F1E36] cursor-pointer">
                {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About'}
              </button>
              <button type="button" onClick={() => goTo('terms')} className="hover:text-[#0F1E36] cursor-pointer">
                {lang === 'bn' ? 'শর্তাবলি' : 'Terms'}
              </button>
              <button type="button" onClick={() => goTo('privacy')} className="hover:text-[#0F1E36] cursor-pointer">
                {lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleLang}
              className="text-[11px] font-semibold text-[#9A7426] hover:text-[#0F1E36] cursor-pointer"
            >
              {lang === 'en' ? 'বাংলা ভাষায় দেখুন' : 'Switch to English'}
            </button>
            <p className="text-[11px] text-slate-400">
              © {new Date().getFullYear()} NEXORA.TUBE
            </p>
          </div>
        </>
      )}

      {!expanded && (
        <div className="border-t border-slate-200/80 pt-2">
          <button
            type="button"
            onClick={() => {
              if (!isSignedIn) onOpenSignIn();
              else goTo('account');
            }}
            title={lang === 'bn' ? 'আপনি' : 'You'}
            className="w-full flex flex-col items-center justify-center gap-1 px-1 py-2.5 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <UserIcon className="w-5 h-5 text-slate-600" />
            <span className="text-[10px] leading-tight whitespace-nowrap">
              {lang === 'bn' ? 'আপনি' : 'You'}
            </span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      {/* Clean YouTube-Style Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-slate-200/80 px-3 sm:px-5 flex items-center justify-between gap-3 sm:gap-6">
        {mobileSearchOpen ? (
          <form onSubmit={handleSearchForm} className="flex items-center gap-2 w-full md:hidden">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              aria-label={lang === 'bn' ? 'সার্চ বন্ধ করুন' : 'Close search'}
              className="p-2 rounded-full hover:bg-slate-100 text-[#0F1E36] shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={lang === 'bn' ? 'ভিডিও বা গান খুঁজুন...' : 'Search'}
              className="flex-1 h-10 px-4 text-sm bg-slate-50 border border-slate-300 rounded-full focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
            />
            <button
              type="submit"
              aria-label={lang === 'bn' ? 'খুঁজুন' : 'Search'}
              className="p-2.5 rounded-full bg-[#0F1E36] text-white shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <>
            {/* Zone 1: Menu Toggle + Brand Wordmark */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                    setMobileDrawerOpen((prev) => !prev);
                  } else {
                    setSidebarExpanded((prev) => !prev);
                  }
                }}
                aria-label={lang === 'bn' ? 'মেনু টগল করুন' : 'Toggle navigation menu'}
                className="p-2 rounded-full text-[#0F1E36] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => goTo('home')}
                className="text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer flex items-baseline"
              >
                <span className="text-[#0F1E36]">{t.brandPrefix}</span>
                <span className="text-[#C89F45]">{t.brandSuffix}</span>
              </button>
            </div>

            {/* Zone 2: Centered Search Bar */}
            <form
              onSubmit={handleSearchForm}
              className="hidden md:flex items-center flex-1 max-w-[560px] mx-auto"
              role="search"
            >
              <div className="flex items-center w-full h-10 rounded-full border border-slate-300 bg-white focus-within:border-[#0F1E36] focus-within:ring-1 focus-within:ring-[#0F1E36] overflow-hidden transition-all">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={lang === 'bn' ? 'ভিডিও, গান বা চ্যানেল খুঁজুন' : 'Search'}
                  aria-label={lang === 'bn' ? 'ভিডিও খুঁজুন' : 'Search videos'}
                  className="flex-1 h-full px-4 text-sm bg-transparent text-[#0F1E36] placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label={lang === 'bn' ? 'খুঁজুন' : 'Submit search'}
                  className="h-full px-5 border-l border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </form>

            {/* Zone 3: Sign in | + Create + Avatar */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                aria-label={lang === 'bn' ? 'ভিডিও খুঁজুন' : 'Search'}
                className="md:hidden p-2 rounded-full text-[#0F1E36] hover:bg-slate-100 cursor-pointer"
              >
                <Search className="w-5 h-5" />
              </button>

              {!isSignedIn ? (
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-300 bg-white text-xs sm:text-[13px] font-semibold text-[#0F1E36] hover:bg-[#FAF6EC] hover:border-[#C89F45] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserIcon className="w-4 h-4 text-[#9A7426]" />
                  <span>{t.signIn}</span>
                </button>
              ) : (
                <>
                  <div className="relative" ref={createRef}>
                    <button
                      type="button"
                      onClick={handleCreateClick}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F1E36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-[#0F1E36]" />
                      <span className="hidden sm:inline">
                        {channelProfile
                          ? lang === 'bn'
                            ? 'তৈরি করুন'
                            : 'Create'
                          : lang === 'bn'
                            ? 'চ্যানেল খুলুন'
                            : 'Create channel'}
                      </span>
                    </button>

                    {createMenuOpen && channelProfile && (
                      <div className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-2xl shadow-lg py-1.5 z-50">
                        <button
                          type="button"
                          onClick={() => goToPath('/studio/content?upload=1')}
                          className="w-full text-left px-4 py-2.5 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                        >
                          <Video className="w-4 h-4 text-[#9A7426]" />
                          <span>{lang === 'bn' ? 'ভিডিও আপলোড করুন' : 'Upload video'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => goToPath(getStudioPath('audio'))}
                          className="w-full text-left px-4 py-2.5 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                        >
                          <Music2 className="w-4 h-4 text-[#9A7426]" />
                          <span>{lang === 'bn' ? 'মিউজিক রিলিজ' : 'Audio library'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Clean Public Avatar Menu (zero ZIP export or dev tools) */}
                  <div className="relative" ref={profileRef}>
                    <button
                      type="button"
                      onClick={() => setProfileMenuOpen((prev) => !prev)}
                      aria-expanded={profileMenuOpen}
                      aria-label={lang === 'bn' ? 'প্রোফাইল মেনু' : 'Account menu'}
                      className="w-9 h-9 rounded-full bg-[#162945] text-[#DFB967] font-bold text-sm flex items-center justify-center hover:ring-2 hover:ring-[#C89F45]/60 transition-all cursor-pointer"
                    >
                      {avatarInitial}
                    </button>

                    {profileMenuOpen && (
                      <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-50">
                        <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#162945] text-[#DFB967] font-bold text-sm flex items-center justify-center shrink-0">
                            {avatarInitial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#0F1E36] truncate">
                              {channelProfile?.name || userDisplayName}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {channelProfile ? `@${channelProfile.handle}` : userEmail}
                            </p>
                            {channelProfile ? (
                              <button
                                type="button"
                                onClick={() => goToPath(getChannelPath(channelProfile.handle))}
                                className="text-xs font-semibold text-[#9A7426] hover:underline mt-0.5 cursor-pointer"
                              >
                                {lang === 'bn' ? 'আপনার চ্যানেল দেখুন' : 'View your channel'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setProfileMenuOpen(false);
                                  onOpenCreateChannel();
                                }}
                                className="text-xs font-semibold text-[#9A7426] hover:underline mt-0.5 cursor-pointer"
                              >
                                {lang === 'bn' ? 'চ্যানেল তৈরি করুন' : 'Create a channel'}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="py-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (channelProfile) goToPath(getStudioPath('dashboard'));
                              else {
                                setProfileMenuOpen(false);
                                onOpenCreateChannel();
                              }
                            }}
                            className="w-full text-left px-4 py-2 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                          >
                            <LayoutDashboard className="w-4 h-4 text-slate-500" />
                            <span>
                              {channelProfile
                                ? 'NEXORA Studio'
                                : lang === 'bn'
                                  ? 'চ্যানেল খুলে স্টুডিও চালু করুন'
                                  : 'Create channel for Studio'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => goTo('account')}
                            className="w-full text-left px-4 py-2 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                          >
                            <UserIcon className="w-4 h-4 text-slate-500" />
                            <span>{lang === 'bn' ? 'অ্যাকাউন্ট ও হিস্ট্রি' : 'Account & history'}</span>
                          </button>
                        </div>

                        <div className="border-t border-slate-100 py-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleLang();
                              setProfileMenuOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 text-xs font-semibold text-[#9A7426] hover:bg-slate-50 cursor-pointer"
                          >
                            {lang === 'en' ? 'Language: English → বাংলা' : 'ভাষা: বাংলা → English'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              onSignOut();
                            }}
                            className="w-full text-left px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-3 cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>{t.signOut}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </header>

      {/* Body Layout: Collapsible Left Guide + Main Workspace */}
      <div className="flex flex-1 min-w-0">
        <aside
          className={`hidden lg:block shrink-0 border-r border-slate-100 bg-white sticky top-16 h-[calc(100vh-4rem)] transition-[width] duration-150 ${
            sidebarExpanded ? 'w-[228px]' : 'w-[72px]'
          }`}
          aria-label="Sidebar navigation"
        >
          {renderDrawerLinks(sidebarExpanded)}
        </aside>

        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#08152B]/45"
              onClick={() => setMobileDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative w-64 max-w-[82vw] bg-white h-full shadow-2xl flex flex-col z-10">
              <div className="h-16 px-4 border-b border-slate-100 flex items-center justify-between">
                <span className="text-lg font-extrabold tracking-tight flex items-baseline">
                  <span className="text-[#0F1E36]">{t.brandPrefix}</span>
                  <span className="text-[#C89F45]">{t.brandSuffix}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
                  className="p-2 rounded-full hover:bg-slate-100 text-[#0F1E36] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderDrawerLinks(true)}</div>
            </aside>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col pb-16 lg:pb-0">
          {children}
        </div>
      </div>

      {/* Mobile Compact Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-slate-200 grid grid-cols-5 items-center"
        aria-label="Mobile navigation"
      >
        <button
          type="button"
          onClick={() => goTo('home')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
            isHomeActive ? 'text-[#0F1E36] font-semibold' : 'text-slate-500'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>{lang === 'bn' ? 'হোম' : 'Home'}</span>
        </button>
        <button
          type="button"
          onClick={() => goTo('shorts')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
            activeRoute === 'shorts' ? 'text-[#0F1E36] font-semibold' : 'text-slate-500'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>{t.navShorts}</span>
        </button>
        <button
          type="button"
          onClick={handleCreateClick}
          aria-label={lang === 'bn' ? 'তৈরি করুন' : 'Create'}
          className="flex flex-col items-center justify-center cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full border border-slate-300 bg-slate-50 text-[#0F1E36] flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => goTo('channels')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
            activeRoute === 'channels' ? 'text-[#0F1E36] font-semibold' : 'text-slate-500'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>{lang === 'bn' ? 'চ্যানেল' : 'Channels'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) onOpenSignIn();
            else goTo('account');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
            activeRoute === 'account' ? 'text-[#0F1E36] font-semibold' : 'text-slate-500'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>{lang === 'bn' ? 'আপনি' : 'You'}</span>
        </button>
      </nav>
    </div>
  );
};
