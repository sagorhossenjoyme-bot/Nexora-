import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { connectYouTube } from '../lib/firebase';
import { CreditCard, Flag, LogIn, LogOut, ShieldCheck, UserCircle2 } from 'lucide-react';
import type { ComplaintCategory, Lang, LedgerEntry, UserAccount } from '../core/types';

interface PublicAccountViewProps {
  lang: Lang;
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  ledgerEntries: LedgerEntry[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const PublicAccountView: React.FC<PublicAccountViewProps> = ({
  lang,
  firebaseUser,
  userAccount,
  ledgerEntries,
  onSignIn,
  onSignOut,
}) => {
  const [reporterName, setReporterName] = useState(userAccount?.displayName || '');
  const [reporterEmail, setReporterEmail] = useState(firebaseUser?.email || '');
  const [category, setCategory] = useState<ComplaintCategory>('copyright');
  const [targetRef, setTargetRef] = useState('');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [youtubeBusy, setYoutubeBusy] = useState(false);
  const [youtubeConnected, setYoutubeConnected] = useState(false);

  const paidItems = ledgerEntries.filter(
    (entry) => entry.entryType === 'channel_pass' || entry.entryType === 'viewer_tip',
  );

  async function handleComplaintSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterName: reporterName.trim() || userAccount?.displayName || 'Viewer',
          reporterEmail: reporterEmail.trim() || firebaseUser?.email || '',
          category,
          targetRef: targetRef.trim(),
          subject: subject.trim(),
          details: details.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data?.error || 'Could not submit report.' });
        return;
      }
      setFeedback({
        ok: true,
        text:
          lang === 'bn'
            ? `আপনার অভিযোগ/আপিল সফলভাবে জমা হয়েছে। ট্র্যাকিং আইডি: ${data.id}`
            : `Report submitted for private review. Tracking ID: ${data.id}`,
      });
      setSubject('');
      setDetails('');
      setTargetRef('');
    } catch {
      setFeedback({ ok: false, text: lang === 'bn' ? 'সার্ভারে সংযোগ করা যায়নি।' : 'Could not reach server.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9A7426]">
          {lang === 'bn' ? 'দর্শক অ্যাকাউন্ট' : 'VIEWER ACCOUNT'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1E36]">
          {lang === 'bn' ? 'অ্যাকাউন্ট, সাবস্ক্রিপশন ও অভিযোগ' : 'Account, Subscriptions & Appeals'}
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          {lang === 'bn'
            ? 'আপনার পেইড কনটেন্ট সাপোর্ট, চ্যানেল পাস এবং কপিরাইট বা কনটেন্ট অভিযোগ এখান থেকে পরিচালনা করুন।'
            : 'Manage your viewer profile, channel pass & paid content records, and submit complaints or appeals for private review.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Account & Paid Content */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,30,54,0.03)]">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#162945] text-[#DFB967] flex items-center justify-center shrink-0">
                <UserCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0F1E36] truncate">
                  {firebaseUser ? userAccount?.displayName || firebaseUser.displayName || 'Viewer' : lang === 'bn' ? 'গেস্ট দর্শক' : 'Guest Viewer'}
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  {firebaseUser?.email || (lang === 'bn' ? 'সাইন ইন করা নেই' : 'Not signed in')}
                </p>
              </div>
            </div>

            {firebaseUser ? (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{lang === 'bn' ? 'অ্যাকাউন্ট ধরন' : 'Account Role'}</span>
                  <span className="font-semibold text-[#0F1E36] uppercase">{userAccount?.role || 'viewer'}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{lang === 'bn' ? 'অবস্থা' : 'Status'}</span>
                  <span className="font-semibold text-emerald-700">{userAccount?.accountStatus || 'active'}</span>
                </div>
                <button
                  type="button"
                  disabled={youtubeBusy}
                  onClick={async () => {
                    setYoutubeBusy(true);
                    try {
                      const connected = await connectYouTube();
                      setYoutubeConnected(true);
                      setFeedback({ ok: true, text: lang === 'bn' ? `YouTube অনুমতি এই সেশনে নেওয়া হয়েছে (${connected.email})।` : `YouTube permission granted for this session (${connected.email}).` });
                    } catch (err) {
                      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Could not connect YouTube.' });
                    } finally {
                      setYoutubeBusy(false);
                    }
                  }}
                  className="w-full py-2 text-xs font-semibold border border-[#E5D3A3] text-[#7A5B18] rounded-lg hover:bg-[#FDF9EE] cursor-pointer disabled:opacity-50"
                >
                  {youtubeBusy ? (lang === 'bn' ? 'সংযোগ হচ্ছে...' : 'Connecting...') : youtubeConnected ? (lang === 'bn' ? 'YouTube সংযুক্ত' : 'YouTube connected') : (lang === 'bn' ? 'আলাদাভাবে YouTube সংযুক্ত করুন' : 'Connect YouTube separately')}
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="w-full py-2 text-xs font-semibold border border-slate-200 text-[#0F1E36] rounded-lg hover:bg-slate-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'সাইন আউট' : 'Sign out'}
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'bn'
                    ? 'আপনার সাবস্ক্রিপশন ও ক্রিয়েটর সাপোর্ট ইতিহাস সংরক্ষণ করতে Google দিয়ে সাইন ইন করুন।'
                    : 'Sign in with Google to sync your channel passes, paid content unlocks, and creator preferences.'}
                </p>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="w-full py-2.5 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'Google / YouTube দিয়ে সাইন ইন' : 'Sign in with Google / YouTube'}
                </button>
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,30,54,0.03)]">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#9A7426]" />
              <h2 className="text-base font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'সাবস্ক্রিপশন ও পেইড কনটেন্ট' : 'Subscriptions & Paid Content'}
              </h2>
            </div>

            {paidItems.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'bn' ? 'এখনো কোনো পেইড এন্ট্রি নেই।' : 'No subscription or paid support records yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {paidItems.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0F1E36] truncate">
                        {item.entryType === 'channel_pass'
                          ? lang === 'bn'
                            ? 'চ্যানেল পাস'
                            : 'Channel Pass'
                          : lang === 'bn'
                            ? 'ক্রিয়েটর সাপোর্ট'
                            : 'Creator Support'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{item.referenceId}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-[#0F1E36]">BDT {item.grossBdt}</p>
                      <p className="text-[10px] text-[#8A6721]">{item.status.replace('_', ' ')}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="p-3 rounded-xl bg-[#FDF9EE] border border-[#E5D3A3] text-[11px] text-[#7A5B18] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {lang === 'bn'
                  ? 'লাইভ পেমেন্ট গেটওয়ে (SSLCOMMERZ / bKash) যুক্ত না হওয়া পর্যন্ত সকল ট্রানজেকশন স্যান্ডবক্স রেকর্ড হিসেবে সংরক্ষিত থাকে।'
                  : 'Sandbox mode: live SSLCOMMERZ / bKash billing is not yet active; entries track workflow readiness without real charges.'}
              </span>
            </div>
          </section>
        </div>

        {/* Complaint & Appeal Submission */}
        <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 space-y-5 shadow-[0_1px_2px_rgba(15,30,54,0.03)]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#9A7426]" />
              <h2 className="text-base font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'অভিযোগ, কপিরাইট রিপোর্ট ও আপিল' : 'Submit a Complaint or Appeal'}
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'আপনার রিপোর্টটি গোপনীয়ভাবে অনুমোদিত রিভিউ টিমের কাছে পাঠানো হবে।'
                : 'Reports are submitted securely to the private compliance & governance review queue.'}
            </p>
          </div>

          <form onSubmit={handleComplaintSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cmp-name" className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'bn' ? 'আপনার নাম' : 'Your Name'}
                </label>
                <input
                  id="cmp-name"
                  required
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder={lang === 'bn' ? 'পূর্ণ নাম' : 'Full name'}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                />
              </div>
              <div>
                <label htmlFor="cmp-email" className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'bn' ? 'ইমেইল' : 'Email Address'}
                </label>
                <input
                  id="cmp-email"
                  type="email"
                  required
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cmp-category" className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'bn' ? 'বিষয়শ্রেণি' : 'Category'}
                </label>
                <select
                  id="cmp-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                >
                  <option value="copyright">{lang === 'bn' ? 'কপিরাইট দাবি' : 'Copyright Claim'}</option>
                  <option value="appeal">{lang === 'bn' ? 'নিয়মভঙ্গ / হোল্ড আপিল' : 'Moderation / Hold Appeal'}</option>
                  <option value="monetization">{lang === 'bn' ? 'পেমেন্ট ও মনিটাইজেশন' : 'Payment & Monetization'}</option>
                  <option value="fraud">{lang === 'bn' ? 'জালিয়াতি বা ভুয়া ভিউ' : 'Fraud / Suspicious Activity'}</option>
                  <option value="harassment">{lang === 'bn' ? 'হয়রানি বা নীতিমালা ভঙ্গ' : 'Policy Violation / Harassment'}</option>
                </select>
              </div>
              <div>
                <label htmlFor="cmp-ref" className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'bn' ? 'ভিডিও/রেফারেন্স আইডি (ঐচ্ছিক)' : 'Video / Ref ID (Optional)'}
                </label>
                <input
                  id="cmp-ref"
                  value={targetRef}
                  onChange={(e) => setTargetRef(e.target.value)}
                  placeholder="vid_... / led_..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cmp-subject" className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'bn' ? 'শিরোনাম' : 'Subject'}
              </label>
              <input
                id="cmp-subject"
                required
                minLength={4}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={lang === 'bn' ? 'অভিযোগ বা আপিলের সংক্ষিপ্ত শিরোনাম' : 'Short summary of your report or appeal'}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              />
            </div>

            <div>
              <label htmlFor="cmp-details" className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'bn' ? 'বিস্তারিত বিবরণ' : 'Details'}
              </label>
              <textarea
                id="cmp-details"
                required
                minLength={10}
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'প্রাসঙ্গিক তথ্য, তারিখ বা প্রমাণ বিবরণ লিখুন...'
                    : 'Provide relevant context, timeline, or ownership notes...'
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {busy
                ? lang === 'bn'
                  ? 'জমা হচ্ছে...'
                  : 'Submitting...'
                : lang === 'bn'
                  ? 'অভিযোগ / আপিল জমা দিন'
                  : 'Submit Report'}
            </button>
          </form>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
