import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { CeoSessionInfo, Lang } from '../../core/types';
import { auth, formatAuthErrorMessage, signInWithGoogle } from '../../lib/firebase';

interface AuthStatusResponse {
  configured: boolean;
  setupRequired: boolean;
  mode: string;
  ceoEmailHint: string;
  totpRequired: boolean;
  totpConfigured: boolean;
}

interface CeoAuthGateProps {
  lang: Lang;
  onToggleLang: () => void;
  onBackToPublic: () => void;
  onAuthenticated: (token: string, session: CeoSessionInfo) => void;
}

type GateStage = 'loading' | 'setup_form' | 'setup_confirm_2fa' | 'login_form' | 'login_2fa';

export const CeoAuthGate: React.FC<CeoAuthGateProps> = ({
  lang,
  onToggleLang,
  onBackToPublic,
  onAuthenticated,
}) => {
  const [stage, setStage] = useState<GateStage>('loading');
  const [statusInfo, setStatusInfo] = useState<AuthStatusResponse | null>(null);
  const [displayName, setDisplayName] = useState('CEO Sagor');
  const [email, setEmail] = useState('sagorhossenjoy.me@gmail.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [pendingToken, setPendingToken] = useState('');
  const [enrollmentKey, setEnrollmentKey] = useState('');
  const [otpauthUri, setOtpauthUri] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [signedInGmail, setSignedInGmail] = useState<string | null>(() => auth.currentUser?.email ?? null);

  async function verifyGoogleUserForCeo(useCurrentUser: boolean) {
    setError(null);
    setGoogleBusy(true);
    try {
      let user = auth.currentUser;
      if (!useCurrentUser || !user) {
        const cred = await signInWithGoogle();
        user = cred.user;
      }
      setSignedInGmail(user.email ?? null);
      const idToken = await user.getIdToken(true);
      const res = await fetch('/api/ceo/auth/google', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || (lang === 'bn' ? 'এই Gmail দিয়ে CEO পেজে প্রবেশের অনুমতি নেই।' : 'This Gmail account is not authorized for the CEO portal.'));
        return;
      }
      onAuthenticated(data.sessionToken, data.session);
    } catch (err) {
      setError(formatAuthErrorMessage(err, lang));
    } finally {
      setGoogleBusy(false);
    }
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setSignedInGmail(user?.email ?? null);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/ceo/auth/status')
      .then((r) => r.json())
      .then((data: AuthStatusResponse) => {
        if (!active) return;
        setStatusInfo(data);
        if (data.ceoEmailHint) setEmail(data.ceoEmailHint);
        setStage(data.setupRequired ? 'setup_form' : 'login_form');
      })
      .catch(() => {
        if (!active) return;
        setError(lang === 'bn' ? 'অথেনটিকেশন সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' : 'Could not reach authentication server.');
        setStage('login_form');
      });
    return () => {
      active = false;
    };
  }, [lang]);

  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError(lang === 'bn' ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' : 'Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError(lang === 'bn' ? 'পাসওয়ার্ড দুটি মেলেনি।' : 'Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/ceo/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Setup failed.');
        return;
      }
      setPendingToken(data.pendingSetupToken);
      setEnrollmentKey(data.manualEntryKey);
      setOtpauthUri(data.otpauthUri);
      setPassword('');
      setConfirmPassword('');
      setStage('setup_confirm_2fa');
    } catch {
      setError('Network error during CEO setup.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmSetup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/ceo/auth/confirm-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pendingSetupToken: pendingToken, totpCode: totpCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Invalid 2FA verification code.');
        return;
      }
      onAuthenticated(data.sessionToken, data.session);
    } catch {
      setError('Network error confirming 2FA setup.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/ceo/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Invalid CEO credentials.');
        return;
      }
      setPendingToken(data.pending2faToken);
      if (data.enrollmentRequired && data.manualEntryKey) {
        setEnrollmentKey(data.manualEntryKey);
        setOtpauthUri(data.otpauthUri || '');
      }
      setPassword('');
      setTotpCode('');
      setStage('login_2fa');
    } catch {
      setError('Network error during CEO login.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify2fa(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/ceo/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pending2faToken: pendingToken, totpCode: totpCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Invalid 2FA code.');
        return;
      }
      onAuthenticated(data.sessionToken, data.session);
    } catch {
      setError('Network error verifying 2FA code.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0F1E36] text-white flex flex-col">
      {/* Standalone Private Portal Topbar */}
      <header className="px-6 h-16 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#C89F45] text-[#0F1E36] font-extrabold text-sm flex items-center justify-center">
            N
          </div>
          <div className="leading-tight">
            <p className="text-sm font-extrabold tracking-tight text-white">
              NEXORA <span className="text-[#DFB967]">CEO PORTAL</span>
            </p>
            <p className="text-[10px] tracking-[0.14em] uppercase text-slate-300">
              {lang === 'bn' ? 'প্রাইভেট কন্ট্রোল প্যানেল' : 'Private Control Panel'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleLang}
            className="px-3 py-1.5 text-xs font-semibold text-[#DFB967] border border-[#C89F45]/40 rounded-lg hover:bg-white/5 cursor-pointer"
          >
            {lang === 'en' ? 'বাংলা' : 'English'}
          </button>
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'NEXORA.TUBE-এ ফিরুন' : 'Back to NEXORA.TUBE'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md bg-white text-[#0F1E36] rounded-2xl shadow-2xl border border-[#C89F45]/30 overflow-hidden">
          <div className="bg-[#162945] text-white px-7 py-6 border-b border-[#C89F45]/30">
            <div className="flex items-center gap-2 text-[#DFB967] text-[11px] font-bold tracking-[0.14em] uppercase mb-2">
              <Lock className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'শুধু অনুমোদিত CEO প্রবেশাধিকার' : 'Restricted · CEO Only'}</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">
              {stage === 'setup_form'
                ? lang === 'bn'
                  ? 'প্রথমবার CEO অ্যাকাউন্ট ও 2FA সেটআপ'
                  : 'Initial CEO Account & 2FA Setup'
                : stage === 'setup_confirm_2fa'
                  ? lang === 'bn'
                    ? 'Authenticator অ্যাপ যুক্ত করুন'
                    : 'Enroll Two-Factor Authentication'
                  : stage === 'login_2fa'
                    ? lang === 'bn'
                      ? 'Two-Factor যাচাইকরণ (2FA)'
                      : 'Two-Factor Verification'
                    : lang === 'bn'
                      ? 'CEO ড্যাশবোর্ড লগইন'
                      : 'CEO Executive Sign In'}
            </h1>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              {lang === 'bn'
                ? 'সাধারণ Viewer বা Creator অ্যাকাউন্ট এই ড্যাশবোর্ডে প্রবেশ করতে পারবে না।'
                : 'Separate authentication from NEXORA.TUBE. Viewer and Creator accounts cannot access this portal.'}
            </p>
          </div>

          <div className="p-7 space-y-5">
            {stage === 'loading' && (
              <p className="text-sm text-slate-500 text-center py-6">
                {lang === 'bn' ? 'নিরাপত্তা অবস্থা যাচাই হচ্ছে...' : 'Checking portal security status...'}
              </p>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800" role="alert">
                {error}
              </div>
            )}

            {(stage === 'setup_form' || stage === 'login_form') && (
              <div className="space-y-3 pb-4 border-b border-slate-200">
                <button
                  type="button"
                  disabled={googleBusy || busy}
                  onClick={() => void verifyGoogleUserForCeo(false)}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[#C89F45] hover:bg-[#B89038] text-[#0F1E36] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {googleBusy
                    ? lang === 'bn'
                      ? 'যাচাই হচ্ছে...'
                      : 'Verifying Gmail...'
                    : lang === 'bn'
                      ? 'Google (CEO Gmail) দিয়ে প্রবেশ করুন'
                      : 'Sign in with Google (CEO Gmail)'}
                </button>
                {signedInGmail && (
                  <button
                    type="button"
                    disabled={googleBusy || busy}
                    onClick={() => void verifyGoogleUserForCeo(true)}
                    className="w-full py-2 px-3 text-xs font-medium bg-[#FAF6EC] hover:bg-[#F3EBD6] text-[#7A5B18] border border-[#E5D3A3] rounded-lg transition-colors cursor-pointer disabled:opacity-50 truncate"
                  >
                    {lang === 'bn'
                      ? `চালিয়ে যান: ${signedInGmail}`
                      : `Continue as ${signedInGmail}`}
                  </button>
                )}
                <p className="text-[11px] text-center text-slate-500">
                  {lang === 'bn'
                    ? `শুধুমাত্র ভেরিফায়েড CEO Gmail (${statusInfo?.ceoEmailHint || 'sagorhossenjoy.me@gmail.com'}) অনুমোদিত`
                    : `Authorized CEO Gmail only: ${statusInfo?.ceoEmailHint || 'sagorhossenjoy.me@gmail.com'}`}
                </p>
              </div>
            )}

            {stage === 'setup_form' && (
              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div className="p-3 rounded-xl bg-[#FDF9EE] border border-[#E5D3A3] text-[11px] text-[#7A5B18] leading-relaxed">
                  {lang === 'bn'
                    ? 'এটি প্রথমবারের এককালীন CEO সেটআপ। আপনার পাসওয়ার্ড নিরাপদ হ্যাশ হিসেবে সংরক্ষিত হবে এবং এরপর RFC 6238 Authenticator অ্যাপ সেটআপ করতে হবে।'
                    : 'No CEO passcode is configured in Secrets yet. Claim this portal once with your chosen password and complete 2FA Authenticator enrollment.'}
                </div>

                <div>
                  <label htmlFor="ceo-setup-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'CEO নাম' : 'CEO Display Name'}
                  </label>
                  <input
                    id="ceo-setup-name"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="ceo-setup-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'CEO ইমেইল' : 'CEO Email'}
                  </label>
                  <input
                    id="ceo-setup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="ceo-setup-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'Choose Password (min 8 chars)'}
                  </label>
                  <input
                    id="ceo-setup-pass"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="ceo-setup-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'}
                  </label>
                  <input
                    id="ceo-setup-confirm"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-sm font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] disabled:opacity-50 cursor-pointer"
                >
                  {busy
                    ? lang === 'bn'
                      ? 'প্রস্তুত হচ্ছে...'
                      : 'Preparing 2FA...'
                    : lang === 'bn'
                      ? 'পরবর্তী ধাপ: 2FA সেটআপ'
                      : 'Continue to 2FA Enrollment'}
                </button>
              </form>
            )}

            {stage === 'setup_confirm_2fa' && (
              <form onSubmit={handleConfirmSetup} className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0F1E36]">
                    <KeyRound className="w-4 h-4 text-[#9A7426]" />
                    <span>{lang === 'bn' ? 'ম্যানুয়াল Authenticator কী' : 'Authenticator Setup Key (Base32)'}</span>
                  </div>
                  <p
                    data-testid="ceo-totp-key"
                    className="font-mono text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 break-all text-[#0F1E36] select-all"
                  >
                    {enrollmentKey}
                  </p>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {lang === 'bn'
                      ? 'Google Authenticator, Authy বা 1Password অ্যাপে এই কী-টি যুক্ত করে ৬ সংখ্যার কোড নিচে দিন।'
                      : 'Add this key into Google Authenticator, Authy, or 1Password (Time-based, 6 digits, 30s), then enter the current code below.'}
                  </p>
                  {otpauthUri && (
                    <details className="text-[11px] text-slate-500">
                      <summary className="cursor-pointer font-medium text-[#8A6721]">
                        {lang === 'bn' ? 'otpauth URI দেখুন' : 'Show otpauth:// URI'}
                      </summary>
                      <p className="font-mono break-all mt-1.5 bg-white p-2 rounded border border-slate-200">{otpauthUri}</p>
                    </details>
                  )}
                </div>

                <div>
                  <label htmlFor="ceo-confirm-totp" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? '৬ সংখ্যার Authenticator কোড' : '6-Digit Authenticator Code'}
                  </label>
                  <input
                    id="ceo-confirm-totp"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-3.5 py-2.5 text-center tracking-[0.3em] font-mono text-lg border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || totpCode.length !== 6}
                  className="w-full py-2.5 text-sm font-semibold bg-[#C89F45] text-[#0F1E36] rounded-lg hover:bg-[#B89038] disabled:opacity-50 cursor-pointer"
                >
                  {busy
                    ? lang === 'bn'
                      ? 'সক্রিয় করা হচ্ছে...'
                      : 'Activating...'
                    : lang === 'bn'
                      ? '2FA যাচাই ও প্রবেশ করুন'
                      : 'Verify 2FA & Enter CEO Dashboard'}
                </button>
              </form>
            )}

            {stage === 'login_form' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label htmlFor="ceo-login-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'CEO ইমেইল' : 'CEO Email'}
                  </label>
                  <input
                    id="ceo-login-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="ceo-login-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                  </label>
                  <input
                    id="ceo-login-pass"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-sm font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] disabled:opacity-50 cursor-pointer"
                >
                  {busy
                    ? lang === 'bn'
                      ? 'যাচাই হচ্ছে...'
                      : 'Verifying...'
                    : lang === 'bn'
                      ? 'পরবর্তী ধাপ: 2FA কোড'
                      : 'Continue to 2FA Verification'}
                </button>
              </form>
            )}

            {stage === 'login_2fa' && (
              <form onSubmit={handleVerify2fa} className="space-y-4">
                {enrollmentKey && (
                  <div className="p-3.5 rounded-xl bg-[#FDF9EE] border border-[#E5D3A3] space-y-2 text-xs text-[#7A5B18]">
                    <p className="font-bold">
                      {lang === 'bn' ? 'আপনার Authenticator কী:' : 'First-time Authenticator Setup Key:'}
                    </p>
                    <p className="font-mono bg-white border border-[#E5D3A3] rounded px-2.5 py-1.5 break-all text-[#0F1E36]">
                      {enrollmentKey}
                    </p>
                  </div>
                )}

                <div>
                  <label htmlFor="ceo-login-totp" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? '৬ সংখ্যার Authenticator কোড' : '6-Digit 2FA Code'}
                  </label>
                  <input
                    id="ceo-login-totp"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    placeholder="000000"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-3.5 py-2.5 text-center tracking-[0.3em] font-mono text-lg border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || totpCode.length !== 6}
                  className="w-full py-2.5 text-sm font-semibold bg-[#C89F45] text-[#0F1E36] rounded-lg hover:bg-[#B89038] disabled:opacity-50 cursor-pointer"
                >
                  {busy
                    ? lang === 'bn'
                      ? 'প্রবেশ করা হচ্ছে...'
                      : 'Verifying...'
                    : lang === 'bn'
                      ? 'যাচাই করে ড্যাশবোর্ডে প্রবেশ করুন'
                      : 'Verify & Unlock Dashboard'}
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9A7426]" />
                {statusInfo?.mode === 'env_configured' ? 'ENV Secrets Active' : 'RBAC · TOTP 2FA Enforced'}
              </span>
              <span>nexora.tube/ceo</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
