import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import { resolveEffectiveAdTag, validateCreatorVastTagInput } from './src/core/ads.ts';
import { calculateDomainQuoteBdt, normalizeAndParseDomain, TLD_CATALOG } from './src/core/domains.ts';
import { evaluateViewRisk } from './src/core/fraud.ts';
import { calculateRevenueSplit } from './src/core/ledger.ts';
import { findExactRightsMatches, isValidSha256, isValidVastTagUrl, normalizeSha256 } from './src/core/rights.ts';
import type {
  AccountStatus,
  AdminPermissionScope,
  CeoSessionInfo,
  ChannelAdTagStatus,
  ComplaintCategory,
  ComplaintStatus,
  CopyrightCaseStatus,
  KycStatus,
  PayoutStatus,
  RightsReference,
} from './src/core/types.ts';
import { requireAuth, type AuthRequest } from './src/server/auth.ts';
import { CeoStore } from './src/server/ceoStore.ts';
import { logEvent } from './src/server/logger.ts';
import { buildProviderDiagnostics, buildProviderReadiness } from './src/server/providerReadiness.ts';
import { GoogleGenAI } from '@google/genai';

type ZipArchiveCtor = new (options?: { zlib?: { level?: number } }) => import('archiver').Archiver;

interface CeoAuthRequest extends express.Request {
  ceoSession?: CeoSessionInfo;
}

const ceoStore = new CeoStore();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const EPHEMERAL_FRAUD_SECRET = crypto.randomBytes(32).toString('hex');

function getFraudSecret(): string {
  return process.env.FRAUD_HASH_SECRET?.trim() || EPHEMERAL_FRAUD_SECRET;
}

function hmacSha256(value: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(value).digest('hex').slice(0, 24);
}

function sha256Short(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 24);
}

// In-memory sliding window map for server-side fraud signal velocity checks
const recentViewerTimestamps = new Map<string, number[]>();
const recentIpTimestamps = new Map<string, number[]>();

function countAndRecordWithinHour(store: Map<string, number[]>, key: string, nowMs: number): number {
  const oneHourAgo = nowMs - 3600_000;
  const existing = (store.get(key) ?? []).filter((ts) => ts > oneHourAgo);
  const countBeforeCurrent = existing.length;
  existing.push(nowMs);
  store.set(key, existing.slice(-50));
  return countBeforeCurrent;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      xFrameOptions: false,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60_000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'nexora-platform-v5',
      surfaces: { public: '/', ceoPortal: '/ceo' },
      databaseMode: 'firebase-firestore-active-postgres-blueprint-ready',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/platform/providers', (_req, res) => {
    res.json({
      providers: buildProviderReadiness(),
      tlds: TLD_CATALOG,
      postgresBlueprint: 'nexora-v5/database/001-production-schema.sql',
    });
  });

  // Public complaint/appeal submission endpoint (no auth required; returns tracking ID only, never lists others)
  app.post('/api/complaints', (req, res) => {
    const reporterName = typeof req.body?.reporterName === 'string' ? req.body.reporterName.trim() : '';
    const reporterEmail = typeof req.body?.reporterEmail === 'string' ? req.body.reporterEmail.trim() : '';
    const rawCategory = req.body?.category;
    const category: ComplaintCategory =
      rawCategory === 'copyright' ||
      rawCategory === 'harassment' ||
      rawCategory === 'fraud' ||
      rawCategory === 'monetization' ||
      rawCategory === 'appeal'
        ? rawCategory
        : 'copyright';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const details = typeof req.body?.details === 'string' ? req.body.details.trim() : '';
    const targetRef = typeof req.body?.targetRef === 'string' ? req.body.targetRef.trim() : '';

    if (!reporterName || !reporterEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail)) {
      res.status(400).json({ error: 'Valid name and email address are required.' });
      return;
    }
    if (subject.length < 4 || details.length < 10) {
      res.status(400).json({ error: 'Please provide a descriptive subject and details (min 10 characters).' });
      return;
    }

    const receipt = ceoStore.submitPublicComplaint({
      reporterName,
      reporterEmail,
      category,
      subject,
      details,
      targetRef,
    });
    logEvent('info', 'PUBLIC_COMPLAINT_SUBMITTED', { id: receipt.id, category });
    res.status(201).json({ ok: true, ...receipt });
  });

  // Dedicated stricter rate limiter for CEO auth & 2FA verification endpoints
  const ceoAuthLimiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please wait before retrying.' },
  });

  const requireCeoSession: express.RequestHandler = (req: CeoAuthRequest, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Unauthorized: CEO 2FA session required.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Unauthorized: Empty bearer token.' });
      return;
    }
    const session = ceoStore.verifyCeoBearerToken(token);
    if (!session) {
      // Distinct 403 hint if caller appears to pass a JWT (e.g., Firebase viewer/creator token)
      const looksLikeJwt = token.split('.').length === 3;
      if (looksLikeJwt) {
        res.status(403).json({
          error: 'Forbidden: Viewer and Creator accounts cannot access the CEO Dashboard. Sign in via /ceo with CEO credentials and 2FA.',
        });
        return;
      }
      res.status(401).json({ error: 'Unauthorized: Invalid or expired CEO session.' });
      return;
    }
    req.ceoSession = session;
    next();
  };

  app.get('/api/ceo/auth/status', (_req, res) => {
    res.json(ceoStore.getAuthStatus());
  });

  app.post('/api/ceo/auth/setup', ceoAuthLimiter, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : 'CEO Sagor';
    const result = await ceoStore.beginFirstRunSetup({ email, password, displayName });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/ceo/auth/confirm-setup', ceoAuthLimiter, (req, res) => {
    const pendingSetupToken = typeof req.body?.pendingSetupToken === 'string' ? req.body.pendingSetupToken : '';
    const totpCode = typeof req.body?.totpCode === 'string' ? req.body.totpCode : '';
    const result = ceoStore.confirmFirstRunSetup({ pendingSetupToken, totpCode });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/ceo/auth/login', ceoAuthLimiter, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = await ceoStore.beginLogin({ email, password });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/ceo/auth/verify-2fa', ceoAuthLimiter, (req, res) => {
    const pending2faToken = typeof req.body?.pending2faToken === 'string' ? req.body.pending2faToken : '';
    const totpCode = typeof req.body?.totpCode === 'string' ? req.body.totpCode : '';
    const result = ceoStore.verifyLogin2fa({ pending2faToken, totpCode });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/ceo/auth/google', ceoAuthLimiter, async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google sign-in token.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Empty Google sign-in token.' });
      return;
    }
    try {
      const { adminAuth } = await import('./src/lib/firebase-admin.ts');
      const decoded = await adminAuth.verifyIdToken(idToken);
      const result = ceoStore.loginWithVerifiedGoogle({
        email: decoded.email || '',
        displayName: typeof decoded.name === 'string' ? decoded.name : undefined,
        emailVerified: Boolean(decoded.email_verified),
      });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json(result);
    } catch (err) {
      logEvent('warn', 'CEO_GOOGLE_TOKEN_VERIFY_FAILED', {
        reason: err instanceof Error ? err.message : 'unknown',
      });
      res.status(401).json({ error: 'Could not verify Google sign-in token. Please sign in again.' });
    }
  });

  app.post('/api/ceo/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      ceoStore.revokeCeoToken(authHeader.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  });

  app.get('/api/ceo/auth/me', requireCeoSession, (req: CeoAuthRequest, res) => {
    res.json({ session: req.ceoSession });
  });

  // Protected CEO-only operational APIs
  app.get('/api/ceo/overview', requireCeoSession, (_req, res) => {
    res.json(ceoStore.getOverview());
  });

  app.get('/api/ceo/users', requireCeoSession, (_req, res) => {
    res.json({ users: ceoStore.listUsers() });
  });

  app.patch('/api/ceo/users/:uid', requireCeoSession, (req: CeoAuthRequest, res) => {
    const status = req.body?.accountStatus;
    if (status !== 'active' && status !== 'suspended' && status !== 'banned') {
      res.status(400).json({ error: 'Invalid accountStatus.' });
      return;
    }
    const updated = ceoStore.updateUserStatus(String(req.params.uid), status as AccountStatus, req.ceoSession?.email || 'ceo');
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  });

  app.get('/api/ceo/creators', requireCeoSession, (_req, res) => {
    res.json(ceoStore.listCreators());
  });

  app.patch('/api/ceo/creators/:uid', requireCeoSession, (req: CeoAuthRequest, res) => {
    const monetizationEnabled = typeof req.body?.monetizationEnabled === 'boolean' ? req.body.monetizationEnabled : undefined;
    const kycStatus: KycStatus | undefined =
      req.body?.kycStatus === 'approved' || req.body?.kycStatus === 'rejected' || req.body?.kycStatus === 'pending'
        ? req.body.kycStatus
        : undefined;
    const status: AccountStatus | undefined =
      req.body?.status === 'active' || req.body?.status === 'suspended' || req.body?.status === 'banned'
        ? req.body.status
        : undefined;
    const customAdTagStatus: ChannelAdTagStatus | undefined =
      req.body?.customAdTagStatus === 'approved' ||
      req.body?.customAdTagStatus === 'rejected' ||
      req.body?.customAdTagStatus === 'pending_review' ||
      req.body?.customAdTagStatus === 'not_set'
        ? req.body.customAdTagStatus
        : undefined;
    const updated = ceoStore.updateCreator(
      String(req.params.uid),
      { monetizationEnabled, kycStatus, status, customAdTagStatus },
      req.ceoSession?.email || 'ceo',
    );
    if (!updated) {
      res.status(404).json({ error: 'Creator not found.' });
      return;
    }
    res.json({ creator: updated });
  });

  app.get('/api/ceo/revenue', requireCeoSession, (_req, res) => {
    res.json(ceoStore.getRevenueReport());
  });

  app.get('/api/ceo/payments', requireCeoSession, (_req, res) => {
    res.json({
      ...ceoStore.listPayments(),
      providers: buildProviderReadiness(),
    });
  });

  app.patch('/api/ceo/payments/:id', requireCeoSession, (req: CeoAuthRequest, res) => {
    const status = req.body?.status;
    if (
      status !== 'pending_review' &&
      status !== 'approved_manual_batch' &&
      status !== 'settled' &&
      status !== 'rejected'
    ) {
      res.status(400).json({ error: 'Invalid payout status.' });
      return;
    }
    const reviewerNote = typeof req.body?.reviewerNote === 'string' ? req.body.reviewerNote : '';
    const updated = ceoStore.updatePayout(
      String(req.params.id),
      status as PayoutStatus,
      reviewerNote,
      req.ceoSession?.email || 'ceo',
    );
    if (!updated) {
      res.status(404).json({ error: 'Payout request not found.' });
      return;
    }
    res.json({ payout: updated });
  });

  app.get('/api/ceo/copyright', requireCeoSession, (_req, res) => {
    res.json(ceoStore.listCopyright());
  });

  app.patch('/api/ceo/copyright/:id', requireCeoSession, (req: CeoAuthRequest, res) => {
    const status = req.body?.status;
    if (status !== 'open_review' && status !== 'cleared' && status !== 'takedown_pending' && status !== 'removed') {
      res.status(400).json({ error: 'Invalid copyright case status.' });
      return;
    }
    const reviewerNote = typeof req.body?.reviewerNote === 'string' ? req.body.reviewerNote : '';
    const updated = ceoStore.updateCopyrightCase(
      String(req.params.id),
      status as CopyrightCaseStatus,
      reviewerNote,
      req.ceoSession?.email || 'ceo',
    );
    if (!updated) {
      res.status(404).json({ error: 'Copyright case not found.' });
      return;
    }
    res.json({ copyrightCase: updated });
  });

  app.get('/api/ceo/complaints', requireCeoSession, (_req, res) => {
    res.json({ complaints: ceoStore.listComplaints() });
  });

  app.patch('/api/ceo/complaints/:id', requireCeoSession, (req: CeoAuthRequest, res) => {
    const status = req.body?.status;
    if (
      status !== 'open' &&
      status !== 'investigating' &&
      status !== 'resolved' &&
      status !== 'rejected' &&
      status !== 'escalated'
    ) {
      res.status(400).json({ error: 'Invalid complaint status.' });
      return;
    }
    const reviewerNote = typeof req.body?.reviewerNote === 'string' ? req.body.reviewerNote : '';
    const updated = ceoStore.updateComplaint(
      String(req.params.id),
      status as ComplaintStatus,
      reviewerNote,
      req.ceoSession?.email || 'ceo',
    );
    if (!updated) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    res.json({ complaint: updated });
  });

  app.get('/api/ceo/audit', requireCeoSession, (_req, res) => {
    res.json({ auditLogs: ceoStore.listAuditLogs() });
  });

  app.get('/api/ceo/admins', requireCeoSession, (_req, res) => {
    res.json({ admins: ceoStore.listAdmins() });
  });

  app.post('/api/ceo/admins', requireCeoSession, (req: CeoAuthRequest, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const validScopes: AdminPermissionScope[] = ['moderation', 'finance', 'copyright', 'domains', 'support'];
    const permissions = Array.isArray(req.body?.permissions)
      ? req.body.permissions.filter((p: unknown): p is AdminPermissionScope =>
          typeof p === 'string' && validScopes.includes(p as AdminPermissionScope),
        )
      : [];

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName) {
      res.status(400).json({ error: 'Valid admin email and display name are required.' });
      return;
    }

    const admin = ceoStore.addAdmin(
      { email, displayName, title, permissions },
      req.ceoSession?.email || 'ceo',
    );
    res.status(201).json({ admin });
  });

  app.patch('/api/ceo/admins/:id', requireCeoSession, (req: CeoAuthRequest, res) => {
    const validScopes: AdminPermissionScope[] = ['moderation', 'finance', 'copyright', 'domains', 'support'];
    const permissions = Array.isArray(req.body?.permissions)
      ? req.body.permissions.filter((p: unknown): p is AdminPermissionScope =>
          typeof p === 'string' && validScopes.includes(p as AdminPermissionScope),
        )
      : undefined;
    const status = req.body?.status === 'active' || req.body?.status === 'revoked' ? req.body.status : undefined;
    const updated = ceoStore.updateAdmin(
      String(req.params.id),
      { permissions, status },
      req.ceoSession?.email || 'ceo',
    );
    if (!updated) {
      res.status(404).json({ error: 'Admin record not found.' });
      return;
    }
    res.json({ admin: updated });
  });

  app.get('/api/ceo/settings', requireCeoSession, (_req, res) => {
    res.json({ settings: ceoStore.getSettings() });
  });

  app.patch('/api/ceo/settings', requireCeoSession, (req: CeoAuthRequest, res) => {
    const settings = ceoStore.updateSettings(req.body ?? {}, req.ceoSession?.email || 'ceo');
    res.json({ settings });
  });

  app.get('/api/ceo/providers/diagnostics', requireCeoSession, (_req, res) => {
    res.json(buildProviderDiagnostics(process.env));
  });

  app.post('/api/ceo/providers/check', requireCeoSession, (req: CeoAuthRequest, res) => {
    const report = buildProviderDiagnostics(process.env);
    logEvent('info', 'CEO_PROVIDER_READINESS_CHECKED', {
      actor: req.ceoSession?.email || 'ceo',
      configured: report.summary.configured,
      partial: report.summary.partial,
      missing: report.summary.missing,
      manual: report.summary.manual,
    });
    res.json(report);
  });

  app.get('/api/ceo/export-snapshot', requireCeoSession, (_req, res) => {
    res.json(ceoStore.exportSnapshot());
  });

  app.post('/api/domains/check', async (req, res) => {
    const rawDomain = typeof req.body?.domain === 'string' ? req.body.domain : '';
    const years = typeof req.body?.years === 'number' ? req.body.years : 1;
    const parsed = normalizeAndParseDomain(rawDomain);

    if (!parsed) {
      res.status(400).json({ error: 'Invalid domain name format.' });
      return;
    }

    const quote = calculateDomainQuoteBdt(parsed.tld, years);
    let availability: 'available' | 'registered' | 'manual_btcl_check' = 'manual_btcl_check';
    let lookupSource = 'dns-fallback';

    if (parsed.tld.endsWith('.bd')) {
      try {
        const nsRecords = await dns.resolveNs(parsed.normalized);
        availability = nsRecords.length > 0 ? 'registered' : 'manual_btcl_check';
        lookupSource = 'dns-ns-check-btcl-manual';
      } catch {
        availability = 'manual_btcl_check';
        lookupSource = 'btcl-portal-verification-required';
      }
    } else {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const rdapUrl = `https://rdap.org/domain/${encodeURIComponent(parsed.normalized)}`;
        const rdapRes = await fetch(rdapUrl, {
          signal: controller.signal,
          headers: {
            Accept: 'application/rdap+json, application/json',
            'User-Agent': 'NEXORA-Domain-Lookup/3.0',
          },
        });
        clearTimeout(timer);

        if (rdapRes.status === 404) {
          availability = 'available';
          lookupSource = 'rdap.org';
        } else if (rdapRes.ok) {
          availability = 'registered';
          lookupSource = 'rdap.org';
        } else {
          try {
            const nsRecords = await dns.resolveNs(parsed.normalized);
            availability = nsRecords.length > 0 ? 'registered' : 'available';
            lookupSource = 'dns-ns-fallback';
          } catch {
            availability = 'available';
            lookupSource = 'dns-no-ns-found';
          }
        }
      } catch {
        try {
          const nsRecords = await dns.resolveNs(parsed.normalized);
          availability = nsRecords.length > 0 ? 'registered' : 'available';
          lookupSource = 'dns-ns-fallback';
        } catch {
          availability = 'available';
          lookupSource = 'dns-no-ns-found';
        }
      }
    }

    logEvent('info', 'DOMAIN_AVAILABILITY_CHECK', {
      domain: parsed.normalized,
      availability,
      lookupSource,
    });

    res.json({
      domain: parsed.normalized,
      tld: parsed.tld,
      availability,
      lookupSource,
      quote,
      registrarConfigured: false,
      honestNote: parsed.tld.endsWith('.bd')
        ? 'BTCL (.bd/.com.bd) requires final availability & NID/Trade License/TIN verification on bdia.btcl.com.bd.'
        : 'Availability checked via public RDAP/DNS; live registration requires funded ResellerClub or Namecheap API credentials.',
    });
  });

  app.post('/api/fraud/evaluate', (req, res) => {
    const watchSeconds = Number(req.body?.watchSeconds ?? 0);
    const viewerUid = typeof req.body?.viewerUid === 'string' && req.body.viewerUid.trim()
      ? req.body.viewerUid.trim().slice(0, 128)
      : 'anonymous_session';

    const clientIp = req.ip || '127.0.0.1';
    const ua = req.get('user-agent') || '';
    const ipHmac = hmacSha256(clientIp, getFraudSecret());
    const uaHash = ua ? sha256Short(ua) : '';

    const nowMs = Date.now();
    const recentViewerViewsInHour = countAndRecordWithinHour(recentViewerTimestamps, viewerUid, nowMs);
    const recentIpViewsInHour = countAndRecordWithinHour(recentIpTimestamps, ipHmac, nowMs);

    const evaluation = evaluateViewRisk({
      watchSeconds,
      recentViewerViewsInHour,
      recentIpViewsInHour,
      hasValidUaHash: Boolean(uaHash),
    });

    logEvent('info', 'VIEW_FRAUD_EVALUATED', {
      viewerUid,
      watchSeconds,
      riskScore: evaluation.riskScore,
      fraudStatus: evaluation.fraudStatus,
    });

    res.json({
      ...evaluation,
      ipHmac,
      uaHash: uaHash || 'missing_ua',
      disclaimer:
        'Heuristic signal layer for human review only. Do not credit automated payouts until server-side playback and ad-network IVT reports are integrated.',
    });
  });

  app.post('/api/payments/checkout-readiness', (req, res) => {
    const entryType = req.body?.entryType === 'channel_pass' ? 'channel_pass' : 'viewer_tip';
    const grossBdt = Number(req.body?.grossBdt ?? 0);

    if (!Number.isFinite(grossBdt) || grossBdt < 10 || grossBdt > 50000) {
      res.status(400).json({ error: 'Amount must be between BDT 10 and BDT 50,000.' });
      return;
    }

    const split = calculateRevenueSplit(entryType, grossBdt);
    const activeProvider = ceoStore.getSettings().primaryMerchantProvider || 'google_merchant';
    const hasGoogleMerchant = Boolean(
      process.env.GOOGLE_PAY_MERCHANT_ID?.trim() || process.env.GOOGLE_MERCHANT_ID?.trim(),
    );
    const hasSslCommerz = Boolean(
      process.env.SSLCOMMERZ_STORE_ID?.trim() && process.env.SSLCOMMERZ_STORE_PASSWORD?.trim(),
    );
    const hasBkash = Boolean(
      process.env.BKASH_APP_KEY?.trim() && process.env.BKASH_APP_SECRET?.trim(),
    );

    const hasLiveGateway =
      activeProvider === 'google_merchant'
        ? hasGoogleMerchant
        : activeProvider === 'sslcommerz'
          ? hasSslCommerz
          : activeProvider === 'bkash'
            ? hasBkash
            : false;

    const gatewayLabel =
      activeProvider === 'google_merchant'
        ? 'GOOGLE_MERCHANT'
        : activeProvider === 'sslcommerz'
          ? 'SSLCOMMERZ'
          : activeProvider === 'bkash'
            ? 'BKASH'
            : 'NAGAD_MANUAL';

    res.json({
      mode: hasLiveGateway ? 'sandbox_session_ready' : 'integration_ready_no_live_charge',
      gateway: gatewayLabel,
      activeProvider,
      split,
      honestNotice: hasLiveGateway
        ? `Credentials detected for ${gatewayLabel}. No live charge was executed in preview mode.`
        : `Active merchant slot is set to ${gatewayLabel}, but live merchant credentials are not configured yet. Add them in Settings → Secrets or switch provider in CEO Platform Settings.`,
    });
  });

  app.post('/api/rights/hash', (req, res) => {
    const rawSha = typeof req.body?.sha256 === 'string' ? normalizeSha256(req.body.sha256) : '';
    const contentBase64 = typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64.trim() : '';

    let resolvedHash = '';
    if (rawSha) {
      if (!isValidSha256(rawSha)) {
        res.status(400).json({ error: 'Invalid SHA-256 hex digest (must be 64 lowercase hex characters).' });
        return;
      }
      resolvedHash = rawSha;
    } else if (contentBase64) {
      if (contentBase64.length > 262_144) {
        res.status(400).json({ error: 'Inline payload exceeds 256 KB. Hash larger media files locally in the browser.' });
        return;
      }
      const buf = Buffer.from(contentBase64, 'base64');
      resolvedHash = crypto.createHash('sha256').update(buf).digest('hex');
    } else {
      res.status(400).json({ error: 'Provide either a valid 64-char sha256 digest or bounded contentBase64 payload.' });
      return;
    }

    const rawRegistry = Array.isArray(req.body?.registry) ? req.body.registry.slice(0, 100) : [];
    const safeRegistry: RightsReference[] = rawRegistry
      .filter(
        (item: unknown): item is RightsReference =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as RightsReference).id === 'string' &&
          typeof (item as RightsReference).title === 'string' &&
          typeof (item as RightsReference).sha256 === 'string' &&
          isValidSha256((item as RightsReference).sha256),
      )
      .map((item: RightsReference) => ({
        id: item.id.slice(0, 128),
        creatorUid: typeof item.creatorUid === 'string' ? item.creatorUid.slice(0, 128) : 'unknown',
        title: item.title.slice(0, 180),
        sha256: normalizeSha256(item.sha256),
        mediaType: item.mediaType === 'video' ? 'video' : 'audio',
        rightsConfirmed: Boolean(item.rightsConfirmed),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      }));

    const matches = findExactRightsMatches(resolvedHash, safeRegistry);
    logEvent('info', 'RIGHTS_SHA256_CHECKED', {
      sha256Prefix: resolvedHash.slice(0, 12),
      registrySize: safeRegistry.length,
      matchCount: matches.length,
    });

    res.json({
      sha256: resolvedHash,
      matchCount: matches.length,
      matches,
      exactFileOnlyDisclaimer:
        'SHA-256 compares exact file bytes only. It does NOT detect re-encoded, clipped, pitch-shifted, or remixed media, and acts strictly as a human-review signal—not an automated copyright strike or claim.',
    });
  });

  // Per-channel custom GAM/VAST ad tag submission (always enters pending_review for CEO approval)
  app.post('/api/channels/ad-tag', (req, res) => {
    const settings = ceoStore.getSettings();
    if (!settings.allowCreatorCustomAdTags) {
      res.status(403).json({
        error: 'Custom channel ad tags are currently disabled by platform policy (CEO Platform Settings).',
      });
      return;
    }
    const ownerUid = typeof req.body?.ownerUid === 'string' ? req.body.ownerUid.trim() : '';
    const channelName = typeof req.body?.channelName === 'string' ? req.body.channelName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const rawUrl = typeof req.body?.customAdTagUrl === 'string' ? req.body.customAdTagUrl : '';

    if (!ownerUid || !channelName) {
      res.status(400).json({ error: 'Channel owner UID and channel name are required.' });
      return;
    }

    const validation = validateCreatorVastTagInput(rawUrl);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const saved = ceoStore.submitChannelAdTag({
      ownerUid,
      channelName,
      email,
      customAdTagUrl: validation.url,
    });

    res.json({
      ok: true,
      ...saved,
      message: validation.url
        ? 'Your channel VAST/GAM ad tag was saved and queued for platform review.'
        : 'Custom channel ad tag cleared.',
    });
  });

  app.post('/api/ads/vast-readiness', (req, res) => {
    const videoId = typeof req.body?.videoId === 'string' ? req.body.videoId.trim().slice(0, 128) : '';
    const rawFormat = req.body?.adFormat;
    const adFormat = rawFormat === 'mid_roll' || rawFormat === 'sponsor_card' ? rawFormat : 'pre_roll';
    const customVastUrl = typeof req.body?.vastTagUrl === 'string' ? req.body.vastTagUrl.trim() : '';
    const rawTagStatus = req.body?.customAdTagStatus;
    const creatorAdTagStatus: ChannelAdTagStatus =
      rawTagStatus === 'approved' || rawTagStatus === 'rejected' || rawTagStatus === 'pending_review'
        ? rawTagStatus
        : 'not_set';

    if (customVastUrl && !isValidVastTagUrl(customVastUrl)) {
      res.status(400).json({
        error: 'Custom VAST tag URL must use HTTPS and cannot target localhost, loopback, or private IP ranges.',
      });
      return;
    }

    const envTag = process.env.GAM_VIDEO_AD_TAG?.trim() || '';
    const gamConfigured = Boolean(envTag);
    const provider = process.env.AD_PROVIDER || 'google-ima';
    const allowCreatorCustomAdTags = ceoStore.getSettings().allowCreatorCustomAdTags;
    const effective = resolveEffectiveAdTag({
      allowCreatorCustomAdTags,
      creatorAdTagUrl: customVastUrl,
      creatorAdTagStatus,
      hasPlatformDefaultTag: gamConfigured,
    });

    res.json({
      videoId,
      adFormat,
      provider,
      gamConfigured,
      allowCreatorCustomAdTags,
      effectiveSource: effective.source,
      customTagValid: customVastUrl ? true : null,
      mode: effective.active ? 'sandbox_tag_configured' : 'readiness_only_no_live_ads',
      honestNotice: effective.note,
    });
  });

  app.get('/api/auth/session-verify', requireAuth, (req: AuthRequest, res) => {
    res.json({
      verified: true,
      uid: req.user?.uid,
      email: req.user?.email ?? null,
      emailVerified: Boolean(req.user?.email_verified),
    });
  });

  app.post('/api/ai/creator-assistant', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'video_ideas';
    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured in environment secrets.' });
      return;
    }
    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const systemInstruction =
        mode === 'domain_ideas'
          ? 'You are an expert domain name strategist and brand architect for Bangladesh (.com.bd, .bd, .tech, .tube) and global creator platforms.'
          : 'You are an expert YouTube and video platform content creator consultant for NEXORA.TUBE. Provide engaging titles, bilingual descriptions (English & Bengali), and tags.';

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
      });
      res.json({ ok: true, output: interaction.output_text || 'No response generated.' });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Gemini AI request failed.' });
    }
  });

  app.get('/api/platform/export-zip', async (_req, res) => {
    const rootDir = process.cwd();
    const outDir = path.resolve(rootDir, 'nexora-v5', 'dist-export');
    fs.mkdirSync(outDir, { recursive: true });
    const zipFilename = 'nexora-platform-v5.zip';

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);

    const mod = (await import('archiver')) as unknown as { ZipArchive: ZipArchiveCtor };
    const archive = new mod.ZipArchive({ zlib: { level: 9 } });
    archive.on('error', (err: Error) => {
      logEvent('error', 'ZIP_EXPORT_FAILED', { message: err.message });
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to generate project archive.' });
      }
    });

    archive.pipe(res);

    const includeFiles = [
      'package.json',
      '.env.example',
      '.gitignore',
      'index.html',
      'metadata.json',
      'tsconfig.json',
      'vite.config.ts',
      'server.ts',
      'firebase-blueprint.json',
      'firestore.rules',
      'eslint.config.mjs',
      'security_spec.md',
    ];

    for (const relFile of includeFiles) {
      const fullPath = path.resolve(rootDir, relFile);
      if (fs.existsSync(fullPath)) {
        archive.file(fullPath, { name: relFile });
      }
    }

    const includeDirs = [
      'src',
      'nexora-v5/database',
      'nexora-v5/scripts',
      'nexora-v4/database',
      'nexora-v4/scripts',
      'nexora-v3/database',
      'nexora-v3/scripts',
    ];
    for (const relDir of includeDirs) {
      const fullDir = path.resolve(rootDir, relDir);
      if (fs.existsSync(fullDir)) {
        archive.directory(fullDir, relDir);
      }
    }
    for (const docRel of ['nexora-v5/README.md', 'nexora-v4/README.md', 'nexora-v3/README.md']) {
      const docPath = path.resolve(rootDir, docRel);
      if (fs.existsSync(docPath)) {
        archive.file(docPath, { name: docRel });
      }
    }

    void archive.finalize();
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    logEvent('info', 'NEXORA_SERVER_STARTED', { port: PORT, prod: IS_PROD });
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
