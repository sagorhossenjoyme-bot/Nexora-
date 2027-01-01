import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import { calculateDomainQuoteBdt, normalizeAndParseDomain, TLD_CATALOG } from './src/core/domains.ts';
import { evaluateViewRisk } from './src/core/fraud.ts';
import { calculateRevenueSplit } from './src/core/ledger.ts';
import { findExactRightsMatches, isValidSha256, isValidVastTagUrl, normalizeSha256 } from './src/core/rights.ts';
import type { ProviderReadiness, RightsReference } from './src/core/types.ts';
import { requireAuth, type AuthRequest } from './src/server/auth.ts';
import { logEvent } from './src/server/logger.ts';
import { GoogleGenAI } from '@google/genai';

type ZipArchiveCtor = new (options?: { zlib?: { level?: number } }) => import('archiver').Archiver;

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

function buildProviderReadiness(): ProviderReadiness[] {
  const hasSslCommerz = Boolean(process.env.SSLCOMMERZ_STORE_ID?.trim() && process.env.SSLCOMMERZ_STORE_PASSWORD?.trim());
  const hasBkash = Boolean(process.env.BKASH_APP_KEY?.trim() && process.env.BKASH_APP_SECRET?.trim());
  const hasGam = Boolean(process.env.GAM_VIDEO_AD_TAG?.trim());
  const hasRegistrar = Boolean(
    (process.env.RESELLERCLUB_USER_ID?.trim() && process.env.RESELLERCLUB_API_KEY?.trim()) ||
      (process.env.NAMECHEAP_API_USER?.trim() && process.env.NAMECHEAP_API_KEY?.trim()),
  );

  return [
    {
      id: 'prov_sslcommerz',
      area: 'Viewer Checkout / Collections',
      provider: 'SSLCOMMERZ',
      configured: hasSslCommerz,
      mode: hasSslCommerz ? 'sandbox_ready' : 'credentials_missing',
      honestStatus: hasSslCommerz
        ? 'Credentials detected in environment (sandbox validation required before live traffic).'
        : 'Integration-ready adapter; no live store credentials configured.',
      missingRequirements: hasSslCommerz
        ? ['Live IPN callback URL verification', 'Transaction validation UAT']
        : ['Merchant onboarding', 'Store ID & Store Password', 'Sandbox UAT & IPN validation'],
    },
    {
      id: 'prov_bkash',
      area: 'Creator Payouts / Checkout',
      provider: 'bKash Merchant & Payout API',
      configured: hasBkash,
      mode: hasBkash ? 'sandbox_ready' : 'credentials_missing',
      honestStatus: hasBkash
        ? 'bKash keys present; keep manual payout approval enabled until UAT completes.'
        : 'Manual review workflow only; bKash API credentials not connected.',
      missingRequirements: hasBkash
        ? ['Production disbursement whitelist']
        : ['bKash Merchant Integration Portal approval', 'App Key & Secret', 'Sandbox UAT'],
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
      configured: hasGam,
      mode: hasGam ? 'sandbox_ready' : 'credentials_missing',
      honestStatus: hasGam
        ? 'GAM ad tag configured; IMA SDK player verification required.'
        : 'Readiness flag only; no live video ads are served.',
      missingRequirements: hasGam
        ? ['Network IVT reconciliation']
        : ['Approved GAM publisher account', 'VAST/IMA ad tag', 'Invalid-traffic reporting'],
    },
    {
      id: 'prov_registrar',
      area: 'Domain Registration',
      provider: 'ResellerClub / Namecheap / BTCL .bd',
      configured: hasRegistrar,
      mode: hasRegistrar ? 'sandbox_ready' : 'credentials_missing',
      honestStatus: hasRegistrar
        ? 'Registrar API keys detected; .bd domains still follow BTCL verification workflow.'
        : 'Real RDAP availability lookup active; registrations create sandbox quotes only.',
      missingRequirements: hasRegistrar
        ? ['BTCL partner verification for .bd TLDs']
        : ['Reseller API credentials & deposit', 'BTCL partner/registrant NID & Trade License flow'],
    },
  ];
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
      service: 'nexora-platform-v4',
      databaseMode: 'firebase-firestore-active-postgres-blueprint-ready',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/platform/providers', (_req, res) => {
    res.json({
      providers: buildProviderReadiness(),
      tlds: TLD_CATALOG,
      postgresBlueprint: 'nexora-v3/database/001-production-schema.sql',
    });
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
    const hasLiveGateway = Boolean(
      process.env.SSLCOMMERZ_STORE_ID?.trim() && process.env.SSLCOMMERZ_STORE_PASSWORD?.trim(),
    );

    res.json({
      mode: hasLiveGateway ? 'sandbox_session_ready' : 'integration_ready_no_live_charge',
      gateway: process.env.PAYMENT_PROVIDER || 'SSLCOMMERZ',
      split,
      honestNotice:
        'No live SSLCOMMERZ or bKash transaction was executed. Live collections require merchant onboarding, sandbox UAT, and IPN validation.',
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

  app.post('/api/ads/vast-readiness', (req, res) => {
    const videoId = typeof req.body?.videoId === 'string' ? req.body.videoId.trim().slice(0, 128) : '';
    const rawFormat = req.body?.adFormat;
    const adFormat = rawFormat === 'mid_roll' || rawFormat === 'sponsor_card' ? rawFormat : 'pre_roll';
    const customVastUrl = typeof req.body?.vastTagUrl === 'string' ? req.body.vastTagUrl.trim() : '';

    if (customVastUrl && !isValidVastTagUrl(customVastUrl)) {
      res.status(400).json({
        error: 'Custom VAST tag URL must use HTTPS and cannot target localhost, loopback, or private IP ranges.',
      });
      return;
    }

    const envTag = process.env.GAM_VIDEO_AD_TAG?.trim() || '';
    const gamConfigured = Boolean(envTag);
    const provider = process.env.AD_PROVIDER || 'google-ima';

    res.json({
      videoId,
      adFormat,
      provider,
      gamConfigured,
      customTagValid: customVastUrl ? true : null,
      mode: gamConfigured ? 'sandbox_tag_configured' : 'readiness_only_no_live_ads',
      honestNotice: gamConfigured
        ? 'GAM VAST tag environment variable is present; verify IMA SDK playback & IVT filtering before enabling live traffic.'
        : 'GAM_VIDEO_AD_TAG is not configured. Ad placement configuration saves readiness metadata only—no live video ads are served.',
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
    const outDir = path.resolve(rootDir, 'nexora-v4', 'dist-export');
    fs.mkdirSync(outDir, { recursive: true });
    const zipFilename = 'nexora-platform-v4.zip';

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
    for (const docRel of ['nexora-v4/README.md', 'nexora-v3/README.md']) {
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
