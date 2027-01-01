import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { CeoSectionKey } from '../../core/routing';
import type {
  AccountStatus,
  AdminPermissionRecord,
  AdminPermissionScope,
  AuditLog,
  CeoManagedCreator,
  ComplaintRecord,
  ComplaintStatus,
  CopyrightCaseRecord,
  CopyrightCaseStatus,
  KycProfile,
  Lang,
  LedgerEntry,
  PayoutRequest,
  PayoutStatus,
  PlatformSettings,
  ProviderDiagnosticReport,
  RightsReference,
  UserAccount,
} from '../../core/types';
import { ProviderCredentialsPanel } from './ProviderCredentialsPanel';

export interface CeoOverviewData {
  metrics: {
    totalUsers: number;
    activeCreators: number;
    totalVideos: number;
    totalValidViews: number;
    grossRevenueBdt: number;
    platformFeeBdt: number;
    pendingSettlementBdt: number;
    pendingPayouts: number;
    openComplaints: number;
    openCopyrightCases: number;
    flaggedViews: number;
    activeAdmins: number;
  };
  recentAudit: AuditLog[];
  recentComplaints: ComplaintRecord[];
}

export interface CeoRevenueData {
  totals: {
    grossBdt: number;
    platformFeeBdt: number;
    netCreatorBdt: number;
    availableBdt: number;
    pendingSettlementBdt: number;
  };
  breakdown: Array<{
    type: string;
    grossBdt: number;
    platformFeeBdt: number;
    netCreatorBdt: number;
    count: number;
  }>;
  ledgerEntries: LedgerEntry[];
}

interface CeoSectionPanelsProps {
  lang: Lang;
  section: CeoSectionKey;
  overview: CeoOverviewData | null;
  users: UserAccount[];
  creators: CeoManagedCreator[];
  kycProfiles: KycProfile[];
  revenue: CeoRevenueData | null;
  payoutRequests: PayoutRequest[];
  providerDiagnostics: ProviderDiagnosticReport | null;
  checkingProviders: boolean;
  onCheckProviders: () => Promise<void>;
  copyrightCases: CopyrightCaseRecord[];
  rightsReferences: RightsReference[];
  complaints: ComplaintRecord[];
  auditLogs: AuditLog[];
  admins: AdminPermissionRecord[];
  settings: PlatformSettings | null;
  busy: boolean;
  onNavigateSection: (s: CeoSectionKey) => void;
  onRefresh: () => Promise<void>;
  onUpdateUserStatus: (uid: string, status: AccountStatus) => Promise<void>;
  onUpdateCreator: (
    uid: string,
    patch: {
      monetizationEnabled?: boolean;
      kycStatus?: 'approved' | 'rejected' | 'pending';
      customAdTagStatus?: 'approved' | 'rejected' | 'pending_review' | 'not_set';
    },
  ) => Promise<void>;
  onUpdatePayout: (id: string, status: PayoutStatus) => Promise<void>;
  onUpdateCopyright: (id: string, status: CopyrightCaseStatus) => Promise<void>;
  onUpdateComplaint: (id: string, status: ComplaintStatus, note: string) => Promise<void>;
  onAddAdmin: (payload: { email: string; displayName: string; title: string; permissions: AdminPermissionScope[] }) => Promise<void>;
  onUpdateAdminStatus: (id: string, status: 'active' | 'revoked') => Promise<void>;
  onSaveSettings: (patch: Partial<PlatformSettings>) => Promise<void>;
  onExportJson: () => Promise<void>;
}

const ALL_SCOPES: AdminPermissionScope[] = ['moderation', 'finance', 'copyright', 'domains', 'support'];

export const CeoSectionPanels: React.FC<CeoSectionPanelsProps> = ({
  lang,
  section,
  overview,
  users,
  creators,
  kycProfiles,
  revenue,
  payoutRequests,
  providerDiagnostics,
  checkingProviders,
  onCheckProviders,
  copyrightCases,
  rightsReferences,
  complaints,
  auditLogs,
  admins,
  settings,
  busy,
  onNavigateSection,
  onRefresh,
  onUpdateUserStatus,
  onUpdateCreator,
  onUpdatePayout,
  onUpdateCopyright,
  onUpdateComplaint,
  onAddAdmin,
  onUpdateAdminStatus,
  onSaveSettings,
  onExportJson,
}) => {
  const [userSearch, setUserSearch] = useState('');
  const [complaintFilter, setComplaintFilter] = useState<'all' | ComplaintStatus>('all');
  const [complaintNotes, setComplaintNotes] = useState<Record<string, string>>({});

  // Add admin form state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminTitle, setAdminTitle] = useState('Operations Admin');
  const [adminScopes, setAdminScopes] = useState<AdminPermissionScope[]>(['moderation', 'support']);

  // Settings draft synced lazily
  const [settingsDraft, setSettingsDraft] = useState<PlatformSettings | null>(null);
  const currentSettings = settingsDraft ?? settings;

  function toggleScope(scope: AdminPermissionScope) {
    setAdminScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adminEmail.trim() || !adminName.trim()) return;
    await onAddAdmin({
      email: adminEmail.trim(),
      displayName: adminName.trim(),
      title: adminTitle.trim(),
      permissions: adminScopes,
    });
    setAdminEmail('');
    setAdminName('');
    setAdminTitle('Operations Admin');
    setAdminScopes(['moderation', 'support']);
  }

  if (section === 'overview') {
    const m = overview?.metrics;
    const kpis = [
      { label: lang === 'bn' ? 'মোট আয় (BDT)' : 'Gross Revenue (BDT)', value: `৳${(m?.grossRevenueBdt ?? 0).toLocaleString()}`, accent: 'text-[#9A7426]' },
      { label: lang === 'bn' ? 'প্ল্যাটফর্ম ফি' : 'Platform Fee (BDT)', value: `৳${(m?.platformFeeBdt ?? 0).toLocaleString()}`, accent: 'text-[#0F1E36]' },
      { label: lang === 'bn' ? 'মোট ব্যবহারকারী' : 'Total Users', value: String(m?.totalUsers ?? 0), accent: 'text-[#0F1E36]' },
      { label: lang === 'bn' ? 'সক্রিয় ক্রিয়েটর' : 'Active Creators', value: String(m?.activeCreators ?? 0), accent: 'text-[#0F1E36]' },
      { label: lang === 'bn' ? 'খোলা অভিযোগ ও আপিল' : 'Open Complaints', value: String(m?.openComplaints ?? 0), accent: (m?.openComplaints ?? 0) > 0 ? 'text-amber-700' : 'text-emerald-700' },
      { label: lang === 'bn' ? 'অপেক্ষমাণ পেআউট' : 'Pending Payouts', value: String(m?.pendingPayouts ?? 0), accent: 'text-[#0F1E36]' },
      { label: lang === 'bn' ? 'কপিরাইট কেস' : 'Copyright Cases', value: String(m?.openCopyrightCases ?? 0), accent: 'text-[#0F1E36]' },
      { label: lang === 'bn' ? 'সক্রিয় অ্যাডমিন' : 'Active Admins', value: String(m?.activeAdmins ?? 0), accent: 'text-[#0F1E36]' },
    ];

    return (
      <div className="space-y-6">
        <div className="bg-[#162945] text-white rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#C89F45]/30">
          <div className="space-y-1">
            <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#DFB967]">
              {lang === 'bn' ? 'এক্সিকিউটিভ সারাংশ' : 'EXECUTIVE SUMMARY'}
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {lang === 'bn' ? 'স্বাগতম, CEO Sagor' : 'Welcome back, CEO Sagor'}
            </h2>
            <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
              {lang === 'bn'
                ? 'এই প্রাইভেট কন্ট্রোল প্যানেলটি মূল NEXORA.TUBE ওয়েবসাইট থেকে সম্পূর্ণ আলাদা এবং 2FA দ্বারা সুরক্ষিত।'
                : 'This private control portal is fully isolated from NEXORA.TUBE public navigation and protected by server-side RBAC + RFC 6238 2FA.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={busy}
              className="px-3.5 py-2 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/15 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => void onExportJson()}
              className="px-3.5 py-2 text-xs font-semibold bg-[#C89F45] hover:bg-[#B89038] text-[#0F1E36] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'স্ন্যাপশট JSON' : 'Export Snapshot'}
            </button>
            <a
              href="/api/platform/export-zip"
              download="nexora-platform-v5.zip"
              className="px-3.5 py-2 text-xs font-semibold bg-white text-[#0F1E36] hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'V5 ZIP' : 'Download V5 ZIP'}
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((card) => (
            <div
              key={card.label}
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 shadow-[0_1px_2px_rgba(15,30,54,0.03)]"
            >
              <p className="text-[11px] font-medium text-slate-500">{card.label}</p>
              <p className={`text-2xl font-extrabold font-mono-tabular ${card.accent}`}>{card.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'সাম্প্রতিক অভিযোগ ও আপিল' : 'Recent Complaints & Appeals'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigateSection('complaints')}
                className="text-xs font-semibold text-[#9A7426] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'View all'}
              </button>
            </div>
            <div className="space-y-2.5">
              {(overview?.recentComplaints ?? []).map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F1E36] truncate">{c.subject}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FDF9EE] border border-[#E5D3A3] text-[#7A5B18] whitespace-nowrap">
                      {c.status}
                    </span>
                  </div>
                  <p className="text-slate-500 truncate">
                    {c.reporterName} · {c.category}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'সর্বশেষ নিরাপত্তা ও অডিট লগ' : 'Latest Security & Audit Logs'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigateSection('audit')}
                className="text-xs font-semibold text-[#9A7426] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'View all'}
              </button>
            </div>
            <div className="space-y-2.5">
              {(overview?.recentAudit ?? []).map((l) => (
                <div key={l.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#0F1E36]">{l.action}</span>
                    <span className="text-[10px] text-slate-400">{new Date(l.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-slate-600 line-clamp-1">{l.summary}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (section === 'users') {
    const q = userSearch.trim().toLowerCase();
    const filtered = users.filter(
      (u) => !q || u.displayName.toLowerCase().includes(q) || u.uid.toLowerCase().includes(q) || u.role.toLowerCase().includes(q),
    );
    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'ব্যবহারকারী ব্যবস্থাপনা' : 'User Management'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'bn' ? 'Viewer ও Creator অ্যাকাউন্টের অবস্থা নিয়ন্ত্রণ করুন।' : 'Inspect roles and enforce account suspensions or bans.'}
            </p>
          </div>
          <input
            type="search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder={lang === 'bn' ? 'নাম বা রোল খুঁজুন...' : 'Filter by name, UID, or role...'}
            className="w-full sm:w-64 px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F1E36]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">User</th>
                <th className="py-2.5 pr-4 font-semibold">Role</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 pr-4">
                    <p className="font-bold text-[#0F1E36]">{u.displayName}</p>
                    <p className="font-mono text-[11px] text-slate-400">{u.uid}</p>
                  </td>
                  <td className="py-3 pr-4 uppercase font-semibold text-slate-600">{u.role}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        u.accountStatus === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : u.accountStatus === 'suspended'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                    {(['active', 'suspended', 'banned'] as AccountStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={u.accountStatus === st || busy}
                        onClick={() => void onUpdateUserStatus(u.uid, st)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-40 ${
                          st === 'active'
                            ? 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'
                            : st === 'suspended'
                              ? 'border-amber-200 text-amber-800 hover:bg-amber-50'
                              : 'border-red-200 text-red-800 hover:bg-red-50'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (section === 'creators') {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'ক্রিয়েটর ব্যবস্থাপনা ও KYC' : 'Creator Management & KYC'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {creators.map((c) => (
              <div key={c.uid} className="border border-slate-200 rounded-xl p-5 space-y-3 bg-slate-50/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F1E36] truncate">{c.channelName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{c.email}</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FDF9EE] border border-[#E5D3A3] text-[#7A5B18]">
                    KYC: {c.kycStatus}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                  <div className="bg-white p-2 rounded border border-slate-100">
                    <p className="text-[10px] text-slate-400">Views</p>
                    <p className="font-bold text-[#0F1E36]">{c.totalViews.toLocaleString()}</p>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-100">
                    <p className="text-[10px] text-slate-400">Earned</p>
                    <p className="font-bold text-[#9A7426]">৳{c.earnedBdt.toLocaleString()}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUpdateCreator(c.uid, { monetizationEnabled: !c.monetizationEnabled })}
                    className={`flex-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                      c.monetizationEnabled
                        ? 'bg-[#0F1E36] text-white border-[#0F1E36]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {c.monetizationEnabled ? 'Monetization: ON' : 'Monetization: OFF'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || c.kycStatus === 'approved'}
                    onClick={() => void onUpdateCreator(c.uid, { kycStatus: 'approved' })}
                    className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-emerald-300 text-emerald-800 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
                  >
                    Approve KYC
                  </button>
                </div>
                {c.customAdTagUrl && (
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F1E36]">Custom VAST/GAM Tag</span>
                      <span className="uppercase font-bold text-[#7A5B18]">
                        {c.customAdTagStatus || 'pending_review'}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-slate-600 break-all">{c.customAdTagUrl}</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busy || c.customAdTagStatus === 'approved'}
                        onClick={() => void onUpdateCreator(c.uid, { customAdTagStatus: 'approved' })}
                        className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Approve Tag
                      </button>
                      <button
                        type="button"
                        disabled={busy || c.customAdTagStatus === 'rejected'}
                        onClick={() => void onUpdateCreator(c.uid, { customAdTagStatus: 'rejected' })}
                        className="px-2 py-1 rounded border border-red-300 text-red-700 font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Reject Tag
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-[#0F1E36]">KYC Metadata Queue ({kycProfiles.length})</h3>
          {kycProfiles.map((k) => (
            <div key={k.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-[#0F1E36]">{k.businessName} · {k.legalEntityType}</p>
                <p className="text-slate-500">{k.payoutChannel} · {k.maskedReference}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold uppercase text-[#8A6721]">{k.status}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onUpdateCreator(k.creatorUid, { kycStatus: 'approved' })}
                  className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onUpdateCreator(k.creatorUid, { kycStatus: 'rejected' })}
                  className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold cursor-pointer"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </section>
      </div>
    );
  }

  if (section === 'revenue') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Gross Ledger Volume</p>
            <p className="text-2xl font-extrabold font-mono-tabular text-[#0F1E36]">৳{(revenue?.totals.grossBdt ?? 0).toLocaleString()}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">NEXORA Platform Fee</p>
            <p className="text-2xl font-extrabold font-mono-tabular text-[#9A7426]">৳{(revenue?.totals.platformFeeBdt ?? 0).toLocaleString()}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Net Creator Available</p>
            <p className="text-2xl font-extrabold font-mono-tabular text-emerald-700">৳{(revenue?.totals.availableBdt ?? 0).toLocaleString()}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Pending Settlement</p>
            <p className="text-2xl font-extrabold font-mono-tabular text-amber-700">৳{(revenue?.totals.pendingSettlementBdt ?? 0).toLocaleString()}</p>
          </div>
        </div>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'আয় ও আর্থিক প্রতিবেদন (BDT লেজার)' : 'Revenue & Financial Breakdown'}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Category</th>
                  <th className="py-2 pr-4 font-semibold">Entries</th>
                  <th className="py-2 pr-4 font-semibold">Gross BDT</th>
                  <th className="py-2 pr-4 font-semibold">Platform Fee</th>
                  <th className="py-2 font-semibold">Creator Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono-tabular">
                {(revenue?.breakdown ?? []).map((b) => (
                  <tr key={b.type}>
                    <td className="py-2.5 pr-4 font-sans font-bold text-[#0F1E36]">{b.type}</td>
                    <td className="py-2.5 pr-4">{b.count}</td>
                    <td className="py-2.5 pr-4">৳{b.grossBdt.toLocaleString()}</td>
                    <td className="py-2.5 pr-4 text-[#9A7426]">৳{b.platformFeeBdt.toLocaleString()}</td>
                    <td className="py-2.5 text-emerald-700">৳{b.netCreatorBdt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-[#0F1E36]">Recent Double-Entry Ledger Lines</h3>
          <div className="space-y-2">
            {(revenue?.ledgerEntries ?? []).map((e) => (
              <div key={e.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-[#0F1E36]">{e.entryType} · <span className="font-mono font-normal text-slate-500">{e.referenceId}</span></p>
                  <p className="text-slate-500">{e.note}</p>
                </div>
                <div className="text-right font-mono-tabular">
                  <p className="font-bold text-[#0F1E36]">৳{e.grossBdt} gross</p>
                  <p className="text-[11px] text-[#8A6721]">{e.status}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (section === 'payments') {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'পেমেন্ট ও পেআউট ব্যবস্থাপনা' : 'Payment & Payout Management'}
          </h2>
          <div className="space-y-3">
            {payoutRequests.map((p) => (
              <div key={p.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-bold text-[#0F1E36]">
                    ৳{p.amountBdt.toLocaleString()} · {p.channel} ({p.maskedAccountRef})
                  </p>
                  <p className="text-slate-500">Creator: {p.creatorUid} · Status: <strong className="text-[#8A6721]">{p.status}</strong></p>
                  {p.reviewerNote && <p className="text-slate-500 italic">{p.reviewerNote}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUpdatePayout(p.id, 'approved_manual_batch')}
                    className="px-3 py-1.5 rounded-lg bg-[#0F1E36] text-white font-semibold cursor-pointer"
                  >
                    Approve Batch
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUpdatePayout(p.id, 'settled')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
                  >
                    Mark Settled
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUpdatePayout(p.id, 'rejected')}
                    className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <ProviderCredentialsPanel
          lang={lang}
          diagnostics={providerDiagnostics}
          checking={checkingProviders}
          onCheckReadiness={onCheckProviders}
        />
      </div>
    );
  }

  if (section === 'copyright') {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'কপিরাইট ও আইনি পর্যালোচনা' : 'Copyright & Legal Cases'}
          </h2>
          <div className="space-y-3">
            {copyrightCases.map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#0F1E36]">{c.title}</p>
                    <p className="text-slate-500">Claimant: {c.claimant} · SHA-256 prefix: <span className="font-mono">{c.sha256Prefix}</span></p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FDF9EE] border border-[#E5D3A3] text-[#7A5B18] font-bold text-[10px] uppercase">
                    {c.status}
                  </span>
                </div>
                <p className="text-slate-700">{c.reason}</p>
                <div className="flex flex-wrap gap-2">
                  {(['cleared', 'takedown_pending', 'removed'] as CopyrightCaseStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busy || c.status === st}
                      onClick={() => void onUpdateCopyright(c.id, st)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F1E36] text-[#0F1E36] font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Mark {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-[#0F1E36]">Registered Exact-File SHA-256 References</h3>
          {rightsReferences.map((r) => (
            <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
              <p className="font-bold text-[#0F1E36]">{r.title} ({r.mediaType})</p>
              <p className="font-mono text-[11px] text-slate-500 break-all">{r.sha256}</p>
            </div>
          ))}
        </section>
      </div>
    );
  }

  if (section === 'complaints') {
    const filtered = complaints.filter((c) => complaintFilter === 'all' || c.status === complaintFilter);
    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'অভিযোগ ও আপিল পর্যালোচনা' : 'Complaints & Appeals Queue'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'পাবলিক পোর্টাল থেকে পাঠানো সকল অভিযোগ ও আপিল এখানে মানব-পর্যালোচনা করা হয়।'
                : 'Review submissions from NEXORA.TUBE Viewer Accounts and issue documented decisions.'}
            </p>
          </div>
          <select
            value={complaintFilter}
            onChange={(e) => setComplaintFilter(e.target.value as 'all' | ComplaintStatus)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="escalated">Escalated</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="space-y-4">
          {filtered.length === 0 && (
            <p className="text-xs text-slate-500 py-6 text-center">No complaints matched the current filter.</p>
          )}
          {filtered.map((c) => (
            <div key={c.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#0F1E36]">{c.subject}</p>
                  <p className="text-slate-500">
                    {c.reporterName} ({c.reporterEmail}) · <span className="uppercase font-semibold">{c.category}</span>
                    {c.targetRef ? ` · Ref: ${c.targetRef}` : ''}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FDF9EE] border border-[#E5D3A3] text-[#7A5B18] font-bold text-[10px] uppercase">
                  {c.status}
                </span>
              </div>
              <p className="text-slate-700 leading-relaxed">{c.details}</p>
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200/70">
                <input
                  value={complaintNotes[c.id] ?? c.reviewerNote}
                  onChange={(e) => setComplaintNotes((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  placeholder="CEO decision note..."
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUpdateComplaint(c.id, 'investigating', complaintNotes[c.id] ?? c.reviewerNote)}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-900 bg-amber-50 font-semibold cursor-pointer"
                  >
                    Investigate
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUpdateComplaint(c.id, 'resolved', complaintNotes[c.id] ?? c.reviewerNote)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUpdateComplaint(c.id, 'rejected', complaintNotes[c.id] ?? c.reviewerNote)}
                    className="px-2.5 py-1.5 rounded-lg border border-red-300 text-red-700 bg-white font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (section === 'audit') {
    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'নিরাপত্তা ও অডিট লগ' : 'Security & Audit Logs'}
            </h2>
            <p className="text-xs text-slate-500">
              Chronological record of CEO logins, 2FA verification events, governance updates, and settings changes.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="w-4 h-4" />
            {auditLogs.length} events
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-semibold">Timestamp</th>
                <th className="py-2 pr-4 font-semibold">Action</th>
                <th className="py-2 pr-4 font-semibold">Actor</th>
                <th className="py-2 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-bold text-[#0F1E36] whitespace-nowrap">{l.action}</td>
                  <td className="py-2.5 pr-4 text-slate-600 whitespace-nowrap">{l.actorUid}</td>
                  <td className="py-2.5 text-slate-700">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (section === 'admins') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'নতুন অ্যাডমিন নিয়োগ' : 'Assign Scoped Admin'}
            </h2>
          </div>
          <form onSubmit={handleAdminSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Display Name</label>
              <input
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="e.g. Nadia Karim"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@nexora.tube"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Title / Role Label</label>
              <input
                value={adminTitle}
                onChange={(e) => setAdminTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-700">Permission Scopes</p>
              <div className="flex flex-wrap gap-2">
                {ALL_SCOPES.map((sc) => {
                  const active = adminScopes.includes(sc);
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => toggleScope(sc)}
                      className={`px-2.5 py-1 rounded-lg border font-semibold capitalize cursor-pointer ${
                        active
                          ? 'bg-[#0F1E36] text-white border-[#0F1E36]'
                          : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      {sc}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#C89F45] text-[#0F1E36] font-bold rounded-lg hover:bg-[#B89038] cursor-pointer"
            >
              Assign Admin Permissions
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn' ? 'অ্যাডমিন অনুমতি তালিকা' : 'Active & Revoked Admins'}
            </h2>
          </div>
          <div className="space-y-3">
            {admins.map((a) => (
              <div key={a.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <p className="font-bold text-[#0F1E36]">{a.displayName} <span className="font-normal text-slate-500">· {a.title}</span></p>
                  <p className="text-slate-500">{a.email}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {a.permissions.map((perm) => (
                      <span key={perm} className="px-2 py-0.5 rounded bg-[#FDF9EE] border border-[#E5D3A3] text-[#7A5B18] font-semibold uppercase text-[10px]">
                        {perm}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onUpdateAdminStatus(a.id, a.status === 'active' ? 'revoked' : 'active')}
                  className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer shrink-0 ${
                    a.status === 'active'
                      ? 'border-red-300 text-red-700 hover:bg-red-50'
                      : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {a.status === 'active' ? 'Revoke Access' : 'Restore Access'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // settings section
  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 max-w-3xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'প্ল্যাটফর্ম সেটিংস' : 'Platform Settings'}
          </h2>
          <p className="text-xs text-slate-500">
            Global controls for NEXORA.TUBE and CEO Portal security policies.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
          <Lock className="w-3 h-3" /> 2FA Enforced
        </span>
      </div>

      {currentSettings && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <div>
                <p className="font-bold text-[#0F1E36]">Maintenance Mode</p>
                <p className="text-slate-500">Pause public uploads during upgrades</p>
              </div>
              <input
                type="checkbox"
                checked={currentSettings.maintenanceMode}
                onChange={(e) => setSettingsDraft({ ...currentSettings, maintenanceMode: e.target.checked })}
                className="w-4 h-4 accent-[#0F1E36]"
              />
            </label>

            <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <div>
                <p className="font-bold text-[#0F1E36]">Allow New Registrations</p>
                <p className="text-slate-500">Open viewer & creator onboarding</p>
              </div>
              <input
                type="checkbox"
                checked={currentSettings.allowNewRegistrations}
                onChange={(e) => setSettingsDraft({ ...currentSettings, allowNewRegistrations: e.target.checked })}
                className="w-4 h-4 accent-[#0F1E36]"
              />
            </label>

            <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <div>
                <p className="font-bold text-[#0F1E36]">Public Monetization</p>
                <p className="text-slate-500">Enable tips & channel pass checkout</p>
              </div>
              <input
                type="checkbox"
                checked={currentSettings.enablePublicMonetization}
                onChange={(e) => setSettingsDraft({ ...currentSettings, enablePublicMonetization: e.target.checked })}
                className="w-4 h-4 accent-[#0F1E36]"
              />
            </label>

            <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <div>
                <p className="font-bold text-[#0F1E36]">
                  {lang === 'bn' ? 'ক্রিয়েটর কাস্টম Ad Tag' : 'Allow Creator Custom Ad Tags'}
                </p>
                <p className="text-slate-500">
                  {lang === 'bn'
                    ? 'চ্যানেল মালিকরা নিজস্ব HTTPS GAM/VAST ট্যাগ জমা দিতে পারবে'
                    : 'Let channels submit HTTPS GAM/VAST tags for CEO review'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={currentSettings.allowCreatorCustomAdTags ?? true}
                onChange={(e) => setSettingsDraft({ ...currentSettings, allowCreatorCustomAdTags: e.target.checked })}
                className="w-4 h-4 accent-[#0F1E36]"
              />
            </label>

            <div className="flex items-center justify-between p-4 rounded-xl border border-[#E5D3A3] bg-[#FDF9EE]">
              <div>
                <p className="font-bold text-[#0F1E36]">CEO Two-Factor Auth</p>
                <p className="text-[#7A5B18]">Permanently required by policy</p>
              </div>
              <CheckCircle2 className="w-5 h-5 text-[#9A7426]" />
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="primary-merchant-select" className="font-bold text-[#0F1E36]">
                {lang === 'bn' ? 'প্রাথমিক মার্চেন্ট প্রোভাইডার (যেকোনো সময় পরিবর্তনযোগ্য)' : 'Primary Merchant Provider (Switchable Anytime)'}
              </label>
              <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-[#FDF9EE] border border-[#E5D3A3] text-[#7A5B18]">
                {currentSettings.primaryMerchantProvider === 'google_merchant'
                  ? lang === 'bn' ? 'ডিফল্ট (Google Merchant)' : 'Default (Google Merchant)'
                  : currentSettings.primaryMerchantProvider.replace('_', ' ')}
              </span>
            </div>
            <select
              id="primary-merchant-select"
              value={currentSettings.primaryMerchantProvider || 'google_merchant'}
              onChange={(e) =>
                setSettingsDraft({
                  ...currentSettings,
                  primaryMerchantProvider: e.target.value as PlatformSettings['primaryMerchantProvider'],
                })
              }
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-[#0F1E36]"
            >
              <option value="google_merchant">
                {lang === 'bn'
                  ? 'Google Merchant Center / Google Pay (অস্থায়ী ডিফল্ট — আসল ID পরে যোগ করুন)'
                  : 'Google Merchant Center / Google Pay (Temporary Default — Add real ID later)'}
              </option>
              <option value="sslcommerz">SSLCOMMERZ (BD Cards / MFS / Netbanking)</option>
              <option value="bkash">bKash Merchant & Payout API</option>
              <option value="nagad_manual">Nagad / Rocket / Bank (Manual Finance Review)</option>
            </select>
            <p className="text-[11px] text-slate-500">
              {lang === 'bn'
                ? 'এখন Google Merchant নির্বাচন করে রাখা হয়েছে। কোনো লাইভ চার্জ হবে না যতক্ষণ না Settings → Secrets-এ আসল Merchant ID যুক্ত করা হয়। পরে যেকোনো সময় SSLCOMMERZ বা bKash-এ পরিবর্তন করতে পারবেন।'
                : 'Google Merchant is selected as your active slot for now. No live charges occur until real credentials are added in Settings → Secrets. You can switch to SSLCOMMERZ or bKash anytime.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tip Fee (%)</label>
              <input
                type="number"
                min={0}
                max={35}
                value={currentSettings.tipPlatformFeePct}
                onChange={(e) => setSettingsDraft({ ...currentSettings, tipPlatformFeePct: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Channel Pass Fee (%)</label>
              <input
                type="number"
                min={0}
                max={40}
                value={currentSettings.channelPassFeePct}
                onChange={(e) => setSettingsDraft({ ...currentSettings, channelPassFeePct: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Min Payout (BDT)</label>
              <input
                type="number"
                min={100}
                max={50000}
                value={currentSettings.minPayoutBdt}
                onChange={(e) => setSettingsDraft({ ...currentSettings, minPayoutBdt: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Upload (MB)</label>
              <input
                type="number"
                min={25}
                max={4096}
                value={currentSettings.maxUploadMb}
                onChange={(e) => setSettingsDraft({ ...currentSettings, maxUploadMb: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2 text-[11px] text-slate-600">
            <AlertTriangle className="w-4 h-4 text-[#9A7426] shrink-0 mt-0.5" />
            <span>
              Last updated by {currentSettings.updatedBy} on {new Date(currentSettings.updatedAt).toLocaleString()}.
            </span>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void onSaveSettings(currentSettings).then(() => setSettingsDraft(null));
            }}
            className="px-5 py-2.5 bg-[#0F1E36] text-white font-semibold rounded-lg hover:bg-[#19335A] disabled:opacity-50 cursor-pointer"
          >
            Save Platform Settings
          </button>
        </div>
      )}
      </section>

      <ProviderCredentialsPanel
        lang={lang}
        diagnostics={providerDiagnostics}
        checking={checkingProviders}
        onCheckReadiness={onCheckProviders}
      />
    </div>
  );
};
