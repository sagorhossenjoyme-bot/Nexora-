import React, { useMemo, useState } from 'react';
import { Disc3, Music2, ShieldCheck, UserCheck } from 'lucide-react';
import { getCopy } from '../core/i18n';
import { validateMusicReleaseInput } from '../core/rights';
import type { Lang, MusicRelease } from '../core/types';

interface MusicServicesViewProps {
  lang: Lang;
  currentName: string;
  musicReleases: MusicRelease[];
  onCreateMusicRelease: (payload: {
    artistName: string;
    title: string;
    titleBn: string;
    genre: string;
    rightsConfirmed: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export const MusicServicesView: React.FC<MusicServicesViewProps> = ({
  lang,
  currentName,
  musicReleases,
  onCreateMusicRelease,
}) => {
  const t = getCopy(lang);
  const [musicArtist, setMusicArtist] = useState(currentName);
  const [musicTitle, setMusicTitle] = useState('');
  const [musicTitleBn, setMusicTitleBn] = useState('');
  const [musicGenre, setMusicGenre] = useState('Bengali Acoustic');
  const [musicRightsConfirmed, setMusicRightsConfirmed] = useState(false);
  const [musicNotice, setMusicNotice] = useState<string | null>(null);

  const artistProfiles = useMemo(() => {
    const map = new Map<string, { artistName: string; genres: Set<string>; releaseCount: number }>();
    for (const rel of musicReleases) {
      const existing = map.get(rel.artistName);
      if (existing) {
        existing.genres.add(rel.genre);
        existing.releaseCount += 1;
      } else {
        map.set(rel.artistName, {
          artistName: rel.artistName,
          genres: new Set([rel.genre]),
          releaseCount: 1,
        });
      }
    }
    return Array.from(map.values()).map((item) => ({
      artistName: item.artistName,
      genres: Array.from(item.genres).join(' · '),
      releaseCount: item.releaseCount,
    }));
  }, [musicReleases]);

  async function handleMusicSubmit(e: React.FormEvent) {
    e.preventDefault();
    const check = validateMusicReleaseInput({
      artistName: musicArtist,
      title: musicTitle,
      genre: musicGenre,
      rightsConfirmed: musicRightsConfirmed,
    });
    if (!check.ok) {
      setMusicNotice(check.error || 'Invalid music release input.');
      return;
    }
    const res = await onCreateMusicRelease({
      artistName: musicArtist.trim(),
      title: musicTitle.trim(),
      titleBn: musicTitleBn.trim() || musicTitle.trim(),
      genre: musicGenre.trim(),
      rightsConfirmed: musicRightsConfirmed,
    });
    if (res.ok) {
      setMusicTitle('');
      setMusicTitleBn('');
      setMusicRightsConfirmed(false);
      setMusicNotice(
        lang === 'bn'
          ? 'মিউজিক ড্রাফট সংরক্ষিত হয়েছে (draft_local)। বাহ্যিক DSP এখনো যুক্ত নয়।'
          : 'Saved as draft_local. External DSPs (Spotify, Apple Music, Content ID) are not connected.',
      );
    } else {
      setMusicNotice(res.error || 'Failed to save music release draft.');
    }
  }

  return (
    <div className="space-y-8">
      <section className="bg-gradient-to-br from-[#0B1E3B] to-[#112A52] rounded-2xl p-7 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#D9B45A]">
            NEXORA MUSIC · BANGLADESH & GLOBAL
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.musicPageTitle}</h1>
          <p className="text-sm text-slate-300">{t.musicPageSubtitle}</p>
        </div>
        <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-xs text-slate-200 max-w-xs">
          <p className="font-semibold text-[#D9B45A] mb-1">Distribution Readiness</p>
          <p>Catalog metadata and mandatory rights ownership confirmation active. Live DSP feeds require aggregator credentials.</p>
        </div>
      </section>

      {/* Artist Profiles */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#9A7426]" />
          <h2 className="text-base font-bold text-[#0B1E3B]">
            {lang === 'bn' ? 'শিল্পী প্রোফাইল ও ক্যাটালগ' : 'Registered Artist Profiles'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {artistProfiles.map((artist) => (
            <div key={artist.artistName} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-lg bg-[#FAF6EC] border border-[#E9DFC4] flex items-center justify-center text-[#9A7426]">
                  <Disc3 className="w-4 h-4" />
                </div>
                <span className="text-xs font-mono-tabular text-slate-500">
                  {artist.releaseCount} release{artist.releaseCount > 1 ? 's' : ''}
                </span>
              </div>
              <h3 className="text-base font-bold text-[#0B1E3B]">{artist.artistName}</h3>
              <p className="text-xs text-slate-600">{artist.genres}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Submission Form + Catalog Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Music2 className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-bold text-[#0B1E3B]">{t.musicTitle}</h2>
          </div>
          <p className="text-xs text-slate-600">{t.musicSubtitle}</p>

          <form onSubmit={handleMusicSubmit} className="space-y-3">
            <div>
              <label htmlFor="mus-artist" className="block text-xs font-medium text-slate-700 mb-1">
                Artist / Label Name
              </label>
              <input
                id="mus-artist"
                type="text"
                required
                value={musicArtist}
                onChange={(e) => setMusicArtist(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
              />
            </div>

            <div>
              <label htmlFor="mus-genre" className="block text-xs font-medium text-slate-700 mb-1">
                Genre
              </label>
              <input
                id="mus-genre"
                type="text"
                required
                value={musicGenre}
                onChange={(e) => setMusicGenre(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
              />
            </div>

            <div>
              <label htmlFor="mus-title" className="block text-xs font-medium text-slate-700 mb-1">
                Track / Album Title (English)
              </label>
              <input
                id="mus-title"
                type="text"
                required
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
              />
            </div>

            <div>
              <label htmlFor="mus-title-bn" className="block text-xs font-medium text-slate-700 mb-1">
                গানের শিরোনাম (বাংলা)
              </label>
              <input
                id="mus-title-bn"
                type="text"
                value={musicTitleBn}
                onChange={(e) => setMusicTitleBn(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1E3B]"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={musicRightsConfirmed}
                onChange={(e) => setMusicRightsConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span>{t.musicRightsLabel}</span>
            </label>

            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold bg-[#0B1E3B] text-white rounded-lg hover:bg-[#15315C] cursor-pointer"
            >
              {t.musicSubmit}
            </button>
            {musicNotice && (
              <p className="text-xs text-[#0B1E3B] bg-[#FAF6EC] border border-[#E9DFC4] rounded-lg p-2.5">
                {musicNotice}
              </p>
            )}
          </form>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#9A7426]" />
              <h2 className="text-base font-bold text-[#0B1E3B]">Music Release Distribution Queue</h2>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500">{musicReleases.length} releases</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-medium">Title</th>
                  <th className="py-2.5 pr-3 font-medium">Artist</th>
                  <th className="py-2.5 pr-3 font-medium">Genre</th>
                  <th className="py-2.5 pr-3 font-medium">Rights</th>
                  <th className="py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {musicReleases.map((rel) => (
                  <tr key={rel.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-semibold text-[#0B1E3B]">
                      {lang === 'bn' ? rel.titleBn : rel.title}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{rel.artistName}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{rel.genre}</td>
                    <td className="py-2.5 pr-3 text-emerald-700 font-medium">
                      {rel.rightsConfirmed ? 'confirmed' : 'missing'}
                    </td>
                    <td className="py-2.5 font-mono-tabular text-slate-700">{rel.distributionStatus}</td>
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
