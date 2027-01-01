import { onAuthStateChanged, type User } from 'firebase/auth';
import { ChevronDown } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CeoDashboardView } from './components/CeoDashboardView';
import { CopyrightRightsView } from './components/CopyrightRightsView';
import { CreatorStudioView } from './components/CreatorStudioView';
import { DomainServicesView } from './components/DomainServicesView';
import { MusicServicesView } from './components/MusicServicesView';
import { VideoPlatformView } from './components/VideoPlatformView';
import { validateDnsRecordInput } from './core/domains';
import { getCopy } from './core/i18n';
import { calculateRevenueSplit } from './core/ledger';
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
import { auth, logOut, signInWithGoogle } from './lib/firebase';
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

type ActiveTab = 'tube' | 'creator' | 'music' | 'copyright' | 'domains' | 'admin' | 'ceo';

function makeSafeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('nexora_lang') : null;
    return saved === 'bn' ? 'bn' : 'en';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('tube');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [videos, setVideos] = useState<VideoAsset[]>(SEED_VIDEOS);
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
          const [remoteVideos, remoteDomains] = await Promise.all([
            fetchPublishedVideos(),
            fetchUserDomains(user.uid, isAdminUser),
          ]);
          if (remoteVideos.length > 0) {
            setVideos((prev) => {
              const map = new Map(prev.map((v) => [v.id, v]));
              for (const rv of remoteVideos) map.set(rv.id, rv);
              return Array.from(map.values());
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
    setAuthError(null);
    try {
      if (firebaseUser) {
        await logOut();
      } else {
        await signInWithGoogle();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    }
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
    const uid = firebaseUser?.uid ?? 'creator_nexora_media';
    const creatorName = userAccount?.displayName ?? 'Dhaka Media Lab';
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
      streamUrl: payload.streamUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      status: 'published',
      validViews: 0,
      flaggedViews: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setVideos((prev) => [video, ...prev]);

    if (firebaseUser) {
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
    }
    appendLocalAndRemoteAudit('VIDEO_PUBLISHED', 'video', video.id, `Published "${video.title}"`);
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

  async function handleCheckVastReadiness(payload: { videoId: string; adFormat: AdFormat; vastTagUrl?: string }) {
    try {
      const res = await fetch('/api/ads/vast-readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data.error || 'VAST readiness check failed.' };
      }
      return { ok: true, message: `${data.mode}: ${data.honestNotice}` };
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

  const primaryNavItems = [
    ['tube', t.navExplore],
    ['creator', t.navCreator],
    ['music', t.navMusic],
    ['copyright', t.navCopyright],
  ] as const;

  const secondaryNavItems = [
    ['domains', t.navDomains],
    ['admin', t.navAdmin],
    ['ceo', t.navCeo],
  ] as const;

  const allNavItems = [...primaryNavItems, ...secondaryNavItems] as const;
  const isSecondaryActive = secondaryNavItems.some(([key]) => key === activeTab);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      {/* Reference Screenshot Header Contract: NEXORA.TUBE left, Explore/Creator Studio/Music/Copyright + Sign in right */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-40">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('tube');
              setMoreMenuOpen(false);
            }}
            className="text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer flex items-baseline"
          >
            <span className="text-[#0F1E36]">{t.brandPrefix}</span>
            <span className="text-[#C89F45]">{t.brandSuffix}</span>
          </button>

          {/* Zone 2 & 3: Right-aligned Primary Nav + Subtle Services Menu + Sign in */}
          <div className="flex items-center gap-6 shrink-0">
            <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium" aria-label="Primary">
              {primaryNavItems.map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    setActiveTab(tabKey);
                    setMoreMenuOpen(false);
                  }}
                  className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === tabKey
                      ? 'text-[#0F1E36] font-semibold'
                      : 'text-slate-600 hover:text-[#0F1E36]'
                  }`}
                >
                  {label}
                </button>
              ))}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  aria-expanded={moreMenuOpen}
                  className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSecondaryActive
                      ? 'text-[#0F1E36] font-semibold'
                      : 'text-slate-600 hover:text-[#0F1E36]'
                  }`}
                >
                  <span>{lang === 'bn' ? 'আরও' : 'More'}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {moreMenuOpen && (
                  <div className="absolute right-0 mt-2.5 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50">
                    {secondaryNavItems.map(([tabKey, label]) => (
                      <button
                        key={tabKey}
                        type="button"
                        onClick={() => {
                          setActiveTab(tabKey);
                          setMoreMenuOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          activeTab === tabKey
                            ? 'bg-[#FAF6EC] text-[#0F1E36] font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    <div className="border-t border-slate-100 my-1" />
                    <button
                      type="button"
                      onClick={() => {
                        setLang((prev) => (prev === 'en' ? 'bn' : 'en'));
                        setMoreMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#9A7426] hover:bg-slate-50 cursor-pointer"
                    >
                      {lang === 'en' ? 'বাংলা ভাষায় দেখুন' : 'Switch to English'}
                    </button>
                    <a
                      href="/api/platform/export-zip"
                      download="nexora-platform-v4.zip"
                      onClick={() => setMoreMenuOpen(false)}
                      className="block w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {lang === 'en' ? 'Download Project ZIP' : 'প্রজেক্ট ZIP ডাউনলোড'}
                    </a>
                  </div>
                )}
              </div>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
                className="lg:hidden px-2.5 py-1.5 text-xs font-semibold bg-white text-[#0F1E36] border border-slate-200 rounded-md hover:bg-[#FAF6EC] whitespace-nowrap cursor-pointer"
              >
                {t.langToggle}
              </button>
              <button
                type="button"
                onClick={() => void handleAuthClick()}
                className="px-4 py-2 text-xs font-semibold bg-[#0F1E36] text-white rounded-lg hover:bg-[#183056] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {firebaseUser ? t.signOut : t.signIn}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav (only rendered on <lg screens) */}
        <div className="lg:hidden border-t border-slate-100 bg-white">
          <div className="px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {allNavItems.map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tabKey ? 'bg-[#0F1E36] text-white' : 'bg-slate-50 border border-slate-200 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {authError && (
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6 pt-4 w-full">
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{authError}</p>
        </div>
      )}

      {authReady && firebaseUser && activeTab !== 'tube' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 w-full flex justify-end">
          <span className="text-xs text-slate-500">
            {userAccount?.displayName || firebaseUser.email} · {userAccount?.role ?? 'creator'}
          </span>
        </div>
      )}

      {/* Main Content (Homepage uses centered screenshot proportions; operational dashboards expand cleanly) */}
      <main
        className={`flex-1 w-full mx-auto px-4 sm:px-6 pt-8 pb-12 ${
          activeTab === 'tube' ? 'max-w-[1040px]' : 'max-w-7xl'
        }`}
      >
        {activeTab === 'tube' && (
          <VideoPlatformView
            lang={lang}
            videos={videos}
            adPlacements={adPlacements}
            gamConfigured={gamConfigured}
            onRecordView={handleRecordView}
            onSupportCreator={handleSupportCreator}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'creator' && (
          <CreatorStudioView
            lang={lang}
            currentUid={firebaseUser?.uid ?? 'demo_creator'}
            currentName={userAccount?.displayName ?? 'Dhaka Media Lab'}
            videos={videos}
            ledgerEntries={ledgerEntries}
            kycProfiles={kycProfiles}
            payoutRequests={payoutRequests}
            adPlacements={adPlacements}
            gamConfigured={gamConfigured}
            onPublishVideo={handlePublishVideo}
            onSubmitKyc={handleSubmitKyc}
            onRequestPayout={handleRequestPayout}
            onSaveAdPlacement={handleSaveAdPlacement}
            onCheckVastReadiness={handleCheckVastReadiness}
          />
        )}

        {activeTab === 'music' && (
          <MusicServicesView
            lang={lang}
            currentName={userAccount?.displayName ?? 'Shilpo Acoustic Collective'}
            musicReleases={musicReleases}
            onCreateMusicRelease={handleCreateMusicRelease}
          />
        )}

        {activeTab === 'copyright' && (
          <CopyrightRightsView
            lang={lang}
            rightsReferences={rightsReferences}
            onRegisterRightsReference={handleRegisterRightsReference}
            onCheckRightsHash={handleCheckRightsHash}
          />
        )}

        {activeTab === 'domains' && (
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

        {activeTab === 'admin' && (
          <AdminDashboardView
            lang={lang}
            viewEvents={viewEvents}
            kycProfiles={kycProfiles}
            payoutRequests={payoutRequests}
            providers={providers}
            managedUsers={managedUsers}
            musicReleases={musicReleases}
            rightsReferences={rightsReferences}
            onReviewFraud={handleReviewFraud}
            onReviewKyc={handleReviewKyc}
            onReviewPayout={handleReviewPayout}
            onUpdateUserStatus={handleUpdateUserStatus}
          />
        )}

        {activeTab === 'ceo' && (
          <CeoDashboardView
            lang={lang}
            videos={videos}
            viewEvents={viewEvents}
            ledgerEntries={ledgerEntries}
            domains={domains}
            auditLogs={auditLogs}
            providers={providers}
            onDownloadJsonBackup={handleDownloadJsonBackup}
          />
        )}
      </main>

      {/* Quiet Centered Reference Footer */}
      <footer className="bg-white border-t border-slate-100 mt-10">
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 text-center space-y-3">
          <p className="text-[11px] font-medium tracking-[0.06em] uppercase text-slate-500">
            {lang === 'bn'
              ? 'NEXORA.TUBE · আপনার বিশ্ব। আপনার কন্টেন্ট। · বাংলাদেশে নির্মিত'
              : 'NEXORA.TUBE · YOUR WORLD. YOUR CONTENT. · BUILT IN BANGLADESH'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
            <button type="button" onClick={() => setActiveTab('domains')} className="hover:text-[#0F1E36] cursor-pointer">
              {t.navDomains}
            </button>
            <button type="button" onClick={() => setActiveTab('admin')} className="hover:text-[#0F1E36] cursor-pointer">
              {t.navAdmin}
            </button>
            <button type="button" onClick={() => setActiveTab('ceo')} className="hover:text-[#0F1E36] cursor-pointer">
              {t.navCeo}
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
    </div>
  );
}
