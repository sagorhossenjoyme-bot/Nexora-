export type Lang = 'en' | 'bn';

export type UserRole = 'viewer' | 'creator' | 'admin' | 'ceo';
export type AccountStatus = 'active' | 'suspended' | 'banned';

export interface UserAccount {
  uid: string;
  displayName: string;
  role: UserRole;
  accountStatus: AccountStatus;
  preferredLang: Lang;
  createdAt: string;
  updatedAt: string;
}

export type VideoCategory = 'tech' | 'music' | 'education' | 'documentary' | 'business';
export type VideoStatus = 'published' | 'draft' | 'flagged';

export interface VideoAsset {
  id: string;
  creatorUid: string;
  creatorName: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  category: VideoCategory;
  thumbnailUrl: string;
  streamUrl: string;
  durationSec: number;
  priceBdt: number;
  status: VideoStatus;
  validViews: number;
  flaggedViews: number;
  createdAt: string;
  updatedAt: string;
}

export type FraudStatus = 'clean' | 'flagged_review' | 'confirmed_fraud' | 'cleared';

export interface ViewEvent {
  id: string;
  videoId: string;
  creatorUid: string;
  viewerUid: string;
  watchSeconds: number;
  ipHmac: string;
  uaHash: string;
  riskScore: number;
  riskReason: string;
  fraudStatus: FraudStatus;
  reviewedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type LedgerEntryType =
  | 'view_allocation'
  | 'viewer_tip'
  | 'channel_pass'
  | 'payout_debit'
  | 'tax_advisory';

export type LedgerStatus = 'pending_settlement' | 'available' | 'paid' | 'held';

export interface LedgerEntry {
  id: string;
  creatorUid: string;
  entryType: LedgerEntryType;
  grossBdt: number;
  platformFeeBdt: number;
  netCreatorBdt: number;
  currency: 'BDT';
  status: LedgerStatus;
  referenceId: string;
  note: string;
  createdAt: string;
}

export type PayoutChannel = 'bkash_manual' | 'nagad_manual' | 'bank_manual';
export type LegalEntityType = 'individual' | 'proprietorship' | 'ltd';
export type KycStatus = 'pending' | 'approved' | 'rejected';

export interface KycProfile {
  id: string;
  creatorUid: string;
  legalEntityType: LegalEntityType;
  businessName: string;
  countryCode: string;
  payoutChannel: PayoutChannel;
  maskedReference: string;
  complianceAck: boolean;
  status: KycStatus;
  reviewerNote: string;
  reviewedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PayoutStatus = 'pending_review' | 'approved_manual_batch' | 'settled' | 'rejected';

export interface PayoutRequest {
  id: string;
  creatorUid: string;
  amountBdt: number;
  channel: PayoutChannel;
  maskedAccountRef: string;
  status: PayoutStatus;
  reviewerNote: string;
  reviewedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type RegistrarAdapter = 'resellerclub_adapter' | 'namecheap_adapter' | 'btcl_bd_manual';
export type RegistrationMode = 'sandbox_quote' | 'pending_registrar_provisioning' | 'active_sandbox';
export type SslStatus = 'pending_validation' | 'issued_sandbox' | 'active_acme';
export type BtclDocType = 'not_required' | 'nid_ready' | 'trade_license_ready' | 'tin_ready';

export interface DomainRegistration {
  id: string;
  ownerUid: string;
  domainName: string;
  tld: string;
  registrarAdapter: RegistrarAdapter;
  registrationMode: RegistrationMode;
  years: number;
  annualPriceBdt: number;
  autoRenew: boolean;
  eppLocked: boolean;
  sslStatus: SslStatus;
  btclDocType: BtclDocType;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export type DnsRecordType = 'A' | 'AAAA' | 'CNAME' | 'MX' | 'TXT' | 'NS' | 'SRV';

export interface DnsRecord {
  id: string;
  domainId: string;
  ownerUid: string;
  recordType: DnsRecordType;
  host: string;
  value: string;
  ttl: number;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface ProviderReadiness {
  id: string;
  area: string;
  provider: string;
  configured: boolean;
  mode: 'credentials_missing' | 'sandbox_ready' | 'manual_workflow';
  honestStatus: string;
  missingRequirements: string[];
}

export interface MusicRelease {
  id: string;
  creatorUid: string;
  artistName: string;
  title: string;
  titleBn: string;
  genre: string;
  rightsConfirmed: boolean;
  distributionStatus: 'draft_local' | 'pending_partner_onboarding';
  createdAt: string;
  updatedAt: string;
}

export interface RightsReference {
  id: string;
  creatorUid: string;
  title: string;
  sha256: string;
  mediaType: 'audio' | 'video';
  rightsConfirmed: boolean;
  createdAt: string;
}

export type AdFormat = 'pre_roll' | 'mid_roll' | 'sponsor_card';

export interface AdPlacement {
  id: string;
  videoId: string;
  creatorUid: string;
  adFormat: AdFormat;
  gamTagConfigured: boolean;
  status: 'integration_ready' | 'paused';
  createdAt: string;
  updatedAt: string;
}
