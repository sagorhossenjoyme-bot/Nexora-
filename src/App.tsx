import { onAuthStateChanged, type User } from 'firebase/auth';
import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AboutPlatformView } from './components/AboutPlatformView';
import { AppShell, type SidebarSubscription } from './components/AppShell';
import { CeoPortalApp } from './components/CeoPortalApp';
import { ChannelPageView, type PublicChannelInfo } from './components/ChannelPageView';
import { CopyrightRightsView } from './components/CopyrightRightsView';
import { CreateChannelModal } from './components/CreateChannelModal';
import { DomainServicesView } from './components/DomainServicesView';
import { MusicServicesView } from './components/MusicServicesView';
import { LoginPageView } from './components/LoginPageView';
import { PublicAccountView } from './components/PublicAccountView';
import { ShortsFeedView } from './components/ShortsFeedView';
import { StudioApp } from './components/StudioApp';
import { VideoPlatformView } from './components/VideoPlatformView';
import { VideoWatchView } from './components/VideoWatchView';
import { getChannelHandleForCreator, type LocalChannelProfile } from './core/channel';
import { validateDnsRecordInput } from './core/domains';
import { getCopy } from './core/i18n';
import { calculateRevenueSplit } from './core/ledger';
import { getChannelPath, getPublicPath, getStudioPath, parseAppRoute, type PublicRouteKey } from './core/routing';
import {
  DEFAULT_PROVIDER_READINESS,
  SEED_AD_PLACEMENTS,
  SEED_AUDIT_LOGS,
  SEED_DNS_RECORDS,
  SEED_DOMAINS,
  SEED_KYC_PROFILES,
  SEED_LEDGER_ENTRIES,
  SEED_MANAGED_USERS,
  SEED_MUSIC_RELEASES,
  SEED_PAYOUT_REQUESTS,
  SEED_RIGHTS_REFERENCES,
  SEED_SHORTS,
  SEED_VIDEOS,
  SEED_VIEW_EVENTS,
} from './core/seedData';
import type {
  AccountStatus,
  AdFormat,
  AdPlacement,
  AuditLog,
  BtclDocType,
  DnsRecord,
  DnsRecordType,
  DomainRegistration,
  KycProfile,
  Lang,
  LedgerEntry,
  LegalEntityType,
  MusicRelease,
  PayoutChannel,
  PayoutRequest,
  ProviderReadiness,
  RightsReference,
  UserAccount,
  VideoAsset,
  VideoCategory,
  ViewEvent,
} from './core/types';
import { auth, formatAuthErrorMessage, logOut, signInWithGoogle } from './lib/firebase';
import {
  appendAuditLogInFirestore,
  createDnsRecordInFirestore,
  createDomainInFirestore,
  createKycProfileInFirestore,
  createLedgerEntryInFirestore,
  createMusicReleaseInFirestore,
  createPayoutRequestInFirestore,
  createRightsReferenceInFirestore,
  createVideoInFirestore,
  createViewEventInFirestore,
  deleteDnsRecordInFirestore,
  deleteVideoInFirestore,
  fetchCreatorVideos,
  fetchDomainDnsRecords,
  fetchPublishedVideos,
  fetchUserDomains,
  reviewKycProfileInFirestore,
  reviewPayoutRequestInFirestore,
  reviewViewEventInFirestore,
  syncSignedInUser,
  updateDomainInFirestore,
  updateUserStatusInFirestore,
  upsertAdPlacementInFirestore,
} from './lib/firestoreStore';
import { useViewerEngagement } from './lib/useViewerEngagement';

function makeSafeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('nexora_lang') : null;
    return saved === 'bn' ? 'bn' : 'en';
  });
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [globalSearch, setGlobalSearch] = useState('');
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [localSessionUser, setLocalSessionUser] = useState<{ uid: string; displayName: string; email: string } | null>(
    () => {
      if (typeof window === 'undefined') return null;
      try {
        const raw = window.localStorage.getItem('nexora_local_viewer_v1');
        return raw ? (JSON.parse(raw) as { uid: string; displayName: string; email: string }) : null;
      } catch {
        return null;
      }
    },
  );
  const [channelProfile, setChannelProfile] = useState<LocalChannelProfile | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem('nexora_channel_profile_v1');
      return raw ? (JSON.parse(raw) as LocalChannelProfile) : null;
    } catch {
      return null;
    }
  });

  const navigatePath = (nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const parsedRoute = parseAppRoute(pathname);
  const activePublicRoute: PublicRouteKey =
    parsedRoute.surface === 'public' ? parsedRoute.publicRoute : 'home';
  const activeMediaId = parsedRoute.surface === 'public' ? parsedRoute.mediaId : undefined;
  const activeChannelHandle = parsedRoute.surface === 'public' ? parsedRoute.channelHandle : undefined;
  const isExploreOrHome = activePublicRoute === 'home' || activePublicRoute === 'explore' || activePublicRoute === 'channels';
  const engagement = useViewerEngagement();

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [videos, setVideos] = useState<VideoAsset[]>(() => {
    if (typeof window === 'undefined') return SEED_VIDEOS;
    try {
      const raw = window.localStorage.getItem('nexora_local_videos_v1');
      if (!raw) return SEED_VIDEOS;
      const parsed = JSON.parse(raw) as VideoAsset[];
      return Array.isArray(parsed) ? parsed : SEED_VIDEOS;
    } catch {
      return SEED_VIDEOS;
    }
  });
  const [viewEvents, setViewEvents] = useState<ViewEvent[]>(SEED_VIEW_EVENTS);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>(SEED_LEDGER_ENTRIES);
  const [kycProfiles, setKycProfiles] = useState<KycProfile[]>(SEED_KYC_PROFILES);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>(SEED_PAYOUT_REQUESTS);
  const [domains, setDomains] = useState<DomainRegistration[]>(SEED_DOMAINS);
  const [dnsRecords, setDnsRecords] = useState<DnsRecord[]>(SEED_DNS_RECORDS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(SEED_AUDIT_LOGS);
  const [musicReleases, setMusicReleases] = useState<MusicRelease[]>(SEED_MUSIC_RELEASES);
  const [rightsReferences, setRightsReferences] = useState<RightsReference[]>(SEED_RIGHTS_REFERENCES);
  const [adPlacements, setAdPlacements] = useState<AdPlacement[]>(SEED_AD_PLACEMENTS);
  const [managedUsers, setManagedUsers] = useState<UserAccount[]>(SEED_MANAGED_USERS);
  const [providers, setProviders] = useState<ProviderReadiness[]>(DEFAULT_PROVIDER_READINESS);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const gamConfigured = Boolean(providers.find((p) => p.id === 'prov_gam')?.configured);

  const t = getCopy(lang);

  useEffect(() => {
    window.localStorage.setItem('nexora_lang', lang);
  }, [lang]);

  useEffect(() => {
    fetch('/api/platform/providers')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.providers)) {
          setProviders(data.providers);
        }
      })
      .catch(() => {
        // Fallback to static readiness table if offline
      });
  }, []);

  // Always load published videos from Firestore on startup for ALL visitors (signed in or out)
  useEffect(() => {
    let active = true;
    fetchPublishedVideos()
      .then((remoteVideos) => {
        if (!active || remoteVideos.length === 0) return;
        setVideos((prev) => {
          const map = new Map(prev.map((v) => [v.id, v]));
          for (const rv of remoteVideos) map.set(rv.id, rv);
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );
        });
      })
      .catch(() => {
        // Keep currently loaded state if Firestore is offline
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const synced = await syncSignedInUser(user, lang);
          setUserAccount(synced);
          setManagedUsers((prev) => {
            const exists = prev.some((u) => u.uid === synced.uid);
            return exists ? prev.map((u) => (u.uid === synced.uid ? synced : u)) : [synced, ...prev];
          });
          const isAdminUser = synced.role === 'admin' || synced.role === 'ceo';
          const [remoteVideos, creatorVideos, remoteDomains] = await Promise.all([
            fetchPublishedVideos(),
            fetchCreatorVideos(user.uid),
            fetchUserDomains(user.uid, isAdminUser),
          ]);
          const combinedVideos = [...remoteVideos, ...creatorVideos];
          if (combinedVideos.length > 0) {
            setVideos((prev) => {
              const map = new Map(prev.map((v) => [v.id, v]));
              for (const rv of combinedVideos) map.set(rv.id, rv);
              return Array.from(map.values()).sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
              );
            });
          }
          if (remoteDomains.length > 0) {
            setDomains((prev) => {
              const map = new Map(prev.map((d) => [d.id, d]));
              for (const rd of remoteDomains) map.set(rd.id, rd);
              return Array.from(map.values());
            });
            const recordLists = await Promise.all(remoteDomains.map((d) => fetchDomainDnsRecords(d.id)));
            const merged = recordLists.flat();
            if (merged.length > 0) {
              setDnsRecords((prev) => {
                const map = new Map(prev.map((r) => [r.id, r]));
                for (const rr of merged) map.set(rr.id, rr);
                return Array.from(map.values());
              });
            }
          }
        } catch (err) {
          console.error('Auth sync error:', err);
        }
      } else {
        setUserAccount(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [lang]);

  async function handleAuthClick() {
    if (authBusy) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (firebaseUser) {
        await logOut();
      } else if (localSessionUser) {
        setLocalSessionUser(null);
        window.localStorage.removeItem('nexora_local_viewer_v1');
      } else {
        await signInWithGoogle();
        setSignInModalOpen(false);
        if (pathname === '/login') navigatePath('/');
      }
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err, lang));
    } finally {
      setAuthBusy(false);
    }
  }

  function handleLocalPreviewSignIn() {
    const preview = {
      uid: 'local_preview_viewer',
      displayName: 'NEXORA Viewer',
      email: 'viewer@nexora.local',
    };
    setLocalSessionUser(preview);
    window.localStorage.setItem('nexora_local_viewer_v1', JSON.stringify(preview));
    setSignInModalOpen(false);
    setAuthError(null);
    if (pathname === '/login') navigatePath('/');
  }

  function handleChannelCreated(profile: LocalChannelProfile) {
    setChannelProfile(profile);
    window.localStorage.setItem('nexora_channel_profile_v1', JSON.stringify(profile));
    setCreateChannelOpen(false);
    navigatePath('/studio');
  }

  function handleUpdateChannelProfile(next: LocalChannelProfile) {
    setChannelProfile(next);
    window.localStorage.setItem('nexora_channel_profile_v1', JSON.stringify(next));
  }

  function handleStartCreatingFlow() {
    if (!firebaseUser && !localSessionUser) {
      setSignInModalOpen(true);
      return;
    }
    if (!channelProfile) {
      setCreateChannelOpen(true);
      return;
    }
    navigatePath('/studio');
  }

  function appendLocalAndRemoteAudit(action: string, targetType: string, targetId: string, summary: string) {
    const newLog: AuditLog = {
      id: makeSafeId('aud'),
      actorUid: firebaseUser?.uid ?? 'sandbox_session',
      actorRole: userAccount?.role ?? 'creator',
      action,
      targetType,
      targetId,
      summary,
      createdAt: new Date().toISOString(),
    };
    setAuditLogs((prev) => [newLog, ...prev]);
    if (firebaseUser) {
      void appendAuditLogInFirestore({
        id: newLog.id,
        actorUid: newLog.actorUid,
        actorRole: newLog.actorRole,
        action: newLog.action,
        targetType: newLog.targetType,
        targetId: newLog.targetId,
        summary: newLog.summary,
      }).catch(() => {});
    }
  }

  async function handleRecordView(video: VideoAsset, watchSeconds: number) {
    const viewerUid = firebaseUser?.uid ?? 'sandbox_viewer';
    const res = await fetch('/api/fraud/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ watchSeconds, viewerUid }),
    });
    const evalData = await res.json();
    const evt: ViewEvent = {
      id: makeSafeId('evt'),
      videoId: video.id,
      creatorUid: video.creatorUid,
      viewerUid,
      watchSeconds,
      ipHmac: String(evalData.ipHmac || 'hmac_sandbox'),
      uaHash: String(evalData.uaHash || 'ua_sandbox'),
      riskScore: Number(evalData.riskScore || 0),
      riskReason: Array.isArray(evalData.reasons) ? evalData.reasons.join(', ') : '',
      fraudStatus: evalData.fraudStatus === 'flagged_review' ? 'flagged_review' : 'clean',
      reviewedBy: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setViewEvents((prev) => [evt, ...prev]);
    setVideos((prev) =>
      prev.map((v) =>
        v.id === video.id
          ? {
              ...v,
              validViews: evt.fraudStatus === 'clean' ? v.validViews + 1 : v.validViews,
              flaggedViews: evt.fraudStatus === 'flagged_review' ? v.flaggedViews + 1 : v.flaggedViews,
            }
          : v,
      ),
    );

    if (firebaseUser) {
      await createViewEventInFirestore({
        id: evt.id,
        videoId: evt.videoId,
        creatorUid: evt.creatorUid,
        viewerUid: evt.viewerUid,
        watchSeconds: evt.watchSeconds,
        ipHmac: evt.ipHmac,
        uaHash: evt.uaHash,
        riskScore: evt.riskScore,
        riskReason: evt.riskReason,
        fraudStatus: evt.fraudStatus,
        reviewedBy: '',
      }).catch(() => {});
    }

    return {
      fraudStatus: evt.fraudStatus,
      riskScore: evt.riskScore,
      reasons: Array.isArray(evalData.reasons) ? evalData.reasons : [],
    };
  }

  async function handleSupportCreator(
    video: VideoAsset,
    amountBdt: number,
    entryType: 'viewer_tip' | 'channel_pass' = 'viewer_tip',
  ) {
    const res = await fetch('/api/payments/checkout-readiness', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryType, grossBdt: amountBdt }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, message: data.error || 'Checkout validation failed.' };
    }
    const split = calculateRevenueSplit(entryType, amountBdt);
    const entry: LedgerEntry = {
      id: makeSafeId('led'),
      creatorUid: video.creatorUid,
      entryType,
      grossBdt: split.grossBdt,
      platformFeeBdt: split.platformFeeBdt,
      netCreatorBdt: split.netCreatorBdt,
      currency: 'BDT',
      status: 'pending_settlement',
      referenceId: video.id,
      note:
        entryType === 'channel_pass'
          ? 'Sandbox channel pass entry (SSLCOMMERZ/bKash live keys not configured)'
          : 'Sandbox viewer support entry (SSLCOMMERZ/bKash live keys not configured)',
      createdAt: new Date().toISOString(),
    };
    setLedgerEntries((prev) => [entry, ...prev]);

    if (firebaseUser) {
      await createLedgerEntryInFirestore({
        id: entry.id,
        creatorUid: entry.creatorUid,
        entryType: entry.entryType,
        grossBdt: entry.grossBdt,
        platformFeeBdt: entry.platformFeeBdt,
        netCreatorBdt: entry.netCreatorBdt,
        currency: 'BDT',
        status: 'pending_settlement',
        referenceId: entry.referenceId,
        note: entry.note,
      }).catch(() => {});
    }

    return {
      ok: true,
      message: `${data.mode}: BDT ${split.grossBdt} recorded as pending_settlement (Creator net BDT ${split.netCreatorBdt}, Platform BDT ${split.platformFeeBdt}).`,
    };
  }

  async function handlePublishVideo(payload: {
    title: string;
    titleBn: string;
    description: string;
    descriptionBn: string;
    category: VideoCategory;
    priceBdt: number;
    durationSec: number;
    thumbnailUrl: string;
    streamUrl?: string;
  }) {
    if (!firebaseUser) {
      throw new Error('Sign in with Google to publish videos permanently on NEXORA.');
    }
    if (payload.priceBdt > 0) {
      throw new Error('Paid video passes are not enabled until secure payment and viewer-access control are implemented.');
    }
    const permanentStreamUrl = payload.streamUrl?.trim() || '';
    if (!/^https:\/\//i.test(permanentStreamUrl)) {
      throw new Error('A permanent HTTPS video URL is required before publishing.');
    }
    const uid = firebaseUser.uid;
    const creatorName = channelProfile?.name ?? userAccount?.displayName ?? 'NEXORA Creator';
    const video: VideoAsset = {
      id: makeSafeId('vid'),
      creatorUid: uid,
      creatorName,
      title: payload.title,
      titleBn: payload.titleBn,
      description: payload.description,
      descriptionBn: payload.descriptionBn,
      category: payload.category,
      priceBdt: payload.priceBdt,
      durationSec: payload.durationSec,
      thumbnailUrl: payload.thumbnailUrl,
      streamUrl: permanentStreamUrl,
      status: 'published',
      validViews: 0,
      flaggedViews: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await createVideoInFirestore({
      id: video.id,
      creatorUid: video.creatorUid,
      creatorName: video.creatorName,
      title: video.title,
      titleBn: video.titleBn,
      description: video.description,
      descriptionBn: video.descriptionBn,
      category: video.category,
      thumbnailUrl: video.thumbnailUrl,
      streamUrl: video.streamUrl,
      durationSec: video.durationSec,
      priceBdt: video.priceBdt,
      status: 'published',
      validViews: 0,
      flaggedViews: 0,
    });
    setVideos((prev) => [video, ...prev.filter((v) => v.id !== video.id)]);
    appendLocalAndRemoteAudit('VIDEO_PUBLISHED', 'video', video.id, `Published "${video.title}"`);
  }

  async function handleDeleteVideo(videoId: string) {
    const target = videos.find((v) => v.id === videoId);
    if (!target) return;
    if (firebaseUser) {
      await deleteVideoInFirestore(videoId);
    } else {
      try {
        const raw = window.localStorage.getItem('nexora_local_videos_v1');
        const existing = raw ? (JSON.parse(raw) as VideoAsset[]) : [];
        const nextLocal = Array.isArray(existing) ? existing.filter((v) => v.id !== videoId) : [];
        window.localStorage.setItem('nexora_local_videos_v1', JSON.stringify(nextLocal));
      } catch {
        // Ignore storage errors
      }
    }
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
    appendLocalAndRemoteAudit('VIDEO_DELETED', 'video', videoId, `Owner deleted "${target.title}"`);
  }

  async function handleSubmitKyc(payload: {
    legalEntityType: LegalEntityType;
    businessName: string;
    countryCode: string;
    payoutChannel: PayoutChannel;
    maskedReference: string;
    complianceAck: boolean;
  }) {
    const creatorUid = firebaseUser?.uid ?? 'creator_nexora_media';
    const kyc: KycProfile = {
      id: `kyc_${creatorUid}`,
      creatorUid,
      ...payload,
      status: 'pending',
      reviewerNote: '',
      reviewedBy: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setKycProfiles((prev) => {
      const rest = prev.filter((k) => k.creatorUid !== creatorUid);
      return [kyc, ...rest];
    });
    if (firebaseUser) {
      await createKycProfileInFirestore({
        id: kyc.id,
        creatorUid: kyc.creatorUid,
        legalEntityType: kyc.legalEntityType,
        businessName: kyc.businessName,
        countryCode: kyc.countryCode,
        payoutChannel: kyc.payoutChannel,
        maskedReference: kyc.maskedReference,
        complianceAck: kyc.complianceAck,
        status: 'pending',
        reviewerNote: '',
        reviewedBy: '',
      }).catch(() => {});
    }
    appendLocalAndRemoteAudit('KYC_METADATA_SUBMITTED', 'kyc', kyc.id, `KYC metadata submitted for ${kyc.businessName}`);
    return { ok: true };
  }

  async function handleRequestPayout(payload: {
    amountBdt: number;
    channel: PayoutChannel;
    maskedAccountRef: string;
  }) {
    const creatorUid = firebaseUser?.uid ?? 'creator_nexora_media';
    const reqItem: PayoutRequest = {
      id: makeSafeId('pay'),
      creatorUid,
      amountBdt: payload.amountBdt,
      channel: payload.channel,
      maskedAccountRef: payload.maskedAccountRef,
      status: 'pending_review',
      reviewerNote: '',
      reviewedBy: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setPayoutRequests((prev) => [reqItem, ...prev]);
    if (firebaseUser) {
      await createPayoutRequestInFirestore({
        id: reqItem.id,
        creatorUid: reqItem.creatorUid,
        amountBdt: reqItem.amountBdt,
        channel: reqItem.channel,
        maskedAccountRef: reqItem.maskedAccountRef,
        status: 'pending_review',
        reviewerNote: '',
        reviewedBy: '',
      }).catch(() => {});
    }
    appendLocalAndRemoteAudit('PAYOUT_REQUESTED', 'payout', reqItem.id, `Requested BDT ${reqItem.amountBdt}`);
    return { ok: true };
  }

  async function handleReviewFraud(eventId: string, decision: 'cleared' | 'confirmed_fraud') {
    const reviewer = firebaseUser?.uid ?? 'admin_reviewer';
    setViewEvents((prev) =>
      prev.map((e) =>
        e.id === eventId ? { ...e, fraudStatus: decision, reviewedBy: reviewer, updatedAt: new Date().toISOString() } : e,
      ),
    );
    if (firebaseUser) {
      await reviewViewEventInFirestore(eventId, decision, reviewer).catch(() => {});
    }
    appendLocalAndRemoteAudit('FRAUD_SIGNAL_REVIEWED', 'viewEvent', eventId, `Marked view ${eventId} as ${decision}`);
  }

  async function handleReviewKyc(kycId: string, decision: 'approved' | 'rejected') {
    const reviewer = firebaseUser?.uid ?? 'admin_reviewer';
    setKycProfiles((prev) =>
      prev.map((k) =>
        k.id === kycId
          ? { ...k, status: decision, reviewedBy: reviewer, reviewerNote: `Reviewed: ${decision}`, updatedAt: new Date().toISOString() }
          : k,
      ),
    );
    if (firebaseUser) {
      await reviewKycProfileInFirestore(kycId, decision, `Reviewed: ${decision}`, reviewer).catch(() => {});
    }
    appendLocalAndRemoteAudit('KYC_REVIEWED', 'kyc', kycId, `KYC ${kycId} marked ${decision}`);
  }

  async function handleReviewPayout(
    payoutId: string,
    decision: 'approved_manual_batch' | 'settled' | 'rejected',
  ) {
    const reviewer = firebaseUser?.uid ?? 'admin_reviewer';
    setPayoutRequests((prev) =>
      prev.map((p) =>
        p.id === payoutId
          ? { ...p, status: decision, reviewedBy: reviewer, reviewerNote: `Admin status: ${decision}`, updatedAt: new Date().toISOString() }
          : p,
      ),
    );
    if (firebaseUser) {
      await reviewPayoutRequestInFirestore(payoutId, decision, `Admin status: ${decision}`, reviewer).catch(() => {});
    }
    appendLocalAndRemoteAudit('PAYOUT_REVIEWED', 'payout', payoutId, `Payout ${payoutId} updated to ${decision}`);
  }

  async function handleRegisterSandboxDomain(payload: {
    domainName: string;
    tld: string;
    years: number;
    annualPriceBdt: number;
    adapter: 'resellerclub_adapter' | 'namecheap_adapter' | 'btcl_bd_manual';
    btclDocType: BtclDocType;
  }) {
    const ownerUid = firebaseUser?.uid ?? 'creator_nexora_media';
    const exp = new Date();
    exp.setFullYear(exp.getFullYear() + payload.years);
    const domain: DomainRegistration = {
      id: makeSafeId('dom'),
      ownerUid,
      domainName: payload.domainName,
      tld: payload.tld,
      registrarAdapter: payload.adapter,
      registrationMode: payload.tld.endsWith('.bd') ? 'pending_registrar_provisioning' : 'sandbox_quote',
      years: payload.years,
      annualPriceBdt: payload.annualPriceBdt,
      autoRenew: true,
      eppLocked: true,
      sslStatus: 'pending_validation',
      btclDocType: payload.btclDocType,
      expiresAt: exp.toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setDomains((prev) => [domain, ...prev]);

    const defaultDns: DnsRecord = {
      id: makeSafeId('dns'),
      domainId: domain.id,
      ownerUid,
      recordType: 'A',
      host: '@',
      value: '103.145.12.40',
      ttl: 3600,
      priority: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setDnsRecords((prev) => [defaultDns, ...prev]);

    if (firebaseUser) {
      await createDomainInFirestore({
        id: domain.id,
        ownerUid: domain.ownerUid,
        domainName: domain.domainName,
        tld: domain.tld,
        registrarAdapter: domain.registrarAdapter,
        registrationMode: domain.registrationMode,
        years: domain.years,
        annualPriceBdt: domain.annualPriceBdt,
        autoRenew: domain.autoRenew,
        eppLocked: domain.eppLocked,
        sslStatus: domain.sslStatus,
        btclDocType: domain.btclDocType,
        expiresAt: domain.expiresAt,
      }).catch(() => {});
      await createDnsRecordInFirestore({
        id: defaultDns.id,
        domainId: defaultDns.domainId,
        ownerUid: defaultDns.ownerUid,
        recordType: defaultDns.recordType,
        host: defaultDns.host,
        value: defaultDns.value,
        ttl: defaultDns.ttl,
        priority: defaultDns.priority,
      }).catch(() => {});
    }
    appendLocalAndRemoteAudit('DOMAIN_SANDBOX_ORDERED', 'domain', domain.id, `Created sandbox order for ${domain.domainName}`);
  }

  async function handleUpdateDomain(
    domainId: string,
    patch: Partial<Pick<DomainRegistration, 'autoRenew' | 'eppLocked' | 'sslStatus' | 'years' | 'expiresAt'>>,
  ) {
    setDomains((prev) =>
      prev.map((d) => (d.id === domainId ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d)),
    );
    if (firebaseUser) {
      await updateDomainInFirestore(domainId, patch).catch(() => {});
    }
    appendLocalAndRemoteAudit('DOMAIN_UPDATED', 'domain', domainId, `Updated domain controls for ${domainId}`);
  }

  async function handleAddDnsRecord(payload: {
    domainId: string;
    recordType: DnsRecordType;
    host: string;
    value: string;
    ttl: number;
    priority: number;
  }) {
    const check = validateDnsRecordInput(payload);
    if (!check.ok) {
      return check;
    }
    const ownerUid = firebaseUser?.uid ?? 'creator_nexora_media';
    const record: DnsRecord = {
      id: makeSafeId('dns'),
      domainId: payload.domainId,
      ownerUid,
      recordType: payload.recordType,
      host: payload.host.trim(),
      value: payload.value.trim(),
      ttl: payload.ttl,
      priority: payload.priority,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setDnsRecords((prev) => [record, ...prev]);
    if (firebaseUser) {
      await createDnsRecordInFirestore({
        id: record.id,
        domainId: record.domainId,
        ownerUid: record.ownerUid,
        recordType: record.recordType,
        host: record.host,
        value: record.value,
        ttl: record.ttl,
        priority: record.priority,
      }).catch(() => {});
    }
    return { ok: true };
  }

  async function handleDeleteDnsRecord(domainId: string, recordId: string) {
    setDnsRecords((prev) => prev.filter((r) => r.id !== recordId));
    if (firebaseUser) {
      await deleteDnsRecordInFirestore(domainId, recordId).catch(() => {});
    }
  }

  async function handleCreateMusicRelease(payload: {
    artistName: string;
    title: string;
    titleBn: string;
    genre: string;
    rightsConfirmed: boolean;
  }) {
    if (!payload.rightsConfirmed) {
      return { ok: false, error: 'Rights ownership confirmation is mandatory.' };
    }
    const creatorUid = firebaseUser?.uid ?? 'creator_nexora_media';
    const release: MusicRelease = {
      id: makeSafeId('mus'),
      creatorUid,
      artistName: payload.artistName,
      title: payload.title,
      titleBn: payload.titleBn,
      genre: payload.genre,
      rightsConfirmed: true,
      distributionStatus: 'draft_local',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setMusicReleases((prev) => [release, ...prev]);
    if (firebaseUser) {
      await createMusicReleaseInFirestore({
        id: release.id,
        creatorUid: release.creatorUid,
        artistName: release.artistName,
        title: release.title,
        titleBn: release.titleBn,
        genre: release.genre,
        rightsConfirmed: true,
        distributionStatus: 'draft_local',
      }).catch(() => {});
    }
    appendLocalAndRemoteAudit('MUSIC_RELEASE_DRAFTED', 'musicRelease', release.id, `Saved draft "${release.title}"`);
    return { ok: true };
  }

  async function handleRegisterRightsReference(payload: {
    title: string;
    sha256: string;
    mediaType: 'audio' | 'video';
    rightsConfirmed: boolean;
  }) {
    const creatorUid = firebaseUser?.uid ?? 'creator_nexora_media';
    const refItem: RightsReference = {
      id: makeSafeId('rgt'),
      creatorUid,
      title: payload.title,
      sha256: payload.sha256,
      mediaType: payload.mediaType,
      rightsConfirmed: payload.rightsConfirmed,
      createdAt: new Date().toISOString(),
    };
    setRightsReferences((prev) => [refItem, ...prev]);
    if (firebaseUser) {
      await createRightsReferenceInFirestore({
        id: refItem.id,
        creatorUid: refItem.creatorUid,
        title: refItem.title,
        sha256: refItem.sha256,
        mediaType: refItem.mediaType,
        rightsConfirmed: refItem.rightsConfirmed,
      }).catch(() => {});
    }
    appendLocalAndRemoteAudit('RIGHTS_REF_REGISTERED', 'rightsReference', refItem.id, `Registered SHA-256 for "${refItem.title}"`);
    return { ok: true };
  }

  async function handleCheckRightsHash(sha256: string) {
    try {
      const res = await fetch('/api/rights/hash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sha256, registry: rightsReferences }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Hash check failed.' };
      }
      return {
        ok: true,
        sha256: data.sha256,
        matchCount: Number(data.matchCount || 0),
        matches: Array.isArray(data.matches) ? data.matches : [],
        exactFileOnlyDisclaimer: String(data.exactFileOnlyDisclaimer || ''),
      };
    } catch {
      return { ok: false, error: 'Failed to connect to rights verification endpoint.' };
    }
  }

  async function handleSaveAdPlacement(payload: {
    videoId: string;
    adFormat: AdFormat;
    status: 'integration_ready' | 'paused';
  }) {
    const creatorUid = firebaseUser?.uid ?? 'creator_nexora_media';
    const existing = adPlacements.find((a) => a.videoId === payload.videoId);
    const placement: AdPlacement = {
      id: existing?.id ?? makeSafeId('ad'),
      videoId: payload.videoId,
      creatorUid,
      adFormat: payload.adFormat,
      gamTagConfigured: gamConfigured,
      status: payload.status,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setAdPlacements((prev) => {
      const rest = prev.filter((a) => a.videoId !== payload.videoId);
      return [placement, ...rest];
    });
    if (firebaseUser) {
      await upsertAdPlacementInFirestore({
        id: placement.id,
        videoId: placement.videoId,
        creatorUid: placement.creatorUid,
        adFormat: placement.adFormat,
        gamTagConfigured: placement.gamTagConfigured,
        status: placement.status,
      }).catch(() => {});
    }
    appendLocalAndRemoteAudit('AD_PLACEMENT_UPDATED', 'adPlacement', placement.id, `${placement.adFormat} (${placement.status}) on ${placement.videoId}`);
    return {
      ok: true,
      message: gamConfigured
        ? `Saved ${placement.adFormat} slot (${placement.status}) with GAM env tag ready.`
        : `Saved ${placement.adFormat} readiness slot (${placement.status}). No live ads run until GAM_VIDEO_AD_TAG is configured.`,
    };
  }

  async function handleSaveChannelAdTag(customAdTagUrl: string) {
    if (!channelProfile) {
      return { ok: false, message: lang === 'bn' ? 'প্রথমে চ্যানেল তৈরি করুন।' : 'Create a channel first.' };
    }
    try {
      const res = await fetch('/api/channels/ad-tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerUid: effectiveUid,
          channelName: channelProfile.name,
          email: firebaseUser?.email || localSessionUser?.email || '',
          customAdTagUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data.error || 'Could not save channel ad tag.' };
      }
      const updatedProfile: LocalChannelProfile = {
        ...channelProfile,
        customAdTagUrl: data.customAdTagUrl || '',
        customAdTagStatus: data.customAdTagStatus || 'not_set',
      };
      setChannelProfile(updatedProfile);
      window.localStorage.setItem('nexora_channel_profile_v1', JSON.stringify(updatedProfile));
      return {
        ok: true,
        status: updatedProfile.customAdTagStatus,
        message: data.message || 'Channel ad tag saved.',
      };
    } catch {
      return { ok: false, message: 'Could not reach server to save channel ad tag.' };
    }
  }

  async function handleCheckVastReadiness(payload: { videoId: string; adFormat: AdFormat; vastTagUrl?: string }) {
    try {
      const res = await fetch('/api/ads/vast-readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          customAdTagStatus: channelProfile?.customAdTagStatus ?? 'not_set',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data.error || 'VAST readiness check failed.' };
      }
      return { ok: true, message: `${data.mode} (${data.effectiveSource}): ${data.honestNotice}` };
    } catch {
      return { ok: false, message: 'Could not reach VAST readiness endpoint.' };
    }
  }

  async function handleUpdateUserStatus(uid: string, status: AccountStatus) {
    setManagedUsers((prev) =>
      prev.map((u) => (u.uid === uid ? { ...u, accountStatus: status, updatedAt: new Date().toISOString() } : u)),
    );
    if (firebaseUser) {
      await updateUserStatusInFirestore(uid, status).catch(() => {});
    }
    appendLocalAndRemoteAudit('USER_MODERATION_UPDATED', 'user', uid, `Account ${uid} set to ${status}`);
  }

  function handleDownloadJsonBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'NEXORA.TUBE & NEXORA DOMAIN SERVICES V3',
      videos,
      viewEvents,
      ledgerEntries,
      kycProfiles,
      payoutRequests,
      domains,
      dnsRecords,
      musicReleases,
      rightsReferences,
      adPlacements,
      managedUsers,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexora-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (pathname === '/login') {
    return (
      <LoginPageView
        lang={lang}
        busy={authBusy}
        error={authError}
        onGoogleSignIn={() => {
          if (firebaseUser || localSessionUser) navigatePath('/');
          else void handleAuthClick();
        }}
        onPreviewSignIn={() => {
          if (firebaseUser || localSessionUser) navigatePath('/');
          else handleLocalPreviewSignIn();
        }}
        onBack={() => navigatePath('/')}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
      />
    );
  }

  // 1. STRICT SURFACE ISOLATION: /ceo and /ceo/* render ONLY the standalone Website Owner / CEO Portal
  if (parsedRoute.surface === 'ceo') {
    return (
      <CeoPortalApp
        lang={lang}
        section={parsedRoute.ceoSection}
        onNavigatePath={navigatePath}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
      />
    );
  }

  const isPublicSignedIn = Boolean(firebaseUser || localSessionUser);
  const effectiveDisplayName =
    userAccount?.displayName || firebaseUser?.displayName || localSessionUser?.displayName || 'NEXORA Viewer';
  const effectiveEmail = firebaseUser?.email || localSessionUser?.email || '';
  const effectiveUid = firebaseUser?.uid || localSessionUser?.uid || 'demo_creator';

  const signInModalElement = signInModalOpen && (
    <div
      className="fixed inset-0 z-50 bg-[#08152B]/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.signIn}
      onClick={(e) => {
        if (e.target === e.currentTarget) setSignInModalOpen(false);
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F1E36]">
            {lang === 'bn' ? 'NEXORA.TUBE-এ সাইন ইন' : 'Sign in to NEXORA.TUBE'}
          </h2>
          <button
            type="button"
            onClick={() => setSignInModalOpen(false)}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="p-1.5 text-slate-500 hover:text-[#0F1E36] rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          {lang === 'bn'
            ? 'সাইন ইন করার পর আপনি নিজের চ্যানেল খুলে ভিডিও আপলোড এবং আলাদা NEXORA Studio ব্যবহার করতে পারবেন।'
            : 'Sign in to subscribe, save videos, create your channel, and open NEXORA Studio.'}
        </p>
        {authError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed break-words"
          >
            {authError}
          </div>
        )}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleAuthClick()}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-[#0F1E36] text-white rounded-full hover:bg-[#19335A] transition-colors cursor-pointer disabled:opacity-50"
          >
            {authBusy
              ? lang === 'bn'
                ? 'সাইন ইন হচ্ছে...'
                : 'Signing in...'
              : lang === 'bn'
                ? 'Google / YouTube দিয়ে চালিয়ে যান'
                : 'Continue with Google / YouTube'}
          </button>
          <button
            type="button"
            disabled={authBusy}
            onClick={handleLocalPreviewSignIn}
            className="w-full py-2.5 px-4 text-xs font-semibold bg-[#FAF6EC] text-[#7A5B18] border border-[#E5D3A3] rounded-full hover:bg-[#F3EBD6] transition-colors cursor-pointer disabled:opacity-50"
          >
            {lang === 'bn' ? 'লোকাল প্রিভিউ দিয়ে টেস্ট করুন' : 'Continue in Local Preview'}
          </button>
        </div>
      </div>
    </div>
  );

  const createChannelModalElement = createChannelOpen && (
    <CreateChannelModal
      lang={lang}
      ownerUid={effectiveUid}
      initialName={effectiveDisplayName === 'NEXORA Viewer' ? '' : effectiveDisplayName}
      onClose={() => setCreateChannelOpen(false)}
      onCreate={handleChannelCreated}
    />
  );

  // 2. SEPARATE SURFACE: /studio and /creator render ONLY the dedicated Channel Owner Studio shell
  if (parsedRoute.surface === 'studio') {
    return (
      <>
        <StudioApp
          lang={lang}
          section={parsedRoute.studioSection}
          isSignedIn={isPublicSignedIn}
          userEmail={effectiveEmail}
          channelProfile={channelProfile}
          currentUid={effectiveUid}
          videos={videos}
          comments={engagement.comments}
          ledgerEntries={ledgerEntries}
          kycProfiles={kycProfiles}
          payoutRequests={payoutRequests}
          adPlacements={adPlacements}
          gamConfigured={gamConfigured}
          musicReleases={musicReleases}
          rightsReferences={rightsReferences}
          onNavigatePath={navigatePath}
          onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
          onOpenSignIn={() => navigatePath('/login')}
          onOpenCreateChannel={() => setCreateChannelOpen(true)}
          onSignOut={() => void handleAuthClick()}
          onUpdateChannelProfile={handleUpdateChannelProfile}
          onSaveChannelAdTag={handleSaveChannelAdTag}
          onPublishVideo={handlePublishVideo}
          onDeleteVideo={handleDeleteVideo}
          onSubmitKyc={handleSubmitKyc}
          onRequestPayout={handleRequestPayout}
          onSaveAdPlacement={handleSaveAdPlacement}
          onCheckVastReadiness={handleCheckVastReadiness}
          onCreateMusicRelease={handleCreateMusicRelease}
          onRegisterRightsReference={handleRegisterRightsReference}
          onCheckRightsHash={handleCheckRightsHash}
        />
        {signInModalElement}
        {createChannelModalElement}
      </>
    );
  }

  // Build real subscribed channels list for public left sidebar
  const sidebarSubscriptions: SidebarSubscription[] = engagement.subscribedCreatorUids.map((uid) => {
    const matchVideo = videos.find((v) => v.creatorUid === uid);
    if (channelProfile && channelProfile.ownerUid === uid) {
      return { uid, name: channelProfile.name, handle: channelProfile.handle };
    }
    const name = matchVideo?.creatorName || uid;
    return { uid, name, handle: getChannelHandleForCreator(name, uid) };
  });

  // Resolve active public channel for /@handle or /channel/:uid
  const resolvedChannel: PublicChannelInfo | null = (() => {
    if (activePublicRoute !== 'channel' || !activeChannelHandle) return null;
    if (
      channelProfile &&
      (channelProfile.handle.toLowerCase() === activeChannelHandle ||
        channelProfile.ownerUid.toLowerCase() === activeChannelHandle)
    ) {
      return {
        uid: channelProfile.ownerUid,
        name: channelProfile.name,
        handle: channelProfile.handle,
        bio: channelProfile.bio,
        isOwner: isPublicSignedIn,
      };
    }
    const matchedVideo = videos.find(
      (v) =>
        v.creatorUid.toLowerCase() === activeChannelHandle ||
        getChannelHandleForCreator(v.creatorName, v.creatorUid) === activeChannelHandle,
    );
    if (matchedVideo) {
      return {
        uid: matchedVideo.creatorUid,
        name: matchedVideo.creatorName,
        handle: getChannelHandleForCreator(matchedVideo.creatorName, matchedVideo.creatorUid),
        bio:
          lang === 'bn'
            ? `${matchedVideo.creatorName}-এর অফিসিয়াল NEXORA.TUBE চ্যানেল।`
            : `Official NEXORA.TUBE channel of ${matchedVideo.creatorName}.`,
        isOwner: Boolean(channelProfile && channelProfile.ownerUid === matchedVideo.creatorUid),
      };
    }
    return {
      uid: activeChannelHandle,
      name: `@${activeChannelHandle}`,
      handle: activeChannelHandle,
      bio: '',
      isOwner: false,
    };
  })();

  // 3. PUBLIC SURFACE: Clean YouTube-style Viewer Platform
  return (
    <AppShell
      lang={lang}
      activeRoute={activePublicRoute}
      searchQuery={globalSearch}
      onSearchChange={(q) => setGlobalSearch(q)}
      onSearchSubmit={() => {
        if (!isExploreOrHome) {
          navigatePath('/');
        } else if (typeof document !== 'undefined') {
          document.getElementById('discover-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }}
      onNavigatePath={navigatePath}
      onToggleLang={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
      isSignedIn={isPublicSignedIn}
      userDisplayName={effectiveDisplayName}
      userEmail={effectiveEmail}
      channelProfile={channelProfile}
      subscriptions={sidebarSubscriptions}
      onOpenSignIn={() => setSignInModalOpen(true)}
      onOpenCreateChannel={() => setCreateChannelOpen(true)}
      onSignOut={() => void handleAuthClick()}
    >
      {authError && (
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pt-4 w-full">
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{authError}</p>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 pt-5 pb-12">
        {isExploreOrHome && (
          <VideoPlatformView
            lang={lang}
            videos={videos}
            shorts={SEED_SHORTS}
            searchQuery={globalSearch}
            onSearchChange={setGlobalSearch}
            onWatchVideo={(videoId) => navigatePath(getPublicPath('watch', videoId))}
            onOpenChannel={(handle) => navigatePath(getChannelPath(handle))}
            onOpenShort={(shortId) => navigatePath(getPublicPath('shorts', shortId))}
            onToggleSave={engagement.toggleSave}
            savedIds={engagement.savedIds}
            initialShowChannels={activePublicRoute === 'channels'}
          />
        )}

        {activePublicRoute === 'channel' && resolvedChannel && (
          <ChannelPageView
            lang={lang}
            channel={resolvedChannel}
            videos={videos.filter((v) => v.creatorUid === resolvedChannel.uid)}
            shorts={[]}
            isSubscribed={engagement.subscribedCreatorUids.includes(resolvedChannel.uid)}
            onToggleSubscribe={engagement.toggleSubscribe}
            onWatchVideo={(videoId) => navigatePath(getPublicPath('watch', videoId))}
            onOpenShort={(shortId) => navigatePath(getPublicPath('shorts', shortId))}
            onCustomiseChannel={() => navigatePath(getStudioPath('customisation'))}
            onManageVideos={() => navigatePath(getStudioPath('content'))}
            onUploadVideo={() => navigatePath('/studio/content?upload=1')}
          />
        )}

        {(activePublicRoute === 'about' || activePublicRoute === 'terms' || activePublicRoute === 'privacy') && (
          <AboutPlatformView
            lang={lang}
            mode={activePublicRoute}
            onExploreVideos={() => navigatePath('/')}
            onStartCreating={handleStartCreatingFlow}
            onNavigatePath={navigatePath}
          />
        )}

        {activePublicRoute === 'watch' && (() => {
          const currentVideo = videos.find((v) => v.id === activeMediaId) ?? videos[0];
          if (!currentVideo) return null;
          return (
            <VideoWatchView
              lang={lang}
              video={currentVideo}
              allVideos={videos}
              shorts={SEED_SHORTS}
              adPlacements={adPlacements}
              gamConfigured={gamConfigured}
              likedIds={engagement.likedIds}
              savedIds={engagement.savedIds}
              likedCommentIds={engagement.likedCommentIds}
              subscribedCreatorUids={engagement.subscribedCreatorUids}
              comments={engagement.comments}
              defaultAuthorName={userAccount?.displayName ?? ''}
              onToggleLike={engagement.toggleLike}
              onToggleSave={engagement.toggleSave}
              onToggleSubscribe={engagement.toggleSubscribe}
              onToggleCommentLike={engagement.toggleCommentLike}
              onAddComment={engagement.addComment}
              onSelectVideo={(videoId) => navigatePath(getPublicPath('watch', videoId))}
              onSelectShort={(shortId) => navigatePath(getPublicPath('shorts', shortId))}
              onBack={() => navigatePath('/explore')}
              onRecordView={handleRecordView}
              onSupportCreator={handleSupportCreator}
            />
          );
        })()}

        {activePublicRoute === 'shorts' && (
          <ShortsFeedView
            lang={lang}
            shorts={SEED_SHORTS}
            activeShortId={activeMediaId}
            videos={videos}
            likedIds={engagement.likedIds}
            savedIds={engagement.savedIds}
            likedCommentIds={engagement.likedCommentIds}
            subscribedCreatorUids={engagement.subscribedCreatorUids}
            comments={engagement.comments}
            defaultAuthorName={userAccount?.displayName ?? ''}
            onSelectShort={(shortId) => navigatePath(getPublicPath('shorts', shortId))}
            onOpenFullVideo={(videoId) => navigatePath(getPublicPath('watch', videoId))}
            onToggleLike={engagement.toggleLike}
            onToggleSave={engagement.toggleSave}
            onToggleSubscribe={engagement.toggleSubscribe}
            onToggleCommentLike={engagement.toggleCommentLike}
            onAddComment={engagement.addComment}
            onSupportCreator={handleSupportCreator}
          />
        )}



        {activePublicRoute === 'music' && (
          <MusicServicesView
            lang={lang}
            currentName={userAccount?.displayName ?? 'Shilpo Acoustic Collective'}
            musicReleases={musicReleases}
            onCreateMusicRelease={handleCreateMusicRelease}
          />
        )}

        {activePublicRoute === 'copyright' && (
          <CopyrightRightsView
            lang={lang}
            rightsReferences={rightsReferences}
            onRegisterRightsReference={handleRegisterRightsReference}
            onCheckRightsHash={handleCheckRightsHash}
          />
        )}

        {activePublicRoute === 'domains' && (
          <DomainServicesView
            lang={lang}
            domains={domains}
            dnsRecords={dnsRecords}
            onRegisterSandboxDomain={handleRegisterSandboxDomain}
            onUpdateDomain={handleUpdateDomain}
            onAddDnsRecord={handleAddDnsRecord}
            onDeleteDnsRecord={handleDeleteDnsRecord}
          />
        )}

        {activePublicRoute === 'account' && (
          <PublicAccountView
            lang={lang}
            firebaseUser={firebaseUser}
            userAccount={userAccount}
            ledgerEntries={ledgerEntries}
            onSignIn={async () => {
              await handleAuthClick();
            }}
            onSignOut={async () => {
              await handleAuthClick();
            }}
          />
        )}
      </main>

      {/* Quiet Public Footer (zero CEO/Admin or dev links) */}
      <footer className="bg-white border-t border-slate-100 mt-10">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-7 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <p className="font-medium">
            © {new Date().getFullYear()} NEXORA.TUBE · {lang === 'bn' ? 'বাংলাদেশে নির্মিত' : 'Built in Bangladesh'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => navigatePath('/about')} className="hover:text-[#0F1E36] cursor-pointer">
              {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About'}
            </button>
            <button type="button" onClick={() => navigatePath('/terms')} className="hover:text-[#0F1E36] cursor-pointer">
              {lang === 'bn' ? 'শর্তাবলি' : 'Terms'}
            </button>
            <button type="button" onClick={() => navigatePath('/privacy')} className="hover:text-[#0F1E36] cursor-pointer">
              {lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}
            </button>
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
              className="font-semibold text-[#9A7426] hover:text-[#0F1E36] cursor-pointer"
            >
              {t.langToggle}
            </button>
          </div>
        </div>
      </footer>

      {signInModalElement}
      {createChannelModalElement}
    </AppShell>
  );
}
