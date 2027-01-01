import React from 'react';
import { Globe, LayoutDashboard, Music2, Play, ShieldCheck, Users } from 'lucide-react';
import { getCopy } from '../core/i18n';
import type { Lang } from '../core/types';

interface AboutPlatformViewProps {
  lang: Lang;
  mode?: 'about' | 'terms' | 'privacy';
  onExploreVideos: () => void;
  onStartCreating: () => void;
  onNavigatePath: (path: string) => void;
}

export const AboutPlatformView: React.FC<AboutPlatformViewProps> = ({
  lang,
  mode = 'about',
  onExploreVideos,
  onStartCreating,
  onNavigatePath,
}) => {
  const t = getCopy(lang);

  if (mode === 'terms') {
    return (
      <div className="max-w-3xl mx-auto py-4 space-y-6">
        <div className="space-y-2 border-b border-slate-200 pb-5">
          <h1 className="text-3xl font-bold tracking-tight text-[#0F1E36]">
            {lang === 'bn' ? 'ব্যবহারের শর্তাবলি' : 'Terms of Service'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'bn'
              ? 'NEXORA.TUBE-এ ভিডিও দেখা, চ্যানেল খোলা এবং কন্টেন্ট প্রকাশের সাধারণ নীতিমালা।'
              : 'General guidelines for watching videos, creating channels, and publishing content on NEXORA.TUBE.'}
          </p>
        </div>

        <section className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? '১. কন্টেন্ট ও কপিরাইট মালিকানা' : '1. Content & Copyright Ownership'}
            </h2>
            <p>
              {lang === 'bn'
                ? 'আপনি শুধুমাত্র আপনার নিজের তৈরি বা বৈধ লাইসেন্সপ্রাপ্ত ভিডিও, গান ও অডিও আপলোড করতে পারবেন। অন্যের কপিরাইট লঙ্ঘনকারী কন্টেন্ট সরিয়ে দেওয়া হতে পারে।'
                : 'Creators may only upload videos, music, and audio they own or hold valid rights to distribute. Content infringing third-party copyrights may be restricted or removed.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? '২. কমিউনিটি আচরণবিধি' : '2. Community Guidelines'}
            </h2>
            <p>
              {lang === 'bn'
                ? 'ভুয়া ভিউ, স্প্যাম, ক্ষতিকর মন্তব্য বা প্রতারণামূলক কার্যকলাপ সম্পূর্ণ নিষিদ্ধ। চ্যানেল মালিকরা তাদের মন্তব্য সেকশন পরিচালনা করতে পারবেন।'
                : 'Artificial views, spam, harassment, and deceptive activity are prohibited. Channel owners are responsible for managing community interactions on their uploads.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? '৩. আয় ও পেআউট নীতিমালা' : '3. Monetization & Payouts'}
            </h2>
            <p>
              {lang === 'bn'
                ? 'বৈধ ভিউ, অনুমোদিত চ্যানেল বিজ্ঞাপন ট্যাগ এবং যাচাইকৃত ক্রিয়েটর তথ্যের ভিত্তিতে আয় ও পেআউট পর্যালোচনা করা হয়।'
                : 'Creator earnings and payouts are calculated from verified viewer activity and approved channel monetization configurations following account verification.'}
            </p>
          </div>
        </section>

        <div className="pt-4 border-t border-slate-200 flex items-center gap-4 text-xs font-semibold text-[#9A7426]">
          <button type="button" onClick={() => onNavigatePath('/about')} className="hover:text-[#0F1E36] cursor-pointer">
            {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About'}
          </button>
          <button type="button" onClick={() => onNavigatePath('/privacy')} className="hover:text-[#0F1E36] cursor-pointer">
            {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy'}
          </button>
          <button type="button" onClick={onExploreVideos} className="hover:text-[#0F1E36] cursor-pointer">
            {lang === 'bn' ? 'হোমপেজে ফিরুন' : 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'privacy') {
    return (
      <div className="max-w-3xl mx-auto py-4 space-y-6">
        <div className="space-y-2 border-b border-slate-200 pb-5">
          <h1 className="text-3xl font-bold tracking-tight text-[#0F1E36]">
            {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'bn'
              ? 'NEXORA.TUBE কীভাবে আপনার অ্যাকাউন্ট ও চ্যানেলের তথ্য সুরক্ষিত রাখে।'
              : 'How NEXORA.TUBE handles account details, channel profiles, and viewer preferences.'}
          </p>
        </div>

        <section className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? '১. অ্যাকাউন্ট তথ্য' : '1. Account Information'}
            </h2>
            <p>
              {lang === 'bn'
                ? 'সাইন ইন করার পর শুধু আপনার নাম, ইমেইল এবং আপনার তৈরি চ্যানেলের পাবলিক প্রোফাইল তথ্য ব্যবহৃত হয়।'
                : 'When you sign in, we use your display name, email, and any public channel details you choose to publish.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? '২. সংবেদনশীল নথি সুরক্ষা' : '2. Sensitive Document Protection'}
            </h2>
            <p>
              {lang === 'bn'
                ? 'পাবলিক চ্যানেল বা স্টুডিও ফর্মে কখনোই পূর্ণ জাতীয় পরিচয়পত্র, ব্যাংক অ্যাকাউন্ট বা ব্যক্তিগত পাসওয়ার্ড দেবেন না—শুধুমাত্র মাস্কড রেফারেন্স ব্যবহার করুন।'
                : 'Do not submit full national ID numbers, bank account numbers, or passwords in creator forms. Use masked account references for payout verification.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? '৩. দর্শকের পছন্দ ও হিস্ট্রি' : '3. Viewer Preferences'}
            </h2>
            <p>
              {lang === 'bn'
                ? 'আপনার লাইক, সেভ করা ভিডিও, সাবস্ক্রিপশন এবং দেখার ইতিহাস আপনার পছন্দমতো অভিজ্ঞতা দেওয়ার জন্য সংরক্ষিত থাকে।'
                : 'Likes, saved videos, subscriptions, and watch history are stored to personalize your viewing experience.'}
            </p>
          </div>
        </section>

        <div className="pt-4 border-t border-slate-200 flex items-center gap-4 text-xs font-semibold text-[#9A7426]">
          <button type="button" onClick={() => onNavigatePath('/about')} className="hover:text-[#0F1E36] cursor-pointer">
            {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About'}
          </button>
          <button type="button" onClick={() => onNavigatePath('/terms')} className="hover:text-[#0F1E36] cursor-pointer">
            {lang === 'bn' ? 'শর্তাবলি' : 'Terms'}
          </button>
          <button type="button" onClick={onExploreVideos} className="hover:text-[#0F1E36] cursor-pointer">
            {lang === 'bn' ? 'হোমপেজে ফিরুন' : 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 max-w-[1120px] mx-auto">
      {/* Clean Public Brand Intro Hero */}
      <section className="bg-[#162945] rounded-2xl px-8 py-11 sm:px-12 sm:py-14 text-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-semibold tracking-wide text-[#DFB967]">
              {lang === 'bn' ? 'NEXORA.TUBE সম্পর্কে' : 'About NEXORA.TUBE'}
            </p>
            <h1 className="text-4xl sm:text-[44px] font-extrabold tracking-tight leading-[1.1] text-balance">
              <span className="block text-white">{t.heroTitleLine1}</span>
              <span className="block text-[#DFB967]">{t.heroTitleLine2}</span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
              {lang === 'bn'
                ? 'বাংলাদেশ ও বিশ্বের দর্শক, শিল্পী এবং ক্রিয়েটরদের জন্য ভিডিও স্ট্রিমিং, শর্টস, মিউজিক রিলিজ ও চ্যানেল পরিচালনার একটি আধুনিক প্ল্যাটফর্ম।'
                : 'A video streaming, shorts, and music platform built in Bangladesh for viewers, independent artists, and digital creators.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onExploreVideos}
                className="px-5 py-2.5 text-[13px] font-semibold bg-[#C9A353] hover:bg-[#BA9342] text-[#0F1E36] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'bn' ? 'ভিডিও দেখুন' : 'Watch videos'}
              </button>
              <button
                type="button"
                onClick={onStartCreating}
                className="px-5 py-2.5 text-[13px] font-semibold bg-[#0F1F38] hover:bg-[#19335A] text-white border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'bn' ? 'নিজের চ্যানেল খুলুন' : 'Start a channel'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center py-2 lg:py-0">
            <div
              className="w-52 h-52 sm:w-56 sm:h-56 rounded-full bg-white/[0.03] border border-white/[0.08] flex items-center justify-center"
              aria-hidden="true"
            >
              <div className="w-36 h-36 rounded-full border border-white/20 bg-[#182E4E]/70 flex items-center justify-center">
                <span className="text-3xl font-extrabold tracking-tight text-[#DFB967]">N</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Ecosystem Features */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-[22px] font-bold tracking-tight text-[#0F1E36]">
            {lang === 'bn' ? 'যা যা থাকছে NEXORA.TUBE-এ' : 'Everything on NEXORA.TUBE'}
          </h2>
          <p className="text-sm text-slate-500">
            {lang === 'bn'
              ? 'দর্শক, ক্রিয়েটর ও মিউজিক শিল্পীদের জন্য আলাদা ও পরিষ্কার অভিজ্ঞতা।'
              : 'Separate, clean spaces for viewers, channel owners, and music artists.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={onExploreVideos}
            className="text-left bg-white border border-slate-200 rounded-2xl p-6 space-y-3 hover:border-[#C89F45] transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
              <Play className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'ভিডিও ও শর্টস' : 'Videos & Shorts'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'মিউজিক ভিডিও, ডকুমেন্টারি, টিউটোরিয়াল ও সংক্ষিপ্ত শর্টস ঝামেলামুক্তভাবে উপভোগ করুন।'
                : 'Stream music videos, documentaries, tutorials, and vertical shorts in a distraction-free player.'}
            </p>
          </button>

          <button
            type="button"
            onClick={onStartCreating}
            className="text-left bg-white border border-slate-200 rounded-2xl p-6 space-y-3 hover:border-[#C89F45] transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
              <LayoutDashboard className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'চ্যানেল ও NEXORA Studio' : 'Channels & NEXORA Studio'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'নিজের @হ্যান্ডেল চ্যানেল খুলে আলাদা Studio ড্যাশবোর্ড থেকে ভিডিও আপলোড, বিশ্লেষণ ও আয় পরিচালনা করুন।'
                : 'Launch your own @handle channel and manage uploads, analytics, comments, and monetization in NEXORA Studio.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/music')}
            className="text-left bg-white border border-slate-200 rounded-2xl p-6 space-y-3 hover:border-[#C89F45] transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
              <Music2 className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'অফিসিয়াল মিউজিক রিলিজ' : 'Official Music Releases'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'শিল্পী ও মিউজিক লেবেলগুলোর জন্য গান প্রকাশ, ক্রেডিট ও অডিও লাইব্রেরি সুবিধা।'
                : 'Dedicated music release workflows, artist credits, and audio library tools for independent artists.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/copyright')}
            className="text-left bg-white border border-slate-200 rounded-2xl p-6 space-y-3 hover:border-[#C89F45] transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'কপিরাইট সুরক্ষা' : 'Copyright Protection'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'আপনার মৌলিক অডিও ও ভিডিওর রেফারেন্স নিবন্ধন ও যাচাই করার সুবিধা।'
                : 'Register original audio and video references and verify ownership rights across uploads.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/channels')}
            className="text-left bg-white border border-slate-200 rounded-2xl p-6 space-y-3 hover:border-[#C89F45] transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'কমিউনিটি ও সাবস্ক্রিপশন' : 'Community & Subscriptions'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'পছন্দের চ্যানেল সাবস্ক্রাইব করুন, ভিডিও সেভ করুন এবং মন্তব্যের মাধ্যমে যুক্ত থাকুন।'
                : 'Subscribe to favorite channels, save videos to Watch Later, and join discussions under every release.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/terms')}
            className="text-left bg-white border border-slate-200 rounded-2xl p-6 space-y-3 hover:border-[#C89F45] transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FAF5E8] flex items-center justify-center text-[#9A7426]">
              <Globe className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'নীতিমালা ও গোপনীয়তা' : 'Policies & Privacy'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'আমাদের ব্যবহারের শর্তাবলি, গোপনীয়তা নীতি এবং কমিউনিটি নির্দেশিকা পড়ুন।'
                : 'Review our Terms of Service, Privacy Policy, and community guidelines for viewers and creators.'}
            </p>
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-slate-200 text-xs text-slate-500">
        <button type="button" onClick={() => onNavigatePath('/terms')} className="hover:text-[#0F1E36] cursor-pointer">
          {lang === 'bn' ? 'ব্যবহারের শর্তাবলি' : 'Terms of Service'}
        </button>
        <button type="button" onClick={() => onNavigatePath('/privacy')} className="hover:text-[#0F1E36] cursor-pointer">
          {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
        </button>
        <span>© {new Date().getFullYear()} NEXORA.TUBE · Bangladesh</span>
      </div>
    </div>
  );
};
