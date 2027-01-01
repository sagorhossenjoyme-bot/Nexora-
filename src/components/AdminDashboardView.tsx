import React from 'react';
import { AlertTriangle, CheckCircle2, Music2, ShieldAlert, UserCheck, XCircle } from 'lucide-react';
import { getCopy } from '../core/i18n';
import type {
  AccountStatus,
  KycProfile,
  Lang,
  MusicRelease,
  PayoutRequest,
  ProviderReadiness,
  RightsReference,
  UserAccount,
  ViewEvent,
} from '../core/types';

interface AdminDashboardViewProps {
  lang: Lang;
  viewEvents: ViewEvent[];
  kycProfiles: KycProfile[];
  payoutRequests: PayoutRequest[];
  providers: ProviderReadiness[];
  managedUsers: UserAccount[];
  musicReleases: MusicRelease[];
  rightsReferences: RightsReference[];
  onReviewFraud: (eventId: string, decision: 'cleared' | 'confirmed_fraud') => Promise<void>;
  onReviewKyc: (kycId: string, decision: 'approved' | 'rejected') => Promise<void>;
  onReviewPayout: (
    payoutId: string,
    decision: 'approved_manual_batch' | 'settled' | 'rejected',
  ) => Promise<void>;
  onUpdateUserStatus: (uid: string, status: AccountStatus) => Promise<void>;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  lang,
  viewEvents,
  kycProfiles,
  payoutRequests,
  providers,
  managedUsers,
  musicReleases,
  rightsReferences,
  onReviewFraud,
  onReviewKyc,
  onReviewPayout,
  onUpdateUserStatus,
}) => {
  const t = getCopy(lang);

  return (
    <div className="space-y-8">
      <section className="bg-gradient-to-br from-[#0B1E3B] to-[#112A52] rounded-2xl p-7 text-white space-y-1.5">
        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#D9B45A]">
          NEXORA OPERATIONS · ADMIN &amp; MODERATION
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.adminTitle}</h1>
        <p className="text-sm text-slate-300">{t.adminSubtitle}</p>
      </section>

      {/* Fraud Signal Human-Review Queue */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700" />
            <h2 className="text-base font-semibold text-slate-900">View Fraud-Risk Human Review Queue</h2>
          </div>
          <span className="text-xs text-slate-500 font-mono-tabular">{viewEvents.length} recorded events</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Event ID</th>
                <th className="py-2 pr-3 font-medium">Video</th>
                <th className="py-2 pr-3 font-medium text-right">Watch (s)</th>
                <th className="py-2 pr-3 font-medium text-right">Risk Score</th>
                <th className="py-2 pr-3 font-medium">Signal Reasons</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium text-right">Review Action</th>
              </tr>
            </thead>
            <tbody>
              {viewEvents.map((evt) => (
                <tr key={evt.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-mono-tabular text-slate-800">{evt.id}</td>
                  <td className="py-2.5 pr-3 font-mono-tabular text-slate-700">{evt.videoId}</td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular">{evt.watchSeconds}s</td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular font-semibold">{evt.riskScore}/100</td>
                  <td className="py-2.5 pr-3 text-slate-600">{evt.riskReason || 'none'}</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">{evt.fraudStatus}</td>
                  <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                    {evt.fraudStatus === 'flagged_review' || evt.fraudStatus === 'clean' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void onReviewFraud(evt.id, 'cleared')}
                          className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded hover:bg-emerald-100 cursor-pointer"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => void onReviewFraud(evt.id, 'confirmed_fraud')}
                          className="px-2.5 py-1 bg-red-50 text-red-800 border border-red-200 rounded hover:bg-red-100 cursor-pointer"
                        >
                          Confirm Fraud
                        </button>
                      </>
                    ) : (
                      <span className="text-slate-500">Reviewed ({evt.reviewedBy || 'admin'})</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* KYC & Manual Payout Queues */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">KYC Metadata Review Queue</h2>
          <div className="space-y-3">
            {kycProfiles.map((kyc) => (
              <div key={kyc.id} className="p-4 border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{kyc.businessName}</p>
                    <p className="text-xs text-slate-500">
                      {kyc.legalEntityType} · {kyc.payoutChannel} · Ref: {kyc.maskedReference}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-800">{kyc.status}</span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void onReviewKyc(kyc.id, 'approved')}
                    className="px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-md hover:bg-emerald-800 flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Metadata
                  </button>
                  <button
                    type="button"
                    onClick={() => void onReviewKyc(kyc.id, 'rejected')}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-md hover:bg-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Manual Payout Settlement Queue</h2>
          <div className="space-y-3">
            {payoutRequests.map((pay) => (
              <div key={pay.id} className="p-4 border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900 font-mono-tabular">
                      BDT {pay.amountBdt.toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-500">
                      {pay.channel} · {pay.maskedAccountRef} · Creator: {pay.creatorUid}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-800">{pay.status}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void onReviewPayout(pay.id, 'approved_manual_batch')}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
                  >
                    Approve Batch
                  </button>
                  <button
                    type="button"
                    onClick={() => void onReviewPayout(pay.id, 'settled')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#0B1E3B] text-white rounded-md hover:bg-[#15315C] cursor-pointer"
                  >
                    Mark Settled
                  </button>
                  <button
                    type="button"
                    onClick={() => void onReviewPayout(pay.id, 'rejected')}
                    className="px-3 py-1.5 text-xs font-medium bg-red-50 text-red-800 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Honest Provider Readiness Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-700" />
          <h2 className="text-base font-semibold text-slate-900">Provider & Gateway Integration Readiness</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Area</th>
                <th className="py-2 pr-4 font-medium">Provider</th>
                <th className="py-2 pr-4 font-medium">Mode</th>
                <th className="py-2 pr-4 font-medium">Honest Current Status</th>
                <th className="py-2 font-medium">Required Before Live Launch</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((prov) => (
                <tr key={prov.id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{prov.area}</td>
                  <td className="py-2.5 pr-4 text-slate-700">{prov.provider}</td>
                  <td className="py-2.5 pr-4 font-mono-tabular text-amber-800">{prov.mode}</td>
                  <td className="py-2.5 pr-4 text-slate-700">{prov.honestStatus}</td>
                  <td className="py-2.5 text-slate-600">{prov.missingRequirements.join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* User Moderation & Music/Rights Oversight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-semibold text-slate-900">{t.adminUsersTitle}</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Account</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody>
                {managedUsers.map((usr) => (
                  <tr key={usr.uid} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-900">{usr.displayName}</p>
                      <p className="font-mono-tabular text-slate-500">{usr.uid}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{usr.role}</td>
                    <td className="py-2.5 pr-3 font-mono-tabular font-semibold text-slate-900">{usr.accountStatus}</td>
                    <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void onUpdateUserStatus(usr.uid, 'active')}
                        className="px-2 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded hover:bg-emerald-100 cursor-pointer"
                      >
                        Activate
                      </button>
                      <button
                        type="button"
                        onClick={() => void onUpdateUserStatus(usr.uid, 'suspended')}
                        className="px-2 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded hover:bg-amber-100 cursor-pointer"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={() => void onUpdateUserStatus(usr.uid, 'banned')}
                        className="px-2 py-1 bg-red-50 text-red-800 border border-red-200 rounded hover:bg-red-100 cursor-pointer"
                      >
                        Ban
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Music2 className="w-4 h-4 text-[#9A7426]" />
            <h2 className="text-base font-semibold text-slate-900">{t.adminMusicTitle}</h2>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-medium text-slate-700">Music Release Drafts ({musicReleases.length})</p>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3 font-medium">Release</th>
                    <th className="py-2 px-3 font-medium">Rights</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {musicReleases.map((rel) => (
                    <tr key={rel.id} className="border-b border-slate-100 last:border-b-0">
                      <td className="py-2 px-3 font-medium text-slate-900">{rel.title} · {rel.artistName}</td>
                      <td className="py-2 px-3 text-emerald-700">{rel.rightsConfirmed ? 'confirmed' : 'missing'}</td>
                      <td className="py-2 px-3 font-mono-tabular text-slate-700">{rel.distributionStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="font-medium text-slate-700 pt-2">Registered SHA-256 Rights References ({rightsReferences.length})</p>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3 font-medium">Title</th>
                    <th className="py-2 px-3 font-medium">Type</th>
                    <th className="py-2 px-3 font-medium">SHA-256</th>
                  </tr>
                </thead>
                <tbody>
                  {rightsReferences.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100 last:border-b-0">
                      <td className="py-2 px-3 font-medium text-slate-900">{item.title}</td>
                      <td className="py-2 px-3 text-slate-600">{item.mediaType}</td>
                      <td className="py-2 px-3 font-mono-tabular text-slate-700">{item.sha256.slice(0, 16)}...</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
