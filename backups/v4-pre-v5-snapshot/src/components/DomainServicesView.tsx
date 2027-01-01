import React, { useMemo, useState } from 'react';
import { Globe, Lock, RefreshCw, Server, ShieldCheck, Trash2 } from 'lucide-react';
import { TLD_CATALOG } from '../core/domains';
import { getCopy } from '../core/i18n';
import type { BtclDocType, DnsRecord, DnsRecordType, DomainRegistration, Lang } from '../core/types';

interface DomainCheckResult {
  domain: string;
  tld: string;
  availability: 'available' | 'registered' | 'manual_btcl_check';
  lookupSource: string;
  quote: {
    years: number;
    annualPriceBdt: number;
    totalBdt: number;
    btclRequired: boolean;
    adapter: 'resellerclub_adapter' | 'namecheap_adapter' | 'btcl_bd_manual';
  };
  honestNote: string;
}

interface DomainServicesViewProps {
  lang: Lang;
  domains: DomainRegistration[];
  dnsRecords: DnsRecord[];
  onRegisterSandboxDomain: (payload: {
    domainName: string;
    tld: string;
    years: number;
    annualPriceBdt: number;
    adapter: 'resellerclub_adapter' | 'namecheap_adapter' | 'btcl_bd_manual';
    btclDocType: BtclDocType;
  }) => Promise<void>;
  onUpdateDomain: (
    domainId: string,
    patch: Partial<Pick<DomainRegistration, 'autoRenew' | 'eppLocked' | 'sslStatus' | 'years' | 'expiresAt'>>,
  ) => Promise<void>;
  onAddDnsRecord: (payload: {
    domainId: string;
    recordType: DnsRecordType;
    host: string;
    value: string;
    ttl: number;
    priority: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteDnsRecord: (domainId: string, recordId: string) => Promise<void>;
}

export const DomainServicesView: React.FC<DomainServicesViewProps> = ({
  lang,
  domains,
  dnsRecords,
  onRegisterSandboxDomain,
  onUpdateDomain,
  onAddDnsRecord,
  onDeleteDnsRecord,
}) => {
  const t = getCopy(lang);
  const [searchInput, setSearchInput] = useState('nexoratech.com');
  const [requestedYears, setRequestedYears] = useState(1);
  const [btclDocType, setBtclDocType] = useState<BtclDocType>('trade_license_ready');
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<DomainCheckResult | null>(null);
  const [registerFeedback, setRegisterFeedback] = useState<string | null>(null);

  const [selectedDomainId, setSelectedDomainId] = useState<string>(domains[0]?.id ?? '');
  const activeDomain = useMemo(
    () => domains.find((d) => d.id === selectedDomainId) ?? domains[0] ?? null,
    [domains, selectedDomainId],
  );
  const activeRecords = useMemo(
    () => (activeDomain ? dnsRecords.filter((r) => r.domainId === activeDomain.id) : []),
    [activeDomain, dnsRecords],
  );

  const [dnsType, setDnsType] = useState<DnsRecordType>('A');
  const [dnsHost, setDnsHost] = useState('@');
  const [dnsValue, setDnsValue] = useState('');
  const [dnsTtl, setDnsTtl] = useState('3600');
  const [dnsPriority, setDnsPriority] = useState('0');
  const [dnsError, setDnsError] = useState<string | null>(null);

  async function handleCheckDomain(e: React.FormEvent) {
    e.preventDefault();
    setCheckError(null);
    setRegisterFeedback(null);
    setChecking(true);
    try {
      const res = await fetch('/api/domains/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: searchInput, years: requestedYears }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckError(data.error || 'Domain lookup failed.');
        setCheckResult(null);
      } else {
        setCheckResult(data);
      }
    } catch {
      setCheckError('Network error checking domain availability.');
    } finally {
      setChecking(false);
    }
  }

  async function handleRegisterClick() {
    if (!checkResult) return;
    await onRegisterSandboxDomain({
      domainName: checkResult.domain,
      tld: checkResult.tld,
      years: checkResult.quote.years,
      annualPriceBdt: checkResult.quote.annualPriceBdt,
      adapter: checkResult.quote.adapter,
      btclDocType: checkResult.quote.btclRequired ? btclDocType : 'not_required',
    });
    setRegisterFeedback(
      lang === 'bn'
        ? `${checkResult.domain} স্যান্ডবক্স অর্ডার হিসেবে সংরক্ষিত হয়েছে (লাইভ রেজিস্ট্রার ক্রেডেনশিয়াল প্রয়োজন)।`
        : `${checkResult.domain} saved as a sandbox registration order (requires live registrar API credentials for ICANN/BTCL provisioning).`,
    );
  }

  async function handleDnsSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDomain) return;
    setDnsError(null);
    const result = await onAddDnsRecord({
      domainId: activeDomain.id,
      recordType: dnsType,
      host: dnsHost,
      value: dnsValue,
      ttl: Number(dnsTtl),
      priority: Number(dnsPriority),
    });
    if (!result.ok) {
      setDnsError(result.error || 'Invalid DNS record.');
    } else {
      setDnsValue('');
    }
  }

  return (
    <div className="space-y-8">
      {/* Header & Search */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900">{t.domainsTitle}</h1>
          <p className="text-sm text-slate-600 max-w-3xl">{t.domainsSubtitle}</p>
        </div>

        <form onSubmit={handleCheckDomain} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7">
            <label htmlFor="domain-query" className="sr-only">
              Domain name
            </label>
            <input
              id="domain-query"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t.domainSearchPlaceholder}
              className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="domain-years" className="sr-only">
              Years
            </label>
            <select
              id="domain-years"
              value={requestedYears}
              onChange={(e) => setRequestedYears(Number(e.target.value))}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
            >
              <option value={1}>1 {lang === 'bn' ? 'বছর' : 'Year'}</option>
              <option value={2}>2 {lang === 'bn' ? 'বছর' : 'Years'}</option>
              <option value={3}>3 {lang === 'bn' ? 'বছর' : 'Years'}</option>
              <option value={5}>5 {lang === 'bn' ? 'বছর' : 'Years'}</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={checking}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {checking ? (lang === 'bn' ? 'যাচাই চলছে...' : 'Checking...') : t.domainSearchBtn}
            </button>
          </div>
        </form>

        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
          {t.btclNotice}
        </div>

        {checkError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{checkError}</p>
        )}

        {checkResult && (
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-lg font-bold text-slate-900 font-mono-tabular">{checkResult.domain}</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Status: <strong className="text-slate-900">{checkResult.availability}</strong> · Source:{' '}
                  {checkResult.lookupSource} · Adapter: {checkResult.quote.adapter}
                </p>
              </div>
              <div className="text-left md:text-right">
                <p className="text-base font-bold text-slate-900 font-mono-tabular">
                  BDT {checkResult.quote.totalBdt.toLocaleString()} ({checkResult.quote.years} yr)
                </p>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  BDT {checkResult.quote.annualPriceBdt.toLocaleString()} / yr
                </p>
              </div>
            </div>

            {checkResult.quote.btclRequired && (
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200">
                <label htmlFor="btcl-doc" className="text-xs font-medium text-slate-700">
                  BTCL Verification Readiness:
                </label>
                <select
                  id="btcl-doc"
                  value={btclDocType}
                  onChange={(e) => setBtclDocType(e.target.value as BtclDocType)}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                >
                  <option value="nid_ready">Bangladesh NID Ready</option>
                  <option value="trade_license_ready">Trade License Ready</option>
                  <option value="tin_ready">e-TIN Certificate Ready</option>
                </select>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <p className="text-xs text-slate-600">{checkResult.honestNote}</p>
              <button
                type="button"
                onClick={() => void handleRegisterClick()}
                className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.domainRegisterBtn}
              </button>
            </div>
            {registerFeedback && (
              <p className="text-xs text-[#0B1E3B] bg-[#FAF6EC] border border-[#E9DFC4] rounded-md p-2.5">
                {registerFeedback}
              </p>
            )}
          </div>
        )}
      </section>

      {/* TLD Pricing Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          {lang === 'bn' ? 'ডোমেইন মূল্য তালিকা ও রেজিস্ট্রি নীতিমালা' : 'TLD Pricing & Registry Adapter Catalog'}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">TLD</th>
                <th className="py-2.5 pr-4 font-medium text-right">Registration (BDT/yr)</th>
                <th className="py-2.5 pr-4 font-medium text-right">Renewal (BDT/yr)</th>
                <th className="py-2.5 pr-4 font-medium text-right">Min Term</th>
                <th className="py-2.5 font-medium">Registry Adapter & Compliance</th>
              </tr>
            </thead>
            <tbody>
              {TLD_CATALOG.map((item) => (
                <tr key={item.tld} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-mono-tabular font-semibold text-slate-900">{item.tld}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-800">
                    {item.annualPriceBdt.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-600">
                    {item.renewalPriceBdt.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono-tabular text-slate-600">{item.minYears} yr</td>
                  <td className="py-2.5 text-xs text-slate-600">
                    {lang === 'bn' ? item.notesBn : item.notesEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Customer Domain Dashboard + DNS + SSL */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">{t.myDomainsTitle}</h2>
            <Globe className="w-4 h-4 text-slate-500" />
          </div>

          {domains.length === 0 ? (
            <p className="text-sm text-slate-500">{t.emptyDomains}</p>
          ) : (
            <div className="space-y-3">
              {domains.map((dom) => {
                const isSelected = activeDomain?.id === dom.id;
                return (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => setSelectedDomainId(dom.id)}
                    className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      isSelected ? 'border-[#C89F45] bg-[#FAF6EC]/60' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold text-sm text-slate-900">
                        {dom.domainName}
                      </span>
                      <span className="text-xs text-slate-600 font-mono-tabular">
                        {dom.years} yr
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {dom.registrationMode} · SSL: {dom.sslStatus} · Expires:{' '}
                      {new Date(dom.expiresAt).toLocaleDateString()}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {!activeDomain ? (
            <p className="text-sm text-slate-500">{t.emptyDomains}</p>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 font-mono-tabular">
                    {activeDomain.domainName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Adapter: {activeDomain.registrarAdapter} · BTCL Doc: {activeDomain.btclDocType}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextExp = new Date(activeDomain.expiresAt);
                      nextExp.setFullYear(nextExp.getFullYear() + 1);
                      void onUpdateDomain(activeDomain.id, {
                        years: Math.min(10, activeDomain.years + 1),
                        expiresAt: nextExp.toISOString(),
                      });
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-md hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t.renewDomain}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdateDomain(activeDomain.id, {
                        sslStatus: activeDomain.sslStatus === 'issued_sandbox' ? 'active_acme' : 'issued_sandbox',
                      })
                    }
                    className="px-3 py-1.5 text-xs font-semibold bg-[#0B1E3B] text-white rounded-md hover:bg-[#15315C] flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {t.issueSsl}
                  </button>
                </div>
              </div>

              {/* SSL & Lock Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <span className="text-slate-500 block">SSL Status</span>
                  <span className="font-semibold text-slate-900">{activeDomain.sslStatus}</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 block">Auto-Renew</span>
                    <span className="font-semibold text-slate-900">
                      {activeDomain.autoRenew ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onUpdateDomain(activeDomain.id, { autoRenew: !activeDomain.autoRenew })}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Toggle
                  </button>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 block">EPP Transfer Lock</span>
                    <span className="font-semibold text-slate-900 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {activeDomain.eppLocked ? 'Locked' : 'Unlocked'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onUpdateDomain(activeDomain.id, { eppLocked: !activeDomain.eppLocked })}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Toggle
                  </button>
                </div>
              </div>

              {/* DNS Records Table */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-slate-500" />
                  <h3 className="text-sm font-semibold text-slate-900">{t.dnsEditorTitle}</h3>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-2 px-3 font-medium">Type</th>
                        <th className="py-2 px-3 font-medium">Host</th>
                        <th className="py-2 px-3 font-medium">Value</th>
                        <th className="py-2 px-3 font-medium text-right">TTL</th>
                        <th className="py-2 px-3 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeRecords.map((rec) => (
                        <tr key={rec.id} className="border-b border-slate-100 last:border-b-0">
                          <td className="py-2 px-3 font-mono-tabular font-semibold text-slate-900">
                            {rec.recordType}
                          </td>
                          <td className="py-2 px-3 font-mono-tabular text-slate-700">{rec.host}</td>
                          <td className="py-2 px-3 font-mono-tabular text-slate-700 break-all">{rec.value}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular text-slate-600">{rec.ttl}</td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              aria-label={`Delete ${rec.recordType} record ${rec.host}`}
                              onClick={() => void onDeleteDnsRecord(activeDomain.id, rec.id)}
                              className="p-1 text-slate-500 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Add DNS Record Form */}
                <form onSubmit={handleDnsSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="dns-type" className="sr-only">
                      Record type
                    </label>
                    <select
                      id="dns-type"
                      value={dnsType}
                      onChange={(e) => setDnsType(e.target.value as DnsRecordType)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-md bg-white"
                    >
                      <option value="A">A</option>
                      <option value="AAAA">AAAA</option>
                      <option value="CNAME">CNAME</option>
                      <option value="MX">MX</option>
                      <option value="TXT">TXT</option>
                      <option value="NS">NS</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="dns-host" className="sr-only">
                      Host
                    </label>
                    <input
                      id="dns-host"
                      type="text"
                      value={dnsHost}
                      onChange={(e) => setDnsHost(e.target.value)}
                      placeholder="@ or www"
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-md font-mono-tabular"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label htmlFor="dns-value" className="sr-only">
                      Value
                    </label>
                    <input
                      id="dns-value"
                      type="text"
                      value={dnsValue}
                      onChange={(e) => setDnsValue(e.target.value)}
                      placeholder="103.145.12.10 or target"
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-md font-mono-tabular"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="dns-ttl" className="sr-only">
                      TTL
                    </label>
                    <input
                      id="dns-ttl"
                      type="number"
                      min={60}
                      max={86400}
                      value={dnsTtl}
                      onChange={(e) => setDnsTtl(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-md font-mono-tabular"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-2 px-3 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
                    >
                      {t.addDnsRecord}
                    </button>
                  </div>
                  {dnsType === 'MX' && (
                    <div className="sm:col-span-4">
                      <label htmlFor="dns-priority" className="block text-[11px] text-slate-500 mb-1">
                        MX Priority
                      </label>
                      <input
                        id="dns-priority"
                        type="number"
                        min={0}
                        max={65535}
                        value={dnsPriority}
                        onChange={(e) => setDnsPriority(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md font-mono-tabular"
                      />
                    </div>
                  )}
                </form>
                {dnsError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">{dnsError}</p>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
