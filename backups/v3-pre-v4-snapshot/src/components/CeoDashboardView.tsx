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
    <div className="space-y-8">
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">{t.ceoTitle}</h1>
          <p className="text-sm text-slate-600">{t.ceoSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onDownloadJsonBackup}
            className="px-4 py-2 text-xs font-semibold bg-white border border-slate-200 text-slate-900 rounded-lg hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportBackupBtn}
          </button>
          <a
            href="/api/platform/export-zip"
            download="nexora-platform-v3.zip"
            className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" />
            {t.exportZipBtn}
          </a>
        </div>
      </section>

      {/* Executive KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">Creator Gross Volume</span>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">
            BDT {metrics.grossCreatorFlow.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 font-mono-tabular">{videos.length} published releases</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">Platform Fee Share</span>
          <p className="text-2xl font-bold text-teal-700 font-mono-tabular">
            BDT {metrics.platformFees.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500">Double-entry ledger tracked</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">Domain Orders (Sandbox)</span>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">
            BDT {metrics.domainContractValue.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 font-mono-tabular">{domains.length} active zones</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">View Integrity Ratio</span>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">
            {metrics.viewQuality.revenueEligibleCount}/{metrics.viewQuality.totalViews}
          </p>
          <p className="text-xs text-slate-500 font-mono-tabular">
            {metrics.viewQuality.flaggedCount} flagged · {metrics.configuredProviders}/{providers.length} live keys
          </p>
        </div>
      </section>

      {/* Bangladesh Regulatory & Technical Architecture Readiness */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">Bangladesh Legal & Payment Compliance</h2>
          </div>
          <ul className="divide-y divide-slate-100 text-xs text-slate-700">
            <li className="py-3 first:pt-0">
              <strong className="text-slate-900 block mb-0.5">Bangladesh Bank e-KYC Circular</strong>
              Raw NID numbers, NID images, and biometrics are intentionally excluded until licensed e-KYC API onboarding and privacy retention sign-off.
            </li>
            <li className="py-3">
              <strong className="text-slate-900 block mb-0.5">NBR Income Tax Act & VAT Rules</strong>
              Creator payout tax withholding and invoice VAT rates require Bangladesh tax counsel approval prior to automated deduction.
            </li>
            <li className="py-3">
              <strong className="text-slate-900 block mb-0.5">SSLCOMMERZ & bKash Merchant Flows</strong>
              Customer collections and creator payouts remain strictly separated; server-side IPN validation is required before marking funds available.
            </li>
            <li className="py-3 last:pb-0">
              <strong className="text-slate-900 block mb-0.5">BTCL (.bd / .com.bd) Domain Registry</strong>
              Enforces 2-year minimum registration quotes and registrant Trade License / NID / TIN readiness flags.
            </li>
          </ul>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">Database, PostgreSQL Blueprint & Audit Logs</h2>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2.5">
            <FileCode2 className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">nexora-v3/database/001-production-schema.sql</p>
              <p className="mt-0.5">
                Full PostgreSQL 15+ relational schema (users, videos, view_events, ledger_entries, kyc_profiles, payout_requests, domains, dns_records, audit_logs) included alongside Windows 10 setup scripts in the downloadable project ZIP.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2 px-3 font-medium">Action</th>
                  <th className="py-2 px-3 font-medium">Actor</th>
                  <th className="py-2 px-3 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 8).map((log) => (
                  <tr key={log.id} className="border-b border-slate-100 last:border-b-0">
                    <td className="py-2 px-3 font-mono-tabular font-medium text-slate-900">{log.action}</td>
                    <td className="py-2 px-3 text-slate-600">{log.actorRole}</td>
                    <td className="py-2 px-3 text-slate-700">{log.summary}</td>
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
