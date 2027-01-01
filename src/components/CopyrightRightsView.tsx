import React, { useState } from 'react';
import { FileSearch, ShieldAlert, ShieldCheck } from 'lucide-react';
import { getCopy } from '../core/i18n';
import { isValidSha256, normalizeSha256 } from '../core/rights';
import type { Lang, RightsReference } from '../core/types';

interface CopyrightRightsViewProps {
  lang: Lang;
  rightsReferences: RightsReference[];
  onRegisterRightsReference: (payload: {
    title: string;
    sha256: string;
    mediaType: 'audio' | 'video';
    rightsConfirmed: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onCheckRightsHash: (sha256: string) => Promise<{
    ok: boolean;
    sha256?: string;
    matchCount?: number;
    matches?: RightsReference[];
    exactFileOnlyDisclaimer?: string;
    error?: string;
  }>;
}

export const CopyrightRightsView: React.FC<CopyrightRightsViewProps> = ({
  lang,
  rightsReferences,
  onRegisterRightsReference,
  onCheckRightsHash,
}) => {
  const t = getCopy(lang);
  const [rightsTitle, setRightsTitle] = useState('');
  const [rightsMediaType, setRightsMediaType] = useState<'audio' | 'video'>('audio');
  const [rightsSha256, setRightsSha256] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [rightsNotice, setRightsNotice] = useState<string | null>(null);
  const [rightsCheckResult, setRightsCheckResult] = useState<string | null>(null);

  async function handleFileHashSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const buf = await file.arrayBuffer();
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setRightsSha256(hex);
      if (!rightsTitle.trim()) {
        setRightsTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 120));
      }
      setRightsNotice(`Computed local SHA-256 in browser for ${file.name} (${file.size.toLocaleString()} bytes).`);
    }
  }

  async function handleRegisterRights(e: React.FormEvent) {
    e.preventDefault();
    if (!rightsConfirmed) {
      setRightsNotice('Confirm copyright ownership before registering a reference hash.');
      return;
    }
    if (rightsTitle.trim().length < 2) {
      setRightsNotice('Enter a reference title (at least 2 characters).');
      return;
    }
    const normalized = normalizeSha256(rightsSha256);
    if (!isValidSha256(normalized)) {
      setRightsNotice('Provide a valid 64-character SHA-256 hex digest or select a media file.');
      return;
    }
    const res = await onRegisterRightsReference({
      title: rightsTitle.trim(),
      sha256: normalized,
      mediaType: rightsMediaType,
      rightsConfirmed: true,
    });
    if (res.ok) {
      setRightsTitle('');
      setRightsConfirmed(false);
      setRightsNotice('SHA-256 reference saved to registry (exact-file matching only).');
    } else {
      setRightsNotice(res.error || 'Failed to register rights reference.');
    }
  }

  async function handleCheckRights() {
    const normalized = normalizeSha256(rightsSha256);
    if (!isValidSha256(normalized)) {
      setRightsCheckResult('Enter a valid 64-character SHA-256 hex digest or pick a media file first.');
      return;
    }
    const res = await onCheckRightsHash(normalized);
    if (!res.ok) {
      setRightsCheckResult(res.error || 'Hash verification request failed.');
      return;
    }
    if ((res.matchCount ?? 0) > 0 && res.matches) {
      const titles = res.matches.map((m) => `${m.title} (${m.id})`).join(', ');
      setRightsCheckResult(`Exact SHA-256 match found (${res.matchCount}): ${titles}. ${res.exactFileOnlyDisclaimer || ''}`);
    } else {
      setRightsCheckResult(`No exact SHA-256 match found in current registry. ${res.exactFileOnlyDisclaimer || ''}`);
    }
  }

  return (
    <div className="space-y-8">
      <section className="bg-gradient-to-br from-[#0B1E3B] to-[#112A52] rounded-2xl p-7 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#D9B45A]">
            NEXORA RIGHTS ENGINE · HUMAN-REVIEWED
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.copyrightPageTitle}</h1>
          <p className="text-sm text-slate-300">{t.copyrightPageSubtitle}</p>
        </div>
        <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-xs text-slate-200 max-w-xs">
          <p className="font-semibold text-[#D9B45A] mb-1">Exact-File Hash Governance</p>
          <p>Exact SHA-256 comparisons serve as review signals only. Automated copyright strikes or takedowns are strictly disabled.</p>
        </div>
      </section>

      <div className="p-4 bg-[#FAF6EC] border border-[#E9DFC4] rounded-xl text-xs text-[#705318] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#9A7426]" />
        <p>{t.rightsDisclaimer}</p>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileSearch className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0B1E3B]">{t.rightsTitle}</h2>
          </div>

          <form onSubmit={handleRegisterRights} className="space-y-3">
            <div>
              <label htmlFor="rights-file" className="block text-xs font-medium text-slate-700 mb-1">
                Compute Local SHA-256 from Media File (Browser WebCrypto)
              </label>
              <input
                id="rights-file"
                type="file"
                accept="audio/*,video/*"
                onChange={(e) => void handleFileHashSelect(e)}
                className="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-200 file:text-xs file:font-medium file:bg-slate-100 file:text-[#0B1E3B] hover:file:bg-slate-200"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="rights-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Asset Title
                </label>
                <input
                  id="rights-title"
                  type="text"
                  value={rightsTitle}
                  onChange={(e) => setRightsTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
                />
              </div>
              <div>
                <label htmlFor="rights-type" className="block text-xs font-medium text-slate-700 mb-1">
                  Media Type
                </label>
                <select
                  id="rights-type"
                  value={rightsMediaType}
                  onChange={(e) => setRightsMediaType(e.target.value as 'audio' | 'video')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="audio">Audio</option>
                  <option value="video">Video</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="rights-sha" className="block text-xs font-medium text-slate-700 mb-1">
                Exact SHA-256 Digest (64 hex characters)
              </label>
              <input
                id="rights-sha"
                type="text"
                placeholder="e.g., e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
                value={rightsSha256}
                onChange={(e) => setRightsSha256(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={rightsConfirmed}
                onChange={(e) => setRightsConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span>{t.musicRightsLabel}</span>
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] cursor-pointer"
              >
                {t.rightsRegisterBtn}
              </button>
              <button
                type="button"
                onClick={() => void handleCheckRights()}
                className="px-4 py-2 text-xs font-semibold bg-[#C89F45] text-[#0B1E3B] rounded-lg hover:bg-[#B78F38] cursor-pointer"
              >
                {t.rightsCheckBtn}
              </button>
            </div>

            {rightsNotice && (
              <p className="text-xs text-[#0B1E3B] bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                {rightsNotice}
              </p>
            )}
            {rightsCheckResult && (
              <p className="text-xs text-[#0B1E3B] bg-[#FAF6EC] border border-[#E9DFC4] rounded-lg p-3">
                {rightsCheckResult}
              </p>
            )}
          </form>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#9A7426]" />
              <h2 className="text-base font-bold text-[#0B1E3B]">Registered SHA-256 Reference Registry</h2>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500">{rightsReferences.length} records</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-medium">Reference Asset</th>
                  <th className="py-2.5 pr-3 font-medium">Type</th>
                  <th className="py-2.5 pr-3 font-medium">SHA-256 Prefix</th>
                  <th className="py-2.5 font-medium">Rights</th>
                </tr>
              </thead>
              <tbody>
                {rightsReferences.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-semibold text-[#0B1E3B]">{item.title}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{item.mediaType}</td>
                    <td className="py-2.5 pr-3 font-mono-tabular text-slate-700">{item.sha256.slice(0, 18)}...</td>
                    <td className="py-2.5 text-emerald-700 font-medium">
                      {item.rightsConfirmed ? 'attested' : 'pending'}
                    </td>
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
