import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { Lang, ProviderDiagnosticItem, ProviderDiagnosticReport } from '../../core/types';

interface ProviderCredentialsPanelProps {
  lang: Lang;
  diagnostics: ProviderDiagnosticReport | null;
  checking: boolean;
  onCheckReadiness: () => Promise<void>;
}

const STATUS_STYLES: Record<ProviderDiagnosticItem['statusCode'], { badge: string; labelEn: string; labelBn: string }> = {
  configured: {
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    labelEn: 'Configured',
    labelBn: 'যুক্ত আছে',
  },
  partial: {
    badge: 'bg-amber-50 text-amber-900 border-amber-300',
    labelEn: 'Partial / Fix Needed',
    labelBn: 'আংশিক / সংশোধন প্রয়োজন',
  },
  missing: {
    badge: 'bg-[#FDF9EE] text-[#7A5B18] border-[#E5D3A3]',
    labelEn: 'Missing Keys',
    labelBn: 'কী যুক্ত নেই',
  },
  manual: {
    badge: 'bg-slate-100 text-slate-700 border-slate-300',
    labelEn: 'Manual Workflow',
    labelBn: 'ম্যানুয়াল রিভিউ',
  },
};

export const ProviderCredentialsPanel: React.FC<ProviderCredentialsPanelProps> = ({
  lang,
  diagnostics,
  checking,
  onCheckReadiness,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(id);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === id ? null : curr));
      }, 1600);
    } catch {
      // Clipboard may be restricted in sandboxed browsers; fail silently without alert
    }
  }

  const summary = diagnostics?.summary ?? {
    total: 0,
    configured: 0,
    partial: 0,
    missing: 0,
    manual: 0,
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#9A7426]" />
            <h3 className="text-base font-bold text-[#0F1E36]">
              {lang === 'bn'
                ? 'মার্চেন্ট ও পার্টনার ক্রেডেনশিয়াল প্রস্তুতি'
                : 'Merchant & Partner Credentials Readiness'}
            </h3>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl">
            {lang === 'bn'
              ? 'নিরাপত্তার স্বার্থে কোনো গোপন API কী বা পাসওয়ার্ড ব্রাউজারে গ্রহণ বা সংরক্ষণ করা হয় না। সব মার্চেন্ট কী শুধু সার্ভারের এনভায়রনমেন্ট ভ্যারিয়েবলে (Settings → Secrets অথবা .env) যুক্ত করুন।'
              : 'For security, private merchant keys and passwords are never entered or stored in the browser. Add all credentials exclusively in server environment variables (Settings → Secrets or .env).'}
          </p>
        </div>

        <button
          type="button"
          disabled={checking}
          onClick={() => void onCheckReadiness()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0F1E36] text-white text-xs font-semibold hover:bg-[#19335A] disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          {lang === 'bn' ? 'রেডিনেস যাচাই করুন' : 'Check Readiness'}
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70">
          <p className="text-[11px] font-semibold text-emerald-800">
            {lang === 'bn' ? 'কনফিগার করা' : 'Configured'}
          </p>
          <p className="text-xl font-extrabold text-emerald-900 tabular-nums mt-0.5">{summary.configured}</p>
        </div>
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70">
          <p className="text-[11px] font-semibold text-amber-900">
            {lang === 'bn' ? 'আংশিক' : 'Partial'}
          </p>
          <p className="text-xl font-extrabold text-amber-950 tabular-nums mt-0.5">{summary.partial}</p>
        </div>
        <div className="p-3.5 rounded-xl border border-[#E5D3A3] bg-[#FDF9EE]">
          <p className="text-[11px] font-semibold text-[#7A5B18]">
            {lang === 'bn' ? 'কী বাকি' : 'Missing Keys'}
          </p>
          <p className="text-xl font-extrabold text-[#0F1E36] tabular-nums mt-0.5">{summary.missing}</p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
          <p className="text-[11px] font-semibold text-slate-600">
            {lang === 'bn' ? 'ম্যানুয়াল' : 'Manual'}
          </p>
          <p className="text-xl font-extrabold text-[#0F1E36] tabular-nums mt-0.5">{summary.manual}</p>
        </div>
      </div>

      {/* Server-side Only Security Banner + Setup Steps */}
      <div className="p-4 rounded-xl bg-[#0F1E36] text-slate-100 text-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-[#DFB967] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-white">
              {lang === 'bn' ? 'কীভাবে নিরাপদে যুক্ত করবেন (৩টি ধাপ)' : 'How to configure safely (3 steps)'}
            </p>
            <p className="text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? '১) নিচে থেকে ভ্যারিয়েবল নাম কপি করুন → ২) Settings → Secrets (বা হোস্টিং .env)-এ আপনার মার্চেন্ট কী বসান → ৩) সার্ভার রিস্টার্ট করে “রেডিনেস যাচাই করুন” ক্লিক করুন।'
                : '1) Copy a variable name below → 2) Add the real credential under Settings → Secrets (or server .env) → 3) Restart the server and click Check Readiness.'}
            </p>
          </div>
        </div>
        {diagnostics?.checkedAt && (
          <div className="text-[11px] text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#DFB967]" />
            <span>
              {lang === 'bn' ? 'শেষ যাচাই: ' : 'Checked: '}
              {new Date(diagnostics.checkedAt).toLocaleTimeString()}
            </span>
          </div>
        )}
      </div>

      {/* Partner Diagnostic Cards */}
      {!diagnostics ? (
        <p className="text-xs text-slate-500 py-6 text-center">
          {lang === 'bn'
            ? 'সার্ভার-সাইড ক্রেডেনশিয়াল স্ট্যাটাস লোড হচ্ছে...'
            : 'Loading server-side credential diagnostics...'}
        </p>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {diagnostics.providers.map((item) => {
            const style = STATUS_STYLES[item.statusCode];
            const missingNames = item.vars.filter((v) => !v.present).map((v) => `${v.name}=`);
            return (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3 text-xs flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#0F1E36]">{item.provider}</p>
                      <p className="text-[11px] text-slate-500">{item.area}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold uppercase text-slate-600">
                        {item.environment}
                      </span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${style.badge}`}>
                        {lang === 'bn' ? style.labelBn : style.labelEn}
                      </span>
                    </div>
                  </div>

                  <p className="text-slate-600 leading-relaxed">{item.honestStatus}</p>

                  {item.formatIssues.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 space-y-1">
                      {item.formatIssues.map((issue) => (
                        <p key={issue} className="flex items-start gap-1.5 text-[11px] font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{issue}</span>
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Env Var Checklist */}
                  <div className="divide-y divide-slate-200/80 border border-slate-200 rounded-lg bg-white overflow-hidden">
                    {item.vars.map((envVar) => {
                      const isCopied = copiedKey === `${item.id}:${envVar.name}`;
                      return (
                        <div
                          key={envVar.name}
                          className="px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <code className="font-mono text-[11px] font-semibold text-[#0F1E36] break-all">
                                {envVar.name}
                              </code>
                              {envVar.required && (
                                <span className="text-[10px] font-semibold text-[#9A7426]">
                                  {lang === 'bn' ? 'আবশ্যিক' : 'Required'}
                                </span>
                              )}
                            </div>
                            {envVar.hint && (
                              <p className="text-[10px] text-slate-500">{envVar.hint}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                                envVar.present ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {envVar.present ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  {lang === 'bn' ? 'সেট আছে' : 'Set'}
                                </>
                              ) : (
                                lang === 'bn' ? 'বাকি' : 'Missing'
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => void copyText(`${item.id}:${envVar.name}`, envVar.name)}
                              className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                              aria-label={`Copy ${envVar.name}`}
                              title={lang === 'bn' ? 'ভ্যারিয়েবল নাম কপি করুন' : 'Copy variable name'}
                            >
                              {isCopied ? (
                                <Check className="w-3 h-3 text-emerald-700" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                  <p className="text-[11px] text-slate-500">
                    {lang === 'bn' ? item.docsHintBn : item.docsHintEn}
                  </p>
                  {missingNames.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void copyText(`${item.id}:all`, missingNames.join('\n'))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#C89F45] bg-[#FDF9EE] text-[#7A5B18] text-[11px] font-semibold hover:bg-[#F7EDD0] cursor-pointer shrink-0"
                    >
                      {copiedKey === `${item.id}:all` ? (
                        <>
                          <Check className="w-3 h-3" />
                          {lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          {lang === 'bn' ? 'বাকি নামগুলো কপি' : 'Copy missing template'}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
