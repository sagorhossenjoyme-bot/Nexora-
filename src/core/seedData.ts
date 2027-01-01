import type {
  AuditLog,
  DnsRecord,
  DomainRegistration,
  KycProfile,
  LedgerEntry,
  PayoutRequest,
  ProviderReadiness,
  ShortVideo,
  VideoAsset,
  VideoComment,
  ViewEvent,
} from './types';

export const SEED_VIDEOS: VideoAsset[] = [];

export const SEED_VIEW_EVENTS: ViewEvent[] = [
  {
    id: 'view_evt_01',
    videoId: 'vid_dhaka_broadcast_01',
    creatorUid: 'creator_nexora_media',
    viewerUid: 'viewer_sample_01',
    watchSeconds: 185,
    ipHmac: 'hmac_a92c11f8b4',
    uaHash: 'ua_4f2d8a19c0',
    riskScore: 0,
    riskReason: '',
    fraudStatus: 'clean',
    reviewedBy: '',
    createdAt: '2026-12-29T11:20:00.000Z',
    updatedAt: '2026-12-29T11:20:00.000Z',
  },
  {
    id: 'view_evt_02',
    videoId: 'vid_acoustic_session_03',
    creatorUid: 'creator_shilpo_sound',
    viewerUid: 'viewer_sample_02',
    watchSeconds: 6,
    ipHmac: 'hmac_ff0318a912',
    uaHash: 'ua_99b1e23c44',
    riskScore: 85,
    riskReason: 'watch_under_15s, same_ip_hourly_velocity_exceeded',
    fraudStatus: 'flagged_review',
    reviewedBy: '',
    createdAt: '2026-12-29T12:05:00.000Z',
    updatedAt: '2026-12-29T12:05:00.000Z',
  },
];

export const SEED_LEDGER_ENTRIES: LedgerEntry[] = [
  {
    id: 'led_01',
    creatorUid: 'creator_nexora_media',
    entryType: 'viewer_tip',
    grossBdt: 1500,
    platformFeeBdt: 150,
    netCreatorBdt: 1350,
    currency: 'BDT',
    status: 'available',
    referenceId: 'vid_dhaka_broadcast_01',
    note: 'Verified viewer support batch (Sandbox reference)',
    createdAt: '2026-12-27T10:15:00.000Z',
  },
  {
    id: 'led_02',
    creatorUid: 'creator_nexora_media',
    entryType: 'view_allocation',
    grossBdt: 2400,
    platformFeeBdt: 720,
    netCreatorBdt: 1680,
    currency: 'BDT',
    status: 'available',
    referenceId: 'batch_2026_12_w4',
    note: 'Clean view allocation (flagged views excluded)',
    createdAt: '2026-12-28T18:00:00.000Z',
  },
  {
    id: 'led_03',
    creatorUid: 'creator_shilpo_sound',
    entryType: 'channel_pass',
    grossBdt: 800,
    platformFeeBdt: 120,
    netCreatorBdt: 680,
    currency: 'BDT',
    status: 'pending_settlement',
    referenceId: 'vid_acoustic_session_03',
    note: 'Channel pass pending settlement review',
    createdAt: '2026-12-29T07:30:00.000Z',
  },
];

export const SEED_KYC_PROFILES: KycProfile[] = [
  {
    id: 'kyc_nexora_media',
    creatorUid: 'creator_nexora_media',
    legalEntityType: 'proprietorship',
    businessName: 'Dhaka Media Lab',
    countryCode: 'BD',
    payoutChannel: 'bkash_manual',
    maskedReference: 'bKash-Merchant ***814',
    complianceAck: true,
    status: 'pending',
    reviewerNote: '',
    reviewedBy: '',
    createdAt: '2026-12-28T09:00:00.000Z',
    updatedAt: '2026-12-28T09:00:00.000Z',
  },
];

export const SEED_PAYOUT_REQUESTS: PayoutRequest[] = [
  {
    id: 'pay_req_01',
    creatorUid: 'creator_nexora_media',
    amountBdt: 1200,
    channel: 'bkash_manual',
    maskedAccountRef: 'bKash ***814',
    status: 'pending_review',
    reviewerNote: 'Awaiting manual finance batch verification',
    reviewedBy: '',
    createdAt: '2026-12-29T09:45:00.000Z',
    updatedAt: '2026-12-29T09:45:00.000Z',
  },
];

export const SEED_DOMAINS: DomainRegistration[] = [
  {
    id: 'dom_nexorabd_com',
    ownerUid: 'creator_nexora_media',
    domainName: 'nexorabd.com',
    tld: '.com',
    registrarAdapter: 'resellerclub_adapter',
    registrationMode: 'sandbox_quote',
    years: 1,
    annualPriceBdt: 1650,
    autoRenew: true,
    eppLocked: true,
    sslStatus: 'issued_sandbox',
    btclDocType: 'not_required',
    expiresAt: '2027-12-29T00:00:00.000Z',
    createdAt: '2026-12-20T08:00:00.000Z',
    updatedAt: '2026-12-29T08:00:00.000Z',
  },
  {
    id: 'dom_dhakastudio_com_bd',
    ownerUid: 'creator_nexora_media',
    domainName: 'dhakastudio.com.bd',
    tld: '.com.bd',
    registrarAdapter: 'btcl_bd_manual',
    registrationMode: 'pending_registrar_provisioning',
    years: 2,
    annualPriceBdt: 1100,
    autoRenew: true,
    eppLocked: true,
    sslStatus: 'pending_validation',
    btclDocType: 'trade_license_ready',
    expiresAt: '2028-12-20T00:00:00.000Z',
    createdAt: '2026-12-21T10:00:00.000Z',
    updatedAt: '2026-12-28T10:00:00.000Z',
  },
];

export const SEED_DNS_RECORDS: DnsRecord[] = [
  {
    id: 'dns_a_root',
    domainId: 'dom_nexorabd_com',
    ownerUid: 'creator_nexora_media',
    recordType: 'A',
    host: '@',
    value: '103.145.12.40',
    ttl: 3600,
    priority: 0,
    createdAt: '2026-12-20T08:05:00.000Z',
    updatedAt: '2026-12-20T08:05:00.000Z',
  },
  {
    id: 'dns_cname_www',
    domainId: 'dom_nexorabd_com',
    ownerUid: 'creator_nexora_media',
    recordType: 'CNAME',
    host: 'www',
    value: 'nexorabd.com.',
    ttl: 3600,
    priority: 0,
    createdAt: '2026-12-20T08:06:00.000Z',
    updatedAt: '2026-12-20T08:06:00.000Z',
  },
  {
    id: 'dns_txt_spf',
    domainId: 'dom_nexorabd_com',
    ownerUid: 'creator_nexora_media',
    recordType: 'TXT',
    host: '@',
    value: 'v=spf1 include:_spf.nexora.domains ~all',
    ttl: 3600,
    priority: 0,
    createdAt: '2026-12-20T08:07:00.000Z',
    updatedAt: '2026-12-20T08:07:00.000Z',
  },
];

export const SEED_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'aud_01',
    actorUid: 'system_bootstrap',
    actorRole: 'ceo',
    action: 'PLATFORM_FOUNDATION_INITIALIZED',
    targetType: 'platform',
    targetId: 'nexora_v3',
    summary: 'Initialized NEXORA.TUBE and NEXORA DOMAIN SERVICES sandbox foundation with Firebase & PostgreSQL blueprint.',
    createdAt: '2026-12-29T06:00:00.000Z',
  },
];

export const DEFAULT_PROVIDER_READINESS: ProviderReadiness[] = [
  {
    id: 'prov_sslcommerz',
    area: 'Viewer Checkout / Collections',
    provider: 'SSLCOMMERZ',
    configured: false,
    mode: 'credentials_missing',
    honestStatus: 'Integration-ready adapter; no live store credentials configured.',
    missingRequirements: ['Merchant onboarding', 'Store ID & Store Password', 'Sandbox UAT & IPN validation'],
  },
  {
    id: 'prov_bkash',
    area: 'Creator Payouts / Checkout',
    provider: 'bKash Merchant & Payout API',
    configured: false,
    mode: 'credentials_missing',
    honestStatus: 'Manual review workflow only; bKash API credentials not connected.',
    missingRequirements: ['bKash Merchant Integration Portal approval', 'App Key & Secret', 'Sandbox UAT'],
  },
  {
    id: 'prov_nagad_bank',
    area: 'Nagad / Rocket / Bank Payouts',
    provider: 'Bangladesh Bank / MFS Partners',
    configured: false,
    mode: 'manual_workflow',
    honestStatus: 'Manual finance batch review only; no automated disbursement API.',
    missingRequirements: ['Acquirer disbursement agreement', 'Reconciliation & tax withholding schedule'],
  },
  {
    id: 'prov_gam',
    area: 'Video Advertising',
    provider: 'Google Ad Manager / IMA',
    configured: false,
    mode: 'credentials_missing',
    honestStatus: 'Readiness flag only; no live video ads are served.',
    missingRequirements: ['Approved GAM publisher account', 'VAST/IMA ad tag', 'Invalid-traffic reporting'],
  },
  {
    id: 'prov_registrar',
    area: 'Domain Registration',
    provider: 'ResellerClub / Namecheap / BTCL .bd',
    configured: false,
    mode: 'credentials_missing',
    honestStatus: 'Real RDAP availability lookup active; registrations create sandbox quotes only.',
    missingRequirements: ['Reseller API credentials & deposit', 'BTCL partner/registrant NID & Trade License flow'],
  },
];

export const SEED_MUSIC_RELEASES = [
  {
    id: 'mus_padma_01',
    creatorUid: 'creator_shilpo_sound',
    artistName: 'Shilpo Acoustic Collective',
    title: 'Padma Evening (Master Draft)',
    titleBn: 'পদ্মা সন্ধ্যা (মাস্টার ড্রাফট)',
    genre: 'Bengali Acoustic',
    rightsConfirmed: true,
    distributionStatus: 'draft_local' as const,
    createdAt: '2026-12-26T10:00:00.000Z',
    updatedAt: '2026-12-28T10:00:00.000Z',
  },
];

export const SEED_RIGHTS_REFERENCES = [
  {
    id: 'rgt_padma_master',
    creatorUid: 'creator_shilpo_sound',
    title: 'Padma Evening — Original Stereo Master',
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    mediaType: 'audio' as const,
    rightsConfirmed: true,
    createdAt: '2026-12-26T10:05:00.000Z',
  },
];

export const SEED_AD_PLACEMENTS = [
  {
    id: 'ad_slot_01',
    videoId: 'vid_dhaka_broadcast_01',
    creatorUid: 'creator_nexora_media',
    adFormat: 'pre_roll' as const,
    gamTagConfigured: false,
    status: 'integration_ready' as const,
    createdAt: '2026-12-28T12:00:00.000Z',
    updatedAt: '2026-12-28T12:00:00.000Z',
  },
];

export const SEED_MANAGED_USERS = [
  {
    uid: 'creator_nexora_media',
    displayName: 'Dhaka Media Lab',
    role: 'creator' as const,
    accountStatus: 'active' as const,
    preferredLang: 'bn' as const,
    createdAt: '2026-12-20T09:00:00.000Z',
    updatedAt: '2026-12-28T09:00:00.000Z',
  },
  {
    uid: 'creator_shilpo_sound',
    displayName: 'Shilpo Acoustic Collective',
    role: 'creator' as const,
    accountStatus: 'active' as const,
    preferredLang: 'bn' as const,
    createdAt: '2026-12-22T11:00:00.000Z',
    updatedAt: '2026-12-28T11:00:00.000Z',
  },
];

export const SEED_SHORTS: ShortVideo[] = [];

export const SEED_VIDEO_COMMENTS: VideoComment[] = [];

