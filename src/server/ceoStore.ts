import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import {
  SEED_AUDIT_LOGS,
  SEED_KYC_PROFILES,
  SEED_LEDGER_ENTRIES,
  SEED_MANAGED_USERS,
  SEED_PAYOUT_REQUESTS,
  SEED_RIGHTS_REFERENCES,
  SEED_VIDEOS,
  SEED_VIEW_EVENTS,
} from '../core/seedData.ts';
import type {
  AccountStatus,
  AdminPermissionRecord,
  AdminPermissionScope,
  AuditLog,
  CeoCopyrightCaseCompat,
} from './ceoStoreTypes.ts';
import type {
  CeoManagedCreator,
  CeoSessionInfo,
  ChannelAdTagStatus,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  CopyrightCaseRecord,
  CopyrightCaseStatus,
  KycProfile,
  KycStatus,
  LedgerEntry,
  PayoutRequest,
  PayoutStatus,
  PlatformSettings,
  RightsReference,
  UserAccount,
} from '../core/types.ts';
import { buildOtpauthUri, generateTotpSecret, verifyTotpCode } from './totp.ts';

const DEFAULT_CEO_EMAIL = 'sagorhossenjoy.me@gmail.com';
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const PENDING_2FA_TTL_MS = 5 * 60 * 1000; // 5 minutes
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

interface CeoCredentialState {
  email: string;
  displayName: string;
  passwordHash: string;
  totpSecret: string;
  confirmed: boolean;
  source: 'claimed' | 'env';
  createdAt: string;
}

interface PendingChallenge {
  id: string;
  email: string;
  purpose: 'login_2fa' | 'confirm_setup';
  candidateEmail?: string;
  candidateDisplayName?: string;
  candidatePasswordHash?: string;
  candidateTotpSecret?: string;
  expiresAtMs: number;
}

interface ActiveCeoSession {
  tokenId: string;
  info: CeoSessionInfo;
  expiresAtMs: number;
}

function getSessionSigningKey(): string {
  return process.env.CEO_SESSION_SECRET?.trim() || EPHEMERAL_SESSION_SECRET;
}

function getConfiguredCeoEmail(): string {
  return (process.env.CEO_EMAIL?.trim() || DEFAULT_CEO_EMAIL).toLowerCase();
}

function signTokenPayload(payload: string): string {
  const sig = crypto.createHmac('sha256', getSessionSigningKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', getSessionSigningKey()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  return payload;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

export class CeoStore {
  private credential: CeoCredentialState | null = null;
  private envTotpOverride: string | null = null;
  private pendingChallenges = new Map<string, PendingChallenge>();
  private activeSessions = new Map<string, ActiveCeoSession>();

  private users: UserAccount[] = SEED_MANAGED_USERS.map((u) => ({ ...u }));
  private creators: CeoManagedCreator[] = [
    {
      uid: 'creator_nexora_media',
      channelName: 'Dhaka Media Lab',
      email: 'dhakamedia@nexora.example',
      kycStatus: 'pending',
      monetizationEnabled: true,
      strikes: 0,
      totalViews: 2400,
      earnedBdt: 3030,
      status: 'active',
      updatedAt: '2026-12-29T09:00:00.000Z',
    },
    {
      uid: 'creator_shilpo_sound',
      channelName: 'Shilpo Acoustic Collective',
      email: 'shilpo@nexora.example',
      kycStatus: 'approved',
      monetizationEnabled: true,
      strikes: 0,
      totalViews: 2150,
      earnedBdt: 680,
      status: 'active',
      updatedAt: '2026-12-29T09:15:00.000Z',
    },
    {
      uid: 'creator_tariq_eng',
      channelName: 'Tariq Systems Engineering',
      email: 'tariq@nexora.example',
      kycStatus: 'approved',
      monetizationEnabled: true,
      strikes: 0,
      totalViews: 1500,
      earnedBdt: 0,
      status: 'active',
      updatedAt: '2026-12-29T09:30:00.000Z',
    },
  ];
  private ledgerEntries: LedgerEntry[] = SEED_LEDGER_ENTRIES.map((e) => ({ ...e }));
  private kycProfiles: KycProfile[] = SEED_KYC_PROFILES.map((k) => ({ ...k }));
  private payoutRequests: PayoutRequest[] = SEED_PAYOUT_REQUESTS.map((p) => ({ ...p }));
  private rightsReferences: RightsReference[] = SEED_RIGHTS_REFERENCES.map((r) => ({ ...r }));
  private copyrightCases: CopyrightCaseRecord[] = [
    {
      id: 'cpy_01',
      videoId: 'vid_acoustic_session_03',
      title: 'Padma Evening — Audio Sync Review',
      claimant: 'Independent Artist Rights Check',
      reason: 'Pre-distribution exact-file SHA-256 verification requested before external DSP onboarding.',
      sha256Prefix: 'e3b0c44298fc',
      status: 'open_review',
      reviewerNote: 'Awaiting CEO/Legal confirmation.',
      createdAt: '2026-12-28T11:00:00.000Z',
      updatedAt: '2026-12-28T11:00:00.000Z',
    },
  ];
  private complaints: ComplaintRecord[] = [
    {
      id: 'cmp_01',
      reporterName: 'Tariq Systems',
      reporterEmail: 'tariq@nexora.example',
      category: 'monetization',
      subject: 'Pending settlement timeframe inquiry',
      details: 'Requesting confirmation on manual bKash settlement window for channel pass revenue.',
      targetRef: 'led_03',
      status: 'open',
      reviewerNote: '',
      reviewedBy: '',
      createdAt: '2026-12-29T08:30:00.000Z',
      updatedAt: '2026-12-29T08:30:00.000Z',
    },
    {
      id: 'cmp_02',
      reporterName: 'Dhaka Indie Film',
      reporterEmail: 'indie@nexora.example',
      category: 'appeal',
      subject: 'Appeal on flagged short-view hold',
      details: 'Our audience watched previews under 15s during launch announcement; requesting human review.',
      targetRef: 'view_evt_02',
      status: 'investigating',
      reviewerNote: 'Queued for manual signal review.',
      reviewedBy: '',
      createdAt: '2026-12-29T10:15:00.000Z',
      updatedAt: '2026-12-29T10:15:00.000Z',
    },
  ];
  private admins: AdminPermissionRecord[] = [
    {
      id: 'adm_01',
      email: 'ops.lead@nexora.example',
      displayName: 'Operations Lead (Sample)',
      title: 'Content & Compliance Moderator',
      permissions: ['moderation', 'copyright', 'support'],
      status: 'active',
      assignedBy: DEFAULT_CEO_EMAIL,
      createdAt: '2026-12-25T10:00:00.000Z',
      updatedAt: '2026-12-25T10:00:00.000Z',
    },
  ];
  private settings: PlatformSettings = {
    platformName: 'NEXORA.TUBE',
    publicDomain: 'https://nexora.tube',
    ceoPortalPath: '/ceo',
    maintenanceMode: false,
    allowNewRegistrations: true,
    requireCeoTwoFactor: true,
    enablePublicMonetization: true,
    allowCreatorCustomAdTags: true,
    primaryMerchantProvider: 'google_merchant',
    tipPlatformFeePct: 10,
    channelPassFeePct: 15,
    minPayoutBdt: 500,
    maxUploadMb: 250,
    updatedBy: 'system_bootstrap',
    updatedAt: '2026-12-29T06:00:00.000Z',
  };
  private auditLogs: AuditLog[] = [
    ...SEED_AUDIT_LOGS.map((l) => ({ ...l })),
    {
      id: 'aud_v5_boot',
      actorUid: 'system_bootstrap',
      actorRole: 'ceo',
      action: 'V5_ARCHITECTURE_SEPARATED',
      targetType: 'platform',
      targetId: 'nexora_v5',
      summary: 'Separated NEXORA.TUBE public platform (/) and private CEO Dashboard (/ceo) with mandatory 2FA TOTP gate.',
      createdAt: '2026-12-30T04:00:00.000Z',
    },
  ];

  // Add a viewer seed row so user management shows viewer + creator diversity
  constructor() {
    this.users.push({
      uid: 'viewer_dhaka_01',
      displayName: 'Farhana Rahman (Viewer)',
      role: 'viewer',
      accountStatus: 'active',
      preferredLang: 'bn',
      createdAt: '2026-12-24T12:00:00.000Z',
      updatedAt: '2026-12-29T12:00:00.000Z',
    });
  }

  private getEnvPasscode(): string {
    return process.env.CEO_PASSCODE?.trim() || '';
  }

  private getEnvTotpSecret(): string {
    return (process.env.CEO_TOTP_SECRET?.trim() || '').replace(/\s+/g, '').toUpperCase();
  }

  private appendAudit(actorEmail: string, action: string, targetType: string, targetId: string, summary: string) {
    this.auditLogs.unshift({
      id: makeId('aud'),
      actorUid: actorEmail,
      actorRole: 'ceo',
      action,
      targetType,
      targetId,
      summary,
      createdAt: new Date().toISOString(),
    });
    if (this.auditLogs.length > 200) {
      this.auditLogs.length = 200;
    }
  }

  private purgeExpired(): void {
    const now = Date.now();
    for (const [k, v] of this.pendingChallenges.entries()) {
      if (v.expiresAtMs <= now) this.pendingChallenges.delete(k);
    }
    for (const [k, v] of this.activeSessions.entries()) {
      if (v.expiresAtMs <= now) this.activeSessions.delete(k);
    }
  }

  getAuthStatus() {
    const envPasscodeSet = Boolean(this.getEnvPasscode());
    const envTotpSet = Boolean(this.getEnvTotpSecret());
    const hasClaimed = Boolean(this.credential?.confirmed);
    const configured = envPasscodeSet || hasClaimed;
    return {
      configured,
      setupRequired: !configured,
      mode: envPasscodeSet ? 'env_configured' : hasClaimed ? 'first_run_claimed' : 'awaiting_setup',
      ceoEmailHint: envPasscodeSet ? getConfiguredCeoEmail() : this.credential?.email || getConfiguredCeoEmail(),
      totpRequired: true,
      totpConfigured: envTotpSet || Boolean(this.envTotpOverride) || Boolean(this.credential?.totpSecret && this.credential.confirmed),
    };
  }

  async beginFirstRunSetup(input: { email: string; password: string; displayName?: string }) {
    this.purgeExpired();
    if (this.getEnvPasscode() || this.credential?.confirmed) {
      return { ok: false as const, status: 409, error: 'CEO account is already configured. Please sign in.' };
    }

    const email = input.email.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false as const, status: 400, error: 'Enter a valid CEO email address.' };
    }
    if (input.password.length < 8 || input.password.length > 128) {
      return { ok: false as const, status: 400, error: 'Password must be between 8 and 128 characters.' };
    }

    const displayName = (input.displayName || 'CEO Sagor').trim().slice(0, 80) || 'CEO Sagor';
    const passwordHash = await bcrypt.hash(input.password, 10);
    const totpSecret = this.getEnvTotpSecret() || generateTotpSecret();
    const challengeId = makeId('stp');

    this.pendingChallenges.set(challengeId, {
      id: challengeId,
      email,
      purpose: 'confirm_setup',
      candidateEmail: email,
      candidateDisplayName: displayName,
      candidatePasswordHash: passwordHash,
      candidateTotpSecret: totpSecret,
      expiresAtMs: Date.now() + PENDING_2FA_TTL_MS,
    });

    const pendingToken = signTokenPayload(Buffer.from(JSON.stringify({ id: challengeId, p: 'confirm_setup' })).toString('base64url'));
    const otpauthUri = buildOtpauthUri({ secret: totpSecret, accountEmail: email, issuer: 'NEXORA CEO Portal' });

    return {
      ok: true as const,
      pendingSetupToken: pendingToken,
      manualEntryKey: totpSecret,
      otpauthUri,
      email,
      displayName,
    };
  }

  confirmFirstRunSetup(input: { pendingSetupToken: string; totpCode: string }) {
    this.purgeExpired();
    if (this.getEnvPasscode() || this.credential?.confirmed) {
      return { ok: false as const, status: 409, error: 'CEO account is already configured.' };
    }

    const payload = verifySignedToken(input.pendingSetupToken);
    if (!payload) {
      return { ok: false as const, status: 401, error: 'Invalid or expired setup token.' };
    }

    let parsed: { id?: string; p?: string } = {};
    try {
      parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return { ok: false as const, status: 401, error: 'Malformed setup token.' };
    }

    const challenge = parsed.id ? this.pendingChallenges.get(parsed.id) : undefined;
    if (!challenge || challenge.purpose !== 'confirm_setup' || !challenge.candidateTotpSecret || !challenge.candidatePasswordHash || !challenge.candidateEmail) {
      return { ok: false as const, status: 401, error: 'Setup session expired. Please start again.' };
    }

    if (!verifyTotpCode(challenge.candidateTotpSecret, input.totpCode)) {
      return { ok: false as const, status: 401, error: 'Invalid 6-digit authenticator code. Check your clock and try again.' };
    }

    this.credential = {
      email: challenge.candidateEmail,
      displayName: challenge.candidateDisplayName || 'CEO Sagor',
      passwordHash: challenge.candidatePasswordHash,
      totpSecret: challenge.candidateTotpSecret,
      confirmed: true,
      source: 'claimed',
      createdAt: new Date().toISOString(),
    };
    this.pendingChallenges.delete(challenge.id);

    const session = this.issueCeoSession(this.credential.email, this.credential.displayName);
    this.appendAudit(this.credential.email, 'CEO_2FA_SETUP_COMPLETED', 'security', 'ceo_portal', 'Initial CEO credentials and RFC 6238 2FA enrollment completed.');

    return { ok: true as const, sessionToken: session.token, session: session.info };
  }

  async beginLogin(input: { email: string; password: string }) {
    this.purgeExpired();
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    const envPasscode = this.getEnvPasscode();
    const envTotp = this.getEnvTotpSecret();

    if (envPasscode) {
      const expectedEmail = getConfiguredCeoEmail();
      const emailOk = email === expectedEmail;
      const passBuf = Buffer.from(password, 'utf8');
      const expectedBuf = Buffer.from(envPasscode, 'utf8');
      const passOk = passBuf.length === expectedBuf.length && crypto.timingSafeEqual(passBuf, expectedBuf);
      if (!emailOk || !passOk) {
        this.appendAudit(email || 'unknown', 'CEO_LOGIN_FAILED', 'security', 'ceo_portal', 'Rejected invalid CEO login attempt.');
        return { ok: false as const, status: 401, error: 'Invalid CEO email or password.' };
      }

      let activeTotp = envTotp || this.envTotpOverride || '';
      let enrollmentRequired = false;
      if (!activeTotp) {
        activeTotp = generateTotpSecret();
        enrollmentRequired = true;
      }

      const challengeId = makeId('lgn');
      this.pendingChallenges.set(challengeId, {
        id: challengeId,
        email: expectedEmail,
        purpose: 'login_2fa',
        candidateTotpSecret: enrollmentRequired ? activeTotp : undefined,
        expiresAtMs: Date.now() + PENDING_2FA_TTL_MS,
      });

      const pending2faToken = signTokenPayload(
        Buffer.from(JSON.stringify({ id: challengeId, p: 'login_2fa' })).toString('base64url'),
      );

      return {
        ok: true as const,
        pending2faToken,
        enrollmentRequired,
        ...(enrollmentRequired
          ? {
              manualEntryKey: activeTotp,
              otpauthUri: buildOtpauthUri({ secret: activeTotp, accountEmail: expectedEmail, issuer: 'NEXORA CEO Portal' }),
            }
          : {}),
      };
    }

    if (!this.credential?.confirmed) {
      return { ok: false as const, status: 409, error: 'CEO setup is required before signing in.' };
    }

    const emailMatch = email === this.credential.email;
    const passwordMatch = await bcrypt.compare(password, this.credential.passwordHash);
    if (!emailMatch || !passwordMatch) {
      this.appendAudit(email || 'unknown', 'CEO_LOGIN_FAILED', 'security', 'ceo_portal', 'Rejected invalid CEO login attempt.');
      return { ok: false as const, status: 401, error: 'Invalid CEO email or password.' };
    }

    const challengeId = makeId('lgn');
    this.pendingChallenges.set(challengeId, {
      id: challengeId,
      email: this.credential.email,
      purpose: 'login_2fa',
      expiresAtMs: Date.now() + PENDING_2FA_TTL_MS,
    });
    const pending2faToken = signTokenPayload(
      Buffer.from(JSON.stringify({ id: challengeId, p: 'login_2fa' })).toString('base64url'),
    );

    return { ok: true as const, pending2faToken, enrollmentRequired: false };
  }

  verifyLogin2fa(input: { pending2faToken: string; totpCode: string }) {
    this.purgeExpired();
    const payload = verifySignedToken(input.pending2faToken);
    if (!payload) {
      return { ok: false as const, status: 401, error: 'Invalid or expired 2FA challenge.' };
    }

    let parsed: { id?: string; p?: string } = {};
    try {
      parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return { ok: false as const, status: 401, error: 'Malformed 2FA challenge.' };
    }

    const challenge = parsed.id ? this.pendingChallenges.get(parsed.id) : undefined;
    if (!challenge || challenge.purpose !== 'login_2fa') {
      return { ok: false as const, status: 401, error: '2FA challenge expired. Please log in again.' };
    }

    const secretToCheck =
      challenge.candidateTotpSecret || this.getEnvTotpSecret() || this.envTotpOverride || this.credential?.totpSecret || '';
    if (!secretToCheck) {
      return { ok: false as const, status: 500, error: '2FA secret unavailable on server.' };
    }

    if (!verifyTotpCode(secretToCheck, input.totpCode)) {
      this.appendAudit(challenge.email, 'CEO_2FA_FAILED', 'security', 'ceo_portal', 'Invalid 6-digit TOTP verification code.');
      return { ok: false as const, status: 401, error: 'Invalid 6-digit 2FA code.' };
    }

    if (challenge.candidateTotpSecret && this.getEnvPasscode() && !this.getEnvTotpSecret()) {
      this.envTotpOverride = challenge.candidateTotpSecret;
    }

    this.pendingChallenges.delete(challenge.id);
    const displayName = this.credential?.displayName || 'CEO Sagor';
    const session = this.issueCeoSession(challenge.email, displayName);
    this.appendAudit(challenge.email, 'CEO_LOGIN_VERIFIED', 'security', 'ceo_portal', 'CEO signed in with verified 2FA TOTP session.');

    return { ok: true as const, sessionToken: session.token, session: session.info };
  }

  loginWithVerifiedGoogle(input: { email: string; displayName?: string; emailVerified: boolean }) {
    this.purgeExpired();
    const email = input.email.trim().toLowerCase();
    const expectedEmail = getConfiguredCeoEmail();

    if (!input.emailVerified || !email) {
      this.appendAudit(email || 'unknown', 'CEO_GOOGLE_LOGIN_DENIED', 'security', 'ceo_portal', 'Rejected unverified Google account login attempt.');
      return { ok: false as const, status: 403, error: 'A verified Gmail address is required.' };
    }

    if (email !== expectedEmail) {
      this.appendAudit(email, 'CEO_GOOGLE_LOGIN_DENIED', 'security', 'ceo_portal', `Rejected unauthorized Gmail account: ${email}`);
      return {
        ok: false as const,
        status: 403,
        error: `Access denied: Only the verified CEO Gmail (${expectedEmail}) can enter this portal.`,
      };
    }

    const displayName = (input.displayName || this.credential?.displayName || 'CEO Sagor').trim().slice(0, 80) || 'CEO Sagor';
    const session = this.issueCeoSession(email, displayName);
    this.appendAudit(email, 'CEO_GOOGLE_LOGIN_VERIFIED', 'security', 'ceo_portal', 'CEO signed in via verified Google OAuth ID token.');

    return { ok: true as const, sessionToken: session.token, session: session.info };
  }

  private issueCeoSession(email: string, displayName: string): { token: string; info: CeoSessionInfo } {
    const tokenId = makeId('ces');
    const now = Date.now();
    const expiresAtMs = now + SESSION_TTL_MS;
    const info: CeoSessionInfo = {
      email,
      displayName,
      role: 'ceo',
      twoFactorVerified: true,
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
    this.activeSessions.set(tokenId, { tokenId, info, expiresAtMs });
    const token = signTokenPayload(
      Buffer.from(JSON.stringify({ tid: tokenId, role: 'ceo', twoFa: true })).toString('base64url'),
    );
    return { token, info };
  }

  verifyCeoBearerToken(token: string): CeoSessionInfo | null {
    this.purgeExpired();
    const payload = verifySignedToken(token);
    if (!payload) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        tid?: string;
        role?: string;
        twoFa?: boolean;
      };
      if (parsed.role !== 'ceo' || parsed.twoFa !== true || !parsed.tid) return null;
      const active = this.activeSessions.get(parsed.tid);
      if (!active || active.expiresAtMs <= Date.now()) return null;
      return active.info;
    } catch {
      return null;
    }
  }

  revokeCeoToken(token: string): void {
    const payload = verifySignedToken(token);
    if (!payload) return;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { tid?: string };
      if (parsed.tid) {
        const active = this.activeSessions.get(parsed.tid);
        if (active) {
          this.appendAudit(active.info.email, 'CEO_LOGOUT', 'security', 'ceo_portal', 'CEO session revoked.');
          this.activeSessions.delete(parsed.tid);
        }
      }
    } catch {
      // Ignore malformed logout token
    }
  }

  // Operational data getters & mutations (all guarded by requireCeoSession except public complaint submit)
  getOverview() {
    const grossBdt = this.ledgerEntries.reduce((sum, e) => sum + e.grossBdt, 0);
    const platformFeeBdt = this.ledgerEntries.reduce((sum, e) => sum + e.platformFeeBdt, 0);
    const pendingSettlementBdt = this.ledgerEntries
      .filter((e) => e.status === 'pending_settlement')
      .reduce((sum, e) => sum + e.grossBdt, 0);
    const totalValidViews = SEED_VIDEOS.reduce((sum, v) => sum + v.validViews, 0);
    const openComplaints = this.complaints.filter((c) => c.status === 'open' || c.status === 'investigating' || c.status === 'escalated').length;
    const pendingPayouts = this.payoutRequests.filter((p) => p.status === 'pending_review').length;
    const openCopyrightCases = this.copyrightCases.filter((c) => c.status === 'open_review' || c.status === 'takedown_pending').length;
    const flaggedViews = SEED_VIEW_EVENTS.filter((e) => e.fraudStatus === 'flagged_review').length;

    return {
      metrics: {
        totalUsers: this.users.length,
        activeCreators: this.creators.filter((c) => c.status === 'active').length,
        totalVideos: SEED_VIDEOS.length,
        totalValidViews,
        grossRevenueBdt: grossBdt,
        platformFeeBdt,
        pendingSettlementBdt,
        pendingPayouts,
        openComplaints,
        openCopyrightCases,
        flaggedViews,
        activeAdmins: this.admins.filter((a) => a.status === 'active').length,
      },
      recentAudit: this.auditLogs.slice(0, 6),
      recentComplaints: this.complaints.slice(0, 4),
    };
  }

  listUsers() {
    return this.users;
  }

  updateUserStatus(uid: string, status: AccountStatus, actorEmail: string) {
    const found = this.users.find((u) => u.uid === uid);
    if (!found) return null;
    found.accountStatus = status;
    found.updatedAt = new Date().toISOString();
    const creator = this.creators.find((c) => c.uid === uid);
    if (creator) {
      creator.status = status;
      creator.updatedAt = found.updatedAt;
    }
    this.appendAudit(actorEmail, 'USER_STATUS_UPDATED', 'user', uid, `Set account status of ${found.displayName} to ${status}.`);
    return found;
  }

  listCreators() {
    return {
      creators: this.creators,
      kycProfiles: this.kycProfiles,
    };
  }

  updateCreator(
    uid: string,
    patch: {
      monetizationEnabled?: boolean;
      kycStatus?: KycStatus;
      status?: AccountStatus;
      customAdTagStatus?: ChannelAdTagStatus;
    },
    actorEmail: string,
  ) {
    const creator = this.creators.find((c) => c.uid === uid);
    if (!creator) return null;
    if (typeof patch.monetizationEnabled === 'boolean') creator.monetizationEnabled = patch.monetizationEnabled;
    if (patch.kycStatus) {
      creator.kycStatus = patch.kycStatus;
      const kyc = this.kycProfiles.find((k) => k.creatorUid === uid);
      if (kyc) {
        kyc.status = patch.kycStatus;
        kyc.reviewedBy = actorEmail;
        kyc.reviewerNote = `CEO decision: ${patch.kycStatus}`;
        kyc.updatedAt = new Date().toISOString();
      }
    }
    if (patch.status) creator.status = patch.status;
    if (patch.customAdTagStatus) {
      creator.customAdTagStatus = patch.customAdTagStatus;
      this.appendAudit(
        actorEmail,
        'CREATOR_AD_TAG_REVIEWED',
        'creator',
        uid,
        `Set custom GAM/VAST ad tag status for ${creator.channelName} to ${patch.customAdTagStatus}.`,
      );
    }
    creator.updatedAt = new Date().toISOString();
    this.appendAudit(actorEmail, 'CREATOR_GOVERNANCE_UPDATED', 'creator', uid, `Updated governance settings for ${creator.channelName}.`);
    return creator;
  }

  submitChannelAdTag(input: {
    ownerUid: string;
    channelName: string;
    email?: string;
    customAdTagUrl: string;
  }) {
    const uid = input.ownerUid.trim().slice(0, 128);
    const channelName = input.channelName.trim().slice(0, 80) || 'Creator Channel';
    const email = (input.email ?? '').trim().slice(0, 160) || `${uid}@nexora.local`;
    const now = new Date().toISOString();
    const status: ChannelAdTagStatus = input.customAdTagUrl ? 'pending_review' : 'not_set';

    let creator = this.creators.find((c) => c.uid === uid);
    if (!creator) {
      creator = {
        uid,
        channelName,
        email,
        kycStatus: 'pending',
        monetizationEnabled: false,
        customAdTagUrl: input.customAdTagUrl,
        customAdTagStatus: status,
        strikes: 0,
        totalViews: 0,
        earnedBdt: 0,
        status: 'active',
        updatedAt: now,
      };
      this.creators.unshift(creator);
    } else {
      creator.channelName = channelName || creator.channelName;
      creator.customAdTagUrl = input.customAdTagUrl;
      creator.customAdTagStatus = status;
      creator.updatedAt = now;
    }

    this.appendAudit(
      uid,
      'CHANNEL_AD_TAG_SUBMITTED',
      'creator',
      uid,
      input.customAdTagUrl
        ? `Channel ${creator.channelName} submitted custom HTTPS VAST/GAM tag for CEO review.`
        : `Channel ${creator.channelName} cleared custom VAST/GAM tag.`,
    );

    return {
      ownerUid: creator.uid,
      channelName: creator.channelName,
      customAdTagUrl: creator.customAdTagUrl,
      customAdTagStatus: creator.customAdTagStatus,
    };
  }

  getRevenueReport() {
    const byType = new Map<string, { type: string; grossBdt: number; platformFeeBdt: number; netCreatorBdt: number; count: number }>();
    for (const e of this.ledgerEntries) {
      const existing = byType.get(e.entryType) ?? {
        type: e.entryType,
        grossBdt: 0,
        platformFeeBdt: 0,
        netCreatorBdt: 0,
        count: 0,
      };
      existing.grossBdt += e.grossBdt;
      existing.platformFeeBdt += e.platformFeeBdt;
      existing.netCreatorBdt += e.netCreatorBdt;
      existing.count += 1;
      byType.set(e.entryType, existing);
    }

    return {
      totals: {
        grossBdt: this.ledgerEntries.reduce((s, e) => s + e.grossBdt, 0),
        platformFeeBdt: this.ledgerEntries.reduce((s, e) => s + e.platformFeeBdt, 0),
        netCreatorBdt: this.ledgerEntries.reduce((s, e) => s + e.netCreatorBdt, 0),
        availableBdt: this.ledgerEntries.filter((e) => e.status === 'available').reduce((s, e) => s + e.netCreatorBdt, 0),
        pendingSettlementBdt: this.ledgerEntries.filter((e) => e.status === 'pending_settlement').reduce((s, e) => s + e.netCreatorBdt, 0),
      },
      breakdown: Array.from(byType.values()),
      ledgerEntries: this.ledgerEntries,
    };
  }

  listPayments() {
    return {
      payoutRequests: this.payoutRequests,
      kycProfiles: this.kycProfiles,
    };
  }

  updatePayout(payoutId: string, status: PayoutStatus, reviewerNote: string, actorEmail: string) {
    const reqItem = this.payoutRequests.find((p) => p.id === payoutId);
    if (!reqItem) return null;
    reqItem.status = status;
    reqItem.reviewerNote = reviewerNote.trim().slice(0, 300) || `CEO updated status to ${status}`;
    reqItem.reviewedBy = actorEmail;
    reqItem.updatedAt = new Date().toISOString();
    this.appendAudit(actorEmail, 'PAYOUT_STATUS_UPDATED', 'payout', payoutId, `Payout ${payoutId} (BDT ${reqItem.amountBdt}) marked ${status}.`);
    return reqItem;
  }

  listCopyright() {
    return {
      cases: this.copyrightCases,
      rightsReferences: this.rightsReferences,
    };
  }

  updateCopyrightCase(caseId: string, status: CopyrightCaseStatus, reviewerNote: string, actorEmail: string) {
    const item = this.copyrightCases.find((c) => c.id === caseId);
    if (!item) return null;
    item.status = status;
    if (reviewerNote.trim()) item.reviewerNote = reviewerNote.trim().slice(0, 300);
    item.updatedAt = new Date().toISOString();
    this.appendAudit(actorEmail, 'COPYRIGHT_CASE_UPDATED', 'copyright', caseId, `Copyright case "${item.title}" updated to ${status}.`);
    return item;
  }

  listComplaints() {
    return this.complaints;
  }

  submitPublicComplaint(input: {
    reporterName: string;
    reporterEmail: string;
    category: ComplaintCategory;
    subject: string;
    details: string;
    targetRef?: string;
  }) {
    const now = new Date().toISOString();
    const record: ComplaintRecord = {
      id: makeId('cmp'),
      reporterName: input.reporterName.trim().slice(0, 100),
      reporterEmail: input.reporterEmail.trim().toLowerCase().slice(0, 160),
      category: input.category,
      subject: input.subject.trim().slice(0, 160),
      details: input.details.trim().slice(0, 1200),
      targetRef: (input.targetRef || '').trim().slice(0, 128),
      status: 'open',
      reviewerNote: '',
      reviewedBy: '',
      createdAt: now,
      updatedAt: now,
    };
    this.complaints.unshift(record);
    this.appendAudit(record.reporterEmail, 'PUBLIC_COMPLAINT_SUBMITTED', 'complaint', record.id, `New ${record.category} complaint: "${record.subject}"`);
    return { id: record.id, status: record.status, createdAt: record.createdAt };
  }

  updateComplaint(id: string, status: ComplaintStatus, reviewerNote: string, actorEmail: string) {
    const item = this.complaints.find((c) => c.id === id);
    if (!item) return null;
    item.status = status;
    item.reviewerNote = reviewerNote.trim().slice(0, 400);
    item.reviewedBy = actorEmail;
    item.updatedAt = new Date().toISOString();
    this.appendAudit(actorEmail, 'COMPLAINT_REVIEWED', 'complaint', id, `Complaint ${id} marked ${status}.`);
    return item;
  }

  listAuditLogs() {
    return this.auditLogs;
  }

  listAdmins() {
    return this.admins;
  }

  addAdmin(input: { email: string; displayName: string; title: string; permissions: AdminPermissionScope[] }, actorEmail: string) {
    const now = new Date().toISOString();
    const admin: AdminPermissionRecord = {
      id: makeId('adm'),
      email: input.email.trim().toLowerCase().slice(0, 160),
      displayName: input.displayName.trim().slice(0, 100),
      title: input.title.trim().slice(0, 100) || 'Operations Admin',
      permissions: input.permissions.length > 0 ? input.permissions : ['support'],
      status: 'active',
      assignedBy: actorEmail,
      createdAt: now,
      updatedAt: now,
    };
    this.admins.unshift(admin);
    this.appendAudit(actorEmail, 'ADMIN_ASSIGNED', 'admin', admin.id, `Assigned ${admin.email} with scopes: ${admin.permissions.join(', ')}.`);
    return admin;
  }

  updateAdmin(
    id: string,
    patch: { permissions?: AdminPermissionScope[]; status?: 'active' | 'revoked' },
    actorEmail: string,
  ) {
    const admin = this.admins.find((a) => a.id === id);
    if (!admin) return null;
    if (Array.isArray(patch.permissions)) admin.permissions = patch.permissions;
    if (patch.status === 'active' || patch.status === 'revoked') admin.status = patch.status;
    admin.updatedAt = new Date().toISOString();
    this.appendAudit(actorEmail, 'ADMIN_PERMISSIONS_UPDATED', 'admin', id, `Updated admin ${admin.email} (${admin.status}).`);
    return admin;
  }

  getSettings() {
    return this.settings;
  }

  updateSettings(patch: Partial<PlatformSettings>, actorEmail: string) {
    if (typeof patch.maintenanceMode === 'boolean') this.settings.maintenanceMode = patch.maintenanceMode;
    if (typeof patch.allowNewRegistrations === 'boolean') this.settings.allowNewRegistrations = patch.allowNewRegistrations;
    if (typeof patch.requireCeoTwoFactor === 'boolean') this.settings.requireCeoTwoFactor = true; // Enforce 2FA always on
    if (typeof patch.enablePublicMonetization === 'boolean') this.settings.enablePublicMonetization = patch.enablePublicMonetization;
    if (typeof patch.allowCreatorCustomAdTags === 'boolean') this.settings.allowCreatorCustomAdTags = patch.allowCreatorCustomAdTags;
    if (
      patch.primaryMerchantProvider === 'google_merchant' ||
      patch.primaryMerchantProvider === 'sslcommerz' ||
      patch.primaryMerchantProvider === 'bkash' ||
      patch.primaryMerchantProvider === 'nagad_manual'
    ) {
      this.settings.primaryMerchantProvider = patch.primaryMerchantProvider;
    }
    if (typeof patch.tipPlatformFeePct === 'number' && Number.isFinite(patch.tipPlatformFeePct)) {
      this.settings.tipPlatformFeePct = Math.min(35, Math.max(0, Math.round(patch.tipPlatformFeePct)));
    }
    if (typeof patch.channelPassFeePct === 'number' && Number.isFinite(patch.channelPassFeePct)) {
      this.settings.channelPassFeePct = Math.min(40, Math.max(0, Math.round(patch.channelPassFeePct)));
    }
    if (typeof patch.minPayoutBdt === 'number' && Number.isFinite(patch.minPayoutBdt)) {
      this.settings.minPayoutBdt = Math.min(50000, Math.max(100, Math.round(patch.minPayoutBdt)));
    }
    if (typeof patch.maxUploadMb === 'number' && Number.isFinite(patch.maxUploadMb)) {
      this.settings.maxUploadMb = Math.min(4096, Math.max(25, Math.round(patch.maxUploadMb)));
    }
    this.settings.updatedBy = actorEmail;
    this.settings.updatedAt = new Date().toISOString();
    this.appendAudit(actorEmail, 'PLATFORM_SETTINGS_UPDATED', 'settings', 'global', 'Updated global NEXORA platform controls.');
    return this.settings;
  }

  exportSnapshot() {
    return {
      exportedAt: new Date().toISOString(),
      platform: 'NEXORA V5 — Separated Public Platform & CEO Portal',
      users: this.users,
      creators: this.creators,
      ledgerEntries: this.ledgerEntries,
      kycProfiles: this.kycProfiles,
      payoutRequests: this.payoutRequests,
      copyrightCases: this.copyrightCases,
      complaints: this.complaints,
      admins: this.admins,
      settings: this.settings,
      auditLogs: this.auditLogs,
    };
  }
}

// Keep unused imports clean
export type { CeoCopyrightCaseCompat };
