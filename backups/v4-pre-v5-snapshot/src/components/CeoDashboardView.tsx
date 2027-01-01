import React, { useMemo } from 'react';
import { Archive, Database, Download, FileCode2, Landmark } from 'lucide-react';
import { summarizeViewQuality } from '../core/fraud';
import { getCopy } from '../core/i18n';
import type {
  AuditLog,
  DomainRegistration,
  Lang,
  LedgerEntry,
  ProviderReadiness,
  VideoAsset,
  ViewEvent,
} from '../core/types';

interface CeoDashboardViewProps {
  lang: Lang;
  videos: VideoAsset[];
  viewEvents: ViewEvent[];
  ledgerEntries: LedgerEntry[];
  domains: DomainRegistration[];
  auditLogs: AuditLog[];
  providers: ProviderReadiness[];
  onDownloadJsonBackup: () => void;
}

export const CeoDashboardView: React.FC<CeoDashboardViewProps> = ({
  lang,
  videos,
  viewEvents,
  ledgerEntries,
  domains,
  auditLogs,
  providers,
  onDownloadJsonBackup,
}) => {
  const t = getCopy(lang);

  const metrics = useMemo(() => {
    let grossCreatorFlow = 0;
    let platformFees = 0;
    for (const entry of ledgerEntries) {
      if (entry.entryType !== 'payout_debit' && entry.entryType !== 'tax_advisory') {
        grossCreatorFlow += entry.grossBdt;
        platformFees += entry.platformFeeBdt;
      }
    }
    const domainContractValue = domains.reduce((acc, d) => acc + d.annualPriceBdt * d.years, 0);
    const viewQuality = summarizeViewQuality(viewEvents);
    const configuredProviders = providers.filter((p) => p.configured).length;
    return {
      grossCreatorFlow,
      platformFees,
      domainContractValue,
      viewQuality,
      configuredProviders,
    };
  }, [ledgerEntries, domains, viewEvents, providers]);

  return (
    <div className="space-y-8 bg-[#090D16] min-h-[85vh] -mx-4 sm:-mx-6 -my-8 p-4 sm:p-8 text-slate-100 rounded-3xl">
      <section className="bg-gradient-to-r from-[#111928] via-[#162238] to-[#0D1422] border border-slate-800 rounded-2xl p-7 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#D4AF37]">
              EXECUTIVE DASHBOARD · PRIVATE CONTROL PANEL (CEO SAGOR)
            </p>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">{t.ceoTitle}</h1>
          <p className="text-sm text-slate-400 max-w-2xl">{t.ceoSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onDownloadJsonBackup}
            className="px-4 py-2 text-xs font-semibold bg-slate-800 border border-slate-700 text-white rounded-xl hover:bg-slate-700 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportBackupBtn}
          </button>
          <a
            href="/api/platform/export-zip"
            download="nexora-platform-v4.zip"
            className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#0A0E17] rounded-xl hover:bg-[#C29D2C] flex items-center gap-2 whitespace-nowrap transition-colors shadow-md"
          >
            <Archive className="w-3.5 h-3.5" />
            {t.exportZipBtn}
          </a>
        </div>
      </section>

      {/* Executive KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-1 shadow-sm">
          <span className="text-xs text-slate-400 font-medium">Creator Gross Volume</span>
          <p className="text-2xl font-bold text-white font-mono-tabular">
            BDT {metrics.grossCreatorFlow.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 font-mono-tabular">{videos.length} published releases</p>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-1 shadow-sm">
          <span className="text-xs text-slate-400 font-medium">Platform Fee Share</span>
          <p className="text-2xl font-bold text-[#D4AF37] font-mono-tabular">
            BDT {metrics.platformFees.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400">Double-entry ledger tracked</p>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-1 shadow-sm">
          <span className="text-xs text-slate-400 font-medium">Domain Orders (Sandbox)</span>
          <p className="text-2xl font-bold text-white font-mono-tabular">
            BDT {metrics.domainContractValue.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 font-mono-tabular">{domains.length} active zones</p>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-1 shadow-sm">
          <span className="text-xs text-slate-400 font-medium">View Integrity Ratio</span>
          <p className="text-2xl font-bold text-white font-mono-tabular">
            {metrics.viewQuality.revenueEligibleCount}/{metrics.viewQuality.totalViews}
          </p>
          <p className="text-xs text-slate-400 font-mono-tabular">
            {metrics.viewQuality.flaggedCount} flagged · {metrics.configuredProviders}/{providers.length} live keys
          </p>
        </div>
      </section>

      {/* Bangladesh Regulatory & Technical Architecture Readiness */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-[#D4AF37]" />
            <h2 className="text-base font-semibold text-white">Bangladesh Legal & Payment Compliance</h2>
          </div>
          <ul className="divide-y divide-slate-800 text-xs text-slate-300">
            <li className="py-3 first:pt-0">
              <strong className="text-white block mb-0.5">Bangladesh Bank e-KYC Circular</strong>
              Raw NID numbers, NID images, and biometrics are intentionally excluded until licensed e-KYC API onboarding and privacy retention sign-off.
            </li>
            <li className="py-3">
              <strong className="text-white block mb-0.5">NBR Income Tax Act & VAT Rules</strong>
              Creator payout tax withholding and invoice VAT rates require Bangladesh tax counsel approval prior to automated deduction.
            </li>
            <li className="py-3">
              <strong className="text-white block mb-0.5">SSLCOMMERZ & bKash Merchant Flows</strong>
              Customer collections and creator payouts remain strictly separated; server-side IPN validation is required before marking funds available.
            </li>
            <li className="py-3 last:pb-0">
              <strong className="text-white block mb-0.5">BTCL (.bd / .com.bd) Domain Registry</strong>
              Enforces 2-year minimum registration quotes and registrant Trade License / NID / TIN readiness flags.
            </li>
          </ul>
        </div>

        <div className="lg:col-span-6 bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#D4AF37]" />
            <h2 className="text-base font-semibold text-white">Database, PostgreSQL Blueprint & Audit Logs</h2>
          </div>

          <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-300 flex items-start gap-2.5">
            <FileCode2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-white">nexora-v4/database/001-production-schema.sql</p>
              <p className="mt-0.5 text-slate-400">
                Full PostgreSQL 15+ relational schema (users, videos, view_events, ledger_entries, kyc_profiles, payout_requests, domains, dns_records, music_releases, rights_references, ad_placements, audit_logs) included alongside Windows 10 setup scripts in the downloadable project ZIP.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-3 font-medium">Action</th>
                  <th className="py-2.5 px-3 font-medium">Actor</th>
                  <th className="py-2.5 px-3 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 8).map((log) => (
                  <tr key={log.id} className="border-b border-slate-800/60 last:border-b-0 hover:bg-slate-900/40">
                    <td className="py-2.5 px-3 font-mono-tabular font-medium text-white">{log.action}</td>
                    <td className="py-2.5 px-3 text-slate-400">{log.actorRole}</td>
                    <td className="py-2.5 px-3 text-slate-300">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
