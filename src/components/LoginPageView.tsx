import React from 'react';
import { ArrowLeft, ArrowRight, Globe2, Play, ShieldCheck, Sparkles } from 'lucide-react';
import type { Lang } from '../core/types';

interface LoginPageViewProps {
  lang: Lang;
  busy: boolean;
  error: string | null;
  onGoogleSignIn: () => void;
  onPreviewSignIn: () => void;
  onBack: () => void;
  onToggleLang: () => void;
}

export const LoginPageView: React.FC<LoginPageViewProps> = ({
  lang, busy, error, onGoogleSignIn, onPreviewSignIn, onBack, onToggleLang,
}) => {
  const bn = lang === 'bn';
  return (
    <main className="min-h-screen bg-[#071426] text-white relative overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 opacity-30" style={{backgroundImage:'radial-gradient(circle at 18% 15%, #1c4b80 0, transparent 32%), radial-gradient(circle at 85% 78%, #9a6b24 0, transparent 28%)'}} />
      <header className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
        <button type="button" onClick={onBack} className="flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e7bd68]">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#e8c778] to-[#9b6b23] text-[#10213b] grid place-items-center shadow-lg"><Play className="w-5 h-5 fill-current" /></span>
          <span className="text-left"><span className="block text-xl font-black tracking-[.16em]">NEXORA</span><span className="block text-[9px] tracking-[.34em] text-[#d7b66f]">TUBE · WATCH BEYOND</span></span>
        </button>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onToggleLang} className="inline-flex items-center gap-2 px-3 py-2 rounded-full border border-white/15 text-xs text-slate-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e7bd68]"><Globe2 className="w-4 h-4" />{bn ? 'English' : 'বাংলা'}</button>
          <button type="button" onClick={onBack} className="hidden sm:inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"><ArrowLeft className="w-4 h-4" />{bn ? 'হোমে ফিরুন' : 'Back to home'}</button>
        </div>
      </header>

      <section className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-8 lg:py-16 grid lg:grid-cols-[1.08fr_.92fr] gap-12 items-center">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d6b66e]/30 bg-[#d6b66e]/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[#e8c778]"><Sparkles className="w-3.5 h-3.5" />{bn ? 'বাংলাদেশের নিজস্ব ভিডিও প্ল্যাটফর্ম' : 'A home for stories from Bangladesh'}</div>
          <h1 className="mt-7 text-4xl sm:text-5xl lg:text-6xl leading-[1.12] font-black tracking-tight">{bn ? <>আপনার গল্প।<br/><span className="text-[#e8c778]">আপনার NEXORA.</span></> : <>Your stories.<br/><span className="text-[#e8c778]">Your NEXORA.</span></>}</h1>
          <p className="mt-5 max-w-xl text-base sm:text-lg leading-8 text-slate-300">{bn ? 'দেখুন, অনুসরণ করুন, নিজের চ্যানেল তৈরি করুন এবং আপনার ভিডিও দর্শকদের কাছে পৌঁছে দিন।' : 'Discover videos, follow creators, build your channel, and share your work with an audience that matters.'}</p>
          <div className="mt-9 grid sm:grid-cols-3 gap-3">
            {[{icon:Play,title:bn?'ভিডিও':'Video',sub:bn?'দেখুন ও আবিষ্কার করুন':'Watch & discover'},{icon:Sparkles,title:bn?'ক্রিয়েটর':'Creator',sub:bn?'নিজের চ্যানেল গড়ুন':'Build your channel'},{icon:ShieldCheck,title:bn?'নিয়ন্ত্রণ':'Control',sub:bn?'নিজের কনটেন্ট পরিচালনা':'Manage your content'}].map((item) => {
              const Icon=item.icon;
              return <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[.045] p-4"><Icon className="w-5 h-5 text-[#e8c778]"/><p className="mt-3 text-sm font-bold">{item.title}</p><p className="mt-1 text-[11px] text-slate-400">{item.sub}</p></div>;
            })}
          </div>
        </div>

        <div className="w-full max-w-md mx-auto lg:mr-0">
          <div className="rounded-[28px] border border-white/15 bg-[#0d2038]/90 p-6 sm:p-8 shadow-[0_28px_100px_rgba(0,0,0,.45)] backdrop-blur-xl">
            <div className="mb-7">
              <p className="text-xs font-semibold tracking-[.22em] text-[#e8c778]">{bn ? 'আপনার যাত্রা শুরু করুন' : 'WELCOME TO NEXORA'}</p>
              <h2 className="mt-3 text-2xl font-bold">{bn ? 'সাইন ইন করুন' : 'Sign in to continue'}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">{bn ? 'আপনার Google Account ব্যবহার করে নিরাপদে প্রবেশ করুন।' : 'Use your Google account to access your NEXORA viewer and creator tools.'}</p>
            </div>
            {error && <div role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200 break-words">{error}</div>}
            <button type="button" disabled={busy} onClick={onGoogleSignIn} className="w-full min-h-12 rounded-xl bg-[#e8c778] px-4 py-3 text-sm font-bold text-[#14233a] hover:bg-[#f2d995] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white">
              {busy ? (bn ? 'প্রবেশ করা হচ্ছে…' : 'Signing you in…') : (bn ? 'Google দিয়ে চালিয়ে যান' : 'Continue with Google')}
              {!busy && <ArrowRight className="inline ml-2 w-4 h-4"/>}
            </button>
            <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[.2em] text-slate-500"><span className="h-px flex-1 bg-white/10"/>{bn?'অথবা':'OR'}<span className="h-px flex-1 bg-white/10"/></div>
            <button type="button" disabled={busy} onClick={onPreviewSignIn} className="w-full rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-60">{bn ? 'ডেমো প্রিভিউ হিসেবে প্রবেশ' : 'Continue with demo preview'}</button>
            <p className="mt-5 text-center text-[11px] leading-5 text-slate-500">{bn ? 'ডেমো প্রিভিউ কেবল পরীক্ষার জন্য; এটি স্থায়ী অ্যাকাউন্ট নয়।' : 'Demo preview is for testing only and is not a permanent account.'}</p>
            <div className="mt-6 border-t border-white/10 pt-5 flex items-center justify-center gap-2 text-[11px] text-slate-400"><ShieldCheck className="w-4 h-4 text-[#d9b96f]"/>{bn?'আপনার অ্যাকাউন্টের নিরাপত্তা Google দ্বারা পরিচালিত':'Account authentication is handled by Google'}</div>
          </div>
          <button type="button" onClick={onBack} className="mt-5 w-full text-center text-xs text-slate-400 hover:text-white">{bn ? 'অ্যাকাউন্ট ছাড়াই NEXORA ঘুরে দেখুন' : 'Explore NEXORA without signing in'}</button>
        </div>
      </section>
      <footer className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-7 border-t border-white/10 text-[11px] text-slate-500 flex flex-wrap justify-between gap-3"><span>© {new Date().getFullYear()} NEXORA.TUBE · Bangladesh</span><span>{bn?'নিজস্ব গল্প, নিজস্ব প্ল্যাটফর্ম':'Independent platform. Original stories.'}</span></footer>
    </main>
  );
};
