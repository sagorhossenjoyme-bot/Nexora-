import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CreditCard,
  ExternalLink,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  Video,
  X,
} from 'lucide-react';
import { getCeoPath, type CeoSectionKey } from '../core/routing';
import type {
  AccountStatus,
  AdminPermissionRecord,
  AdminPermissionScope,
  AuditLog,
  CeoManagedCreator,
  CeoSessionInfo,
  ComplaintRecord,
  ComplaintStatus,
  CopyrightCaseRecord,
  CopyrightCaseStatus,
  KycProfile,
  Lang,
  PayoutRequest,
  PayoutStatus,
  PlatformSettings,
  ProviderDiagnosticReport,
  RightsReference,
  UserAccount,
} from '../core/types';
import { CeoAuthGate } from './ceo/CeoAuthGate';
import { CeoSectionPanels, type CeoOverviewData, type CeoRevenueData } from './ceo/CeoSectionPanels';

interface CeoPortalAppProps {
  lang: Lang;
  section: CeoSectionKey;
  onNavigatePath: (path: string) => void;
  onToggleLang: () => void;
}

const NAV_ITEMS: Array<{
  key: CeoSectionKey;
  labelEn: string;
  labelBn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', labelEn: 'CEO Overview', labelBn: 'CEO ওভারভিউ', icon: LayoutDashboard },
  { key: 'users', labelEn: 'User Management', labelBn: 'ব্যবহারকারী', icon: Users },
  { key: 'creators', labelEn: 'Creator Management', labelBn: 'ক্রিয়েটর', icon: Video },
  { key: 'revenue', labelEn: 'Revenue & Reports', labelBn: 'আয় ও রিপোর্ট', icon: BarChart3 },
  { key: 'payments', labelEn: 'Payment Management', labelBn: 'পেমেন্ট', icon: CreditCard },
  { key: 'copyright', labelEn: 'Copyright & Legal', labelBn: 'কপিরাইট ও আইনি', icon: Scale },
  { key: 'complaints', labelEn: 'Complaints & Appeals', labelBn: 'অভিযোগ ও আপিল', icon: Flag },
  { key: 'audit', labelEn: 'Security & Audit Logs', labelBn: 'অডিট লগ', icon: ShieldAlert },
  { key: 'admins', labelEn: 'Admin Permissions', labelBn: 'অ্যাডমিন অনুমতি', icon: UserCog },
  { key: 'settings', labelEn: 'Platform Settings', labelBn: 'সেটিংস', icon: Settings },
];

export const CeoPortalApp: React.FC<CeoPortalAppProps> = ({
  lang,
  section,
  onNavigatePath,
  onToggleLang,
}) => {
  // SECURITY: Keep CEO bearer token strictly in React memory (never localStorage/sessionStorage)
  const [ceoToken, setCeoToken] = useState<string | null>(null);
  const [ceoSession, setCeoSession] = useState<CeoSessionInfo | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [overview, setOverview] = useState<CeoOverviewData | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [creators, setCreators] = useState<CeoManagedCreator[]>([]);
  const [kycProfiles, setKycProfiles] = useState<KycProfile[]>([]);
  const [revenue, setRevenue] = useState<CeoRevenueData | null>(null);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [providerDiagnostics, setProviderDiagnostics] = useState<ProviderDiagnosticReport | null>(null);
  const [checkingProviders, setCheckingProviders] = useState(false);
  const [copyrightCases, setCopyrightCases] = useState<CopyrightCaseRecord[]>([]);
  const [rightsReferences, setRightsReferences] = useState<RightsReference[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [admins, setAdmins] = useState<AdminPermissionRecord[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      if (!ceoToken) throw new Error('Unauthenticated');
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${ceoToken}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401 || res.status === 403) {
        setCeoToken(null);
        setCeoSession(null);
        throw new Error('Session expired or access denied.');
      }
      return res;
    },
    [ceoToken],
  );

  const loadAll = useCallback(async () => {
    if (!ceoToken) return;
    setBusy(true);
    try {
      const [ov, us, cr, rv, py, cp, cm, au, ad, st, pd] = await Promise.all([
        apiFetch('/api/ceo/overview').then((r) => r.json()),
        apiFetch('/api/ceo/users').then((r) => r.json()),
        apiFetch('/api/ceo/creators').then((r) => r.json()),
        apiFetch('/api/ceo/revenue').then((r) => r.json()),
        apiFetch('/api/ceo/payments').then((r) => r.json()),
        apiFetch('/api/ceo/copyright').then((r) => r.json()),
        apiFetch('/api/ceo/complaints').then((r) => r.json()),
        apiFetch('/api/ceo/audit').then((r) => r.json()),
        apiFetch('/api/ceo/admins').then((r) => r.json()),
        apiFetch('/api/ceo/settings').then((r) => r.json()),
        apiFetch('/api/ceo/providers/diagnostics').then((r) => r.json()),
      ]);
      setOverview(ov);
      setUsers(us.users || []);
      setCreators(cr.creators || []);
      setKycProfiles(cr.kycProfiles || []);
      setRevenue(rv);
      setPayoutRequests(py.payoutRequests || []);
      setProviderDiagnostics(pd || null);
      setCopyrightCases(cp.cases || []);
      setRightsReferences(cp.rightsReferences || []);
      setComplaints(cm.complaints || []);
      setAuditLogs(au.auditLogs || []);
      setAdmins(ad.admins || []);
      setSettings(st.settings || null);
    } catch (err) {
      setToast({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load dashboard data.' });
    } finally {
      setBusy(false);
    }
  }, [apiFetch, ceoToken]);

  const handleCheckProviders = useCallback(async () => {
    if (!ceoToken) return;
    setCheckingProviders(true);
    setToast(null);
    try {
      const res = await apiFetch('/api/ceo/providers/check', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to check provider readiness.');
      const report = (await res.json()) as ProviderDiagnosticReport;
      setProviderDiagnostics(report);
      setToast({
        kind: 'ok',
        text:
          lang === 'bn'
            ? `যাচাই সম্পন্ন: ${report.summary.configured}/${report.summary.total}টি পার্টনার কনফিগার করা আছে।`
            : `Readiness checked: ${report.summary.configured}/${report.summary.total} partner adapters configured.`,
      });
    } catch (err) {
      setToast({ kind: 'err', text: err instanceof Error ? err.message : 'Readiness check failed.' });
    } finally {
      setCheckingProviders(false);
    }
  }, [apiFetch, ceoToken, lang]);

  useEffect(() => {
    if (ceoToken) {
      void loadAll();
    }
  }, [ceoToken, loadAll]);

  async function handleLogout() {
    if (ceoToken) {
      await fetch('/api/ceo/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ceoToken}` },
      }).catch(() => {});
    }
    setCeoToken(null);
    setCeoSession(null);
  }

  async function runMutation(fn: () => Promise<void>, okText: string) {
    setBusy(true);
    setToast(null);
    try {
      await fn();
      await loadAll();
      setToast({ kind: 'ok', text: okText });
    } catch (err) {
      setToast({ kind: 'err', text: err instanceof Error ? err.message : 'Operation failed.' });
    } finally {
      setBusy(false);
    }
  }

  if (!ceoToken || !ceoSession) {
    return (
      <CeoAuthGate
        lang={lang}
        onToggleLang={onToggleLang}
        onBackToPublic={() => onNavigatePath('/')}
        onAuthenticated={(token, session) => {
          setCeoToken(token);
          setCeoSession(session);
        }}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((i) => i.key === section) ?? NAV_ITEMS[0];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0F1E36] text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="nexora-glow w-8 h-8 rounded-lg bg-[#C89F45] text-[#0F1E36] font-extrabold text-sm flex items-center justify-center shrink-0">
            N
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-sm font-extrabold tracking-tight truncate">
              NEXORA <span className="text-[#DFB967]">CEO</span>
            </p>
            <p className="text-[10px] tracking-[0.12em] uppercase text-slate-400 truncate">
              Private Control
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="CEO Dashboard sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.key === section;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onNavigatePath(getCeoPath(item.key));
                setMobileDrawerOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'nexora-glow bg-[#C89F45] text-[#0F1E36]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{lang === 'bn' ? item.labelBn : item.labelEn}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => onNavigatePath('/')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <span>{lang === 'bn' ? 'NEXORA.TUBE দেখুন' : 'Open NEXORA.TUBE'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-200 hover:bg-red-500/20 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6FA] text-[#0F1E36]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200/80 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-2xl">{SidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      {/* Main Executive Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0F1E36] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F1E36] truncate">
                {lang === 'bn' ? activeNav.labelBn : activeNav.labelEn}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDF9EE] border border-[#E5D3A3] text-[11px] font-bold text-[#7A5B18]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#9A7426]" />
              {ceoSession.displayName} · 2FA
            </span>
            <button
              type="button"
              onClick={onToggleLang}
              className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg text-[#0F1E36] hover:bg-[#FAF6EC] cursor-pointer"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#19335A] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'লগআউট' : 'Sign Out'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-5">
          {toast && (
            <div
              className={`px-4 py-3 rounded-xl border text-xs font-medium ${
                toast.kind === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {toast.text}
            </div>
          )}

          <CeoSectionPanels
            lang={lang}
            section={section}
            overview={overview}
            users={users}
            creators={creators}
            kycProfiles={kycProfiles}
            revenue={revenue}
            payoutRequests={payoutRequests}
            providerDiagnostics={providerDiagnostics}
            checkingProviders={checkingProviders}
            onCheckProviders={handleCheckProviders}
            copyrightCases={copyrightCases}
            rightsReferences={rightsReferences}
            complaints={complaints}
            auditLogs={auditLogs}
            admins={admins}
            settings={settings}
            busy={busy}
            onNavigateSection={(s) => onNavigatePath(getCeoPath(s))}
            onRefresh={loadAll}
            onUpdateUserStatus={(uid, status: AccountStatus) =>
              runMutation(async () => {
                const res = await apiFetch(`/api/ceo/users/${encodeURIComponent(uid)}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ accountStatus: status }),
                });
                if (!res.ok) throw new Error('Failed to update user status.');
              }, `User ${uid} updated to ${status}.`)
            }
            onUpdateCreator={(uid, patch) =>
              runMutation(async () => {
                const res = await apiFetch(`/api/ceo/creators/${encodeURIComponent(uid)}`, {
                  method: 'PATCH',
                  body: JSON.stringify(patch),
                });
                if (!res.ok) throw new Error('Failed to update creator.');
              }, `Creator ${uid} governance updated.`)
            }
            onUpdatePayout={(id, status: PayoutStatus) =>
              runMutation(async () => {
                const res = await apiFetch(`/api/ceo/payments/${encodeURIComponent(id)}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ status }),
                });
                if (!res.ok) throw new Error('Failed to update payout.');
              }, `Payout ${id} marked ${status}.`)
            }
            onUpdateCopyright={(id, status: CopyrightCaseStatus) =>
              runMutation(async () => {
                const res = await apiFetch(`/api/ceo/copyright/${encodeURIComponent(id)}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ status }),
                });
                if (!res.ok) throw new Error('Failed to update copyright case.');
              }, `Copyright case ${id} marked ${status}.`)
            }
            onUpdateComplaint={(id, status: ComplaintStatus, note: string) =>
              runMutation(async () => {
                const res = await apiFetch(`/api/ceo/complaints/${encodeURIComponent(id)}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ status, reviewerNote: note }),
                });
                if (!res.ok) throw new Error('Failed to update complaint.');
              }, `Complaint ${id} updated to ${status}.`)
            }
            onAddAdmin={(payload: { email: string; displayName: string; title: string; permissions: AdminPermissionScope[] }) =>
              runMutation(async () => {
                const res = await apiFetch('/api/ceo/admins', {
                  method: 'POST',
                  body: JSON.stringify(payload),
                });
                if (!res.ok) {
                  const data = await res.json().catch(() => ({}));
                  throw new Error(data.error || 'Failed to assign admin.');
                }
              }, `Assigned admin permissions to ${payload.email}.`)
            }
            onUpdateAdminStatus={(id, status) =>
              runMutation(async () => {
                const res = await apiFetch(`/api/ceo/admins/${encodeURIComponent(id)}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ status }),
                });
                if (!res.ok) throw new Error('Failed to update admin status.');
              }, `Admin access ${status}.`)
            }
            onSaveSettings={(patch) =>
              runMutation(async () => {
                const res = await apiFetch('/api/ceo/settings', {
                  method: 'PATCH',
                  body: JSON.stringify(patch),
                });
                if (!res.ok) throw new Error('Failed to save settings.');
              }, 'Platform settings updated.')
            }
            onExportJson={async () => {
              const res = await apiFetch('/api/ceo/export-snapshot');
              const data = await res.json();
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `nexora-ceo-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          />
        </main>
      </div>
    </div>
  );
};
