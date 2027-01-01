import { isValidVastTagUrl } from '../core/rights.ts';
import type {
  ProviderDiagnosticItem,
  ProviderDiagnosticReport,
  ProviderDiagnosticVar,
  ProviderReadiness,
} from '../core/types.ts';

type EnvSource = Readonly<Record<string, string | undefined>>;

function isSet(env: EnvSource, key: string): boolean {
  const raw = env[key];
  return typeof raw === 'string' && raw.trim().length > 0;
}

function getTrimmed(env: EnvSource, key: string): string {
  const raw = env[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

export function parseSandboxFlag(raw: string | undefined, defaultValue = true): boolean {
  if (!raw || !raw.trim()) return defaultValue;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'live') {
    return false;
  }
  if (normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'sandbox') {
    return true;
  }
  return defaultValue;
}

/**
 * Validates that an external partner base/callback URL uses HTTPS and does not
 * target loopback, link-local, or private network addresses.
 */
export function isSafePartnerHttpsUrl(rawUrl: string): boolean {
  if (!isValidVastTagUrl(rawUrl)) return false;
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    if (
      host === '::1' ||
      host === '[::1]' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function evaluateEnvVarPresence(env: EnvSource, keys: ReadonlyArray<string>): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const key of keys) {
    result[key] = isSet(env, key);
  }
  return result;
}

function makeVar(env: EnvSource, name: string, required: boolean, hint?: string): ProviderDiagnosticVar {
  return {
    name,
    present: isSet(env, name),
    required,
    ...(hint ? { hint } : {}),
  };
}

/**
 * Builds detailed server-side merchant/partner credential diagnostics for the
 * private CEO Dashboard. Strictly returns boolean presence flags, statuses,
 * variable names, and validation messages — never secret values, lengths, or fragments.
 */
export function buildProviderDiagnostics(env: EnvSource = process.env): ProviderDiagnosticReport {
  const checkedAt = new Date().toISOString();

  // 0. Google Merchant Center / Google Pay (default temporary merchant preference)
  const gmId = isSet(env, 'GOOGLE_MERCHANT_ID');
  const gpayMerchantId = isSet(env, 'GOOGLE_PAY_MERCHANT_ID');
  const gpayMerchantName = isSet(env, 'GOOGLE_PAY_MERCHANT_NAME');
  const gmFeedRaw = getTrimmed(env, 'GOOGLE_MERCHANT_FEED_URL');
  const gmSandbox = parseSandboxFlag(env.GOOGLE_MERCHANT_SANDBOX, true);
  const gmFormatIssues: string[] = [];
  if (gmFeedRaw && !isSafePartnerHttpsUrl(gmFeedRaw)) {
    gmFormatIssues.push('GOOGLE_MERCHANT_FEED_URL must be a public HTTPS URL (no localhost or private IP).');
  }
  const gmHasCore = gmId || gpayMerchantId;
  const gmConfigured = gmHasCore && gmFormatIssues.length === 0;
  const gmAnySet = gmHasCore || gpayMerchantName || Boolean(gmFeedRaw);
  const gmStatus: ProviderDiagnosticItem['statusCode'] = gmConfigured
    ? 'configured'
    : gmAnySet
      ? 'partial'
      : 'missing';

  const googleMerchantItem: ProviderDiagnosticItem = {
    id: 'prov_google_merchant',
    area: 'Primary Merchant / Google Pay & Storefront',
    provider: 'Google Merchant Center / Google Pay',
    configured: gmConfigured,
    mode: gmConfigured ? 'sandbox_ready' : 'credentials_missing',
    statusCode: gmStatus,
    environment: gmConfigured ? (gmSandbox ? 'sandbox' : 'live') : 'unconfigured',
    honestStatus: gmConfigured
      ? gmSandbox
        ? 'Google Merchant/Pay ID detected (TEST/sandbox mode). Complete merchant verification before switching GOOGLE_MERCHANT_SANDBOX=false.'
        : 'Google Merchant/Pay ID detected (PRODUCTION flag enabled). Confirm Google Pay Business Console approval before live charges.'
      : gmFormatIssues.length > 0
        ? 'Google Merchant feed URL failed HTTPS validation.'
        : gmAnySet
          ? 'Partial Google Merchant fields detected; add GOOGLE_MERCHANT_ID or GOOGLE_PAY_MERCHANT_ID.'
          : 'Selected as temporary default merchant slot. No live Google Merchant ID connected yet — replace anytime in Settings → Secrets.',
    vars: [
      makeVar(env, 'GOOGLE_MERCHANT_ID', false, 'Google Merchant Center ID (optional for feed/catalog)'),
      makeVar(env, 'GOOGLE_PAY_MERCHANT_ID', true, 'Google Pay Business Console Merchant ID'),
      makeVar(env, 'GOOGLE_PAY_MERCHANT_NAME', false, 'Public display name shown at checkout'),
      makeVar(env, 'GOOGLE_MERCHANT_FEED_URL', false, 'Optional HTTPS product/feed URL'),
      makeVar(env, 'GOOGLE_MERCHANT_SANDBOX', false, 'true for TEST mode, false for PRODUCTION'),
    ],
    formatIssues: gmFormatIssues,
    missingRequirements: gmConfigured
      ? gmSandbox
        ? ['Google Pay Business Console TEST-to-PRODUCTION approval']
        : ['Merchant settlement verification']
      : ['Google Merchant Center / Google Pay Business Console onboarding', 'GOOGLE_PAY_MERCHANT_ID or GOOGLE_MERCHANT_ID'],
    docsHintEn: 'Selected as your active temporary merchant slot. Add real Google Merchant IDs in Settings → Secrets or switch provider in Platform Settings anytime.',
    docsHintBn: 'বর্তমানে এটি অস্থায়ী ডিফল্ট মার্চেন্ট হিসেবে সেট আছে। আসল Google Merchant ID পেলে Settings → Secrets-এ বসান অথবা Platform Settings থেকে যেকোনো সময় অন্য গেটওয়ে নির্বাচন করুন।',
  };

  // 1. SSLCOMMERZ
  const sslStoreId = isSet(env, 'SSLCOMMERZ_STORE_ID');
  const sslStorePass = isSet(env, 'SSLCOMMERZ_STORE_PASSWORD');
  const sslIpnRaw = getTrimmed(env, 'SSLCOMMERZ_IPN_URL');
  const sslSandbox = parseSandboxFlag(env.SSLCOMMERZ_SANDBOX, true);
  const sslFormatIssues: string[] = [];
  if (sslIpnRaw && !isSafePartnerHttpsUrl(sslIpnRaw)) {
    sslFormatIssues.push('SSLCOMMERZ_IPN_URL must be a public HTTPS URL (no localhost or private IP).');
  }
  const sslConfigured = sslStoreId && sslStorePass && sslFormatIssues.length === 0;
  const sslAnySet = sslStoreId || sslStorePass || Boolean(sslIpnRaw);
  const sslStatus: ProviderDiagnosticItem['statusCode'] = sslConfigured
    ? 'configured'
    : sslAnySet
      ? 'partial'
      : 'missing';

  const sslItem: ProviderDiagnosticItem = {
    id: 'prov_sslcommerz',
    area: 'Viewer Checkout / Collections',
    provider: 'SSLCOMMERZ',
    configured: sslConfigured,
    mode: sslConfigured ? 'sandbox_ready' : 'credentials_missing',
    statusCode: sslStatus,
    environment: sslConfigured ? (sslSandbox ? 'sandbox' : 'live') : 'unconfigured',
    honestStatus: sslConfigured
      ? sslSandbox
        ? 'Store credentials detected (sandbox mode). Complete IPN & UAT verification before switching SSLCOMMERZ_SANDBOX=false.'
        : 'Store credentials detected (live flag enabled). Ensure IPN signature verification and merchant settlement UAT are complete.'
      : sslFormatIssues.length > 0
        ? 'SSLCOMMERZ credentials have a format issue that must be fixed in server environment variables.'
        : sslAnySet
          ? 'Partial SSLCOMMERZ credentials detected; add both SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD.'
          : 'Integration-ready adapter; no merchant store credentials configured in server environment.',
    vars: [
      makeVar(env, 'SSLCOMMERZ_STORE_ID', true, 'Merchant Store ID'),
      makeVar(env, 'SSLCOMMERZ_STORE_PASSWORD', true, 'Merchant Store Password'),
      makeVar(env, 'SSLCOMMERZ_SANDBOX', false, 'true for sandbox, false for live'),
      makeVar(env, 'SSLCOMMERZ_IPN_URL', false, 'Public HTTPS IPN callback URL'),
    ],
    formatIssues: sslFormatIssues,
    missingRequirements: sslConfigured
      ? sslIpnRaw
        ? ['Transaction validation UAT']
        : ['SSLCOMMERZ_IPN_URL callback configuration', 'Transaction validation UAT']
      : ['Merchant onboarding', 'SSLCOMMERZ_STORE_ID & SSLCOMMERZ_STORE_PASSWORD', 'Sandbox UAT & IPN validation'],
    docsHintEn: 'Add SSLCOMMERZ keys in hosting/AI Studio Settings → Secrets and restart the server.',
    docsHintBn: 'SSLCOMMERZ কীগুলো Settings → Secrets বা সার্ভার .env-এ যুক্ত করে সার্ভার রিস্টার্ট করুন।',
  };

  // 2. bKash Merchant & Payout API
  const bkashKey = isSet(env, 'BKASH_APP_KEY');
  const bkashSecret = isSet(env, 'BKASH_APP_SECRET');
  const bkashUser = isSet(env, 'BKASH_USERNAME');
  const bkashPass = isSet(env, 'BKASH_PASSWORD');
  const bkashBaseRaw = getTrimmed(env, 'BKASH_BASE_URL');
  const bkashSandbox = parseSandboxFlag(env.BKASH_SANDBOX, true);
  const bkashFormatIssues: string[] = [];
  if (bkashBaseRaw && !isSafePartnerHttpsUrl(bkashBaseRaw)) {
    bkashFormatIssues.push('BKASH_BASE_URL must be a public HTTPS URL (no localhost or private IP).');
  }
  const bkashConfigured = bkashKey && bkashSecret && bkashFormatIssues.length === 0;
  const bkashAnySet = bkashKey || bkashSecret || bkashUser || bkashPass || Boolean(bkashBaseRaw);
  const bkashStatus: ProviderDiagnosticItem['statusCode'] = bkashConfigured
    ? 'configured'
    : bkashAnySet
      ? 'partial'
      : 'missing';

  const bkashItem: ProviderDiagnosticItem = {
    id: 'prov_bkash',
    area: 'Creator Payouts / Checkout',
    provider: 'bKash Merchant & Payout API',
    configured: bkashConfigured,
    mode: bkashConfigured ? 'sandbox_ready' : 'credentials_missing',
    statusCode: bkashStatus,
    environment: bkashConfigured ? (bkashSandbox ? 'sandbox' : 'live') : 'unconfigured',
    honestStatus: bkashConfigured
      ? 'bKash app credentials detected; keep manual payout approval enabled until UAT and disbursement whitelist complete.'
      : bkashFormatIssues.length > 0
        ? 'bKash URL format check failed. Update BKASH_BASE_URL to a valid public HTTPS endpoint.'
        : bkashAnySet
          ? 'Partial bKash credentials detected; both BKASH_APP_KEY and BKASH_APP_SECRET are required.'
          : 'Manual review workflow only; bKash API credentials not configured.',
    vars: [
      makeVar(env, 'BKASH_APP_KEY', true, 'Merchant Portal App Key'),
      makeVar(env, 'BKASH_APP_SECRET', true, 'Merchant Portal App Secret'),
      makeVar(env, 'BKASH_USERNAME', false, 'Tokenized API Username'),
      makeVar(env, 'BKASH_PASSWORD', false, 'Tokenized API Password'),
      makeVar(env, 'BKASH_BASE_URL', false, 'Public HTTPS API Base URL'),
      makeVar(env, 'BKASH_SANDBOX', false, 'true for sandbox, false for live'),
    ],
    formatIssues: bkashFormatIssues,
    missingRequirements: bkashConfigured
      ? bkashUser && bkashPass
        ? ['Production disbursement whitelist']
        : ['BKASH_USERNAME & BKASH_PASSWORD for tokenized checkout', 'Production disbursement whitelist']
      : ['bKash Merchant Integration Portal approval', 'BKASH_APP_KEY & BKASH_APP_SECRET', 'Sandbox UAT'],
    docsHintEn: 'Obtain tokenized checkout/disbursement keys from the bKash Merchant Portal.',
    docsHintBn: 'bKash Merchant Portal থেকে অ্যাপ কী ও সিক্রেট নিয়ে Settings → Secrets-এ যোগ করুন।',
  };

  // 3. Nagad / Rocket / Bank MFS Partners
  const nagadId = isSet(env, 'NAGAD_MERCHANT_ID');
  const nagadPub = isSet(env, 'NAGAD_PUBLIC_KEY');
  const nagadPriv = isSet(env, 'NAGAD_PRIVATE_KEY');
  const nagadBaseRaw = getTrimmed(env, 'NAGAD_BASE_URL');
  const nagadSandbox = parseSandboxFlag(env.NAGAD_SANDBOX, true);
  const nagadFormatIssues: string[] = [];
  if (nagadBaseRaw && !isSafePartnerHttpsUrl(nagadBaseRaw)) {
    nagadFormatIssues.push('NAGAD_BASE_URL must be a public HTTPS URL (no localhost or private IP).');
  }
  const nagadAllRequired = nagadId && nagadPub && nagadPriv && nagadFormatIssues.length === 0;
  const nagadAnySet = nagadId || nagadPub || nagadPriv || Boolean(nagadBaseRaw);
  const nagadStatus: ProviderDiagnosticItem['statusCode'] = nagadAllRequired
    ? 'configured'
    : nagadAnySet
      ? 'partial'
      : 'manual';

  const nagadItem: ProviderDiagnosticItem = {
    id: 'prov_nagad_bank',
    area: 'Nagad / Rocket / Bank Payouts',
    provider: 'Nagad / Bangladesh Bank MFS',
    configured: nagadAllRequired,
    mode: nagadAllRequired ? 'sandbox_ready' : 'manual_workflow',
    statusCode: nagadStatus,
    environment: nagadAllRequired ? (nagadSandbox ? 'sandbox' : 'live') : 'manual',
    honestStatus: nagadAllRequired
      ? 'Nagad merchant credentials detected; keep bank/Rocket batches under manual finance review until UAT completes.'
      : nagadFormatIssues.length > 0
        ? 'Nagad endpoint format issue detected. Check NAGAD_BASE_URL.'
        : nagadAnySet
          ? 'Partial Nagad credentials detected; merchant ID, public key, and private key are all required.'
          : 'Manual finance batch review only; no automated disbursement API connected.',
    vars: [
      makeVar(env, 'NAGAD_MERCHANT_ID', true, 'Nagad Merchant ID'),
      makeVar(env, 'NAGAD_PUBLIC_KEY', true, 'Nagad PG Public Key'),
      makeVar(env, 'NAGAD_PRIVATE_KEY', true, 'Merchant Signing Private Key'),
      makeVar(env, 'NAGAD_BASE_URL', false, 'Public HTTPS API Base URL'),
      makeVar(env, 'NAGAD_SANDBOX', false, 'true for sandbox, false for live'),
    ],
    formatIssues: nagadFormatIssues,
    missingRequirements: nagadAllRequired
      ? ['Acquirer settlement reconciliation', 'Tax withholding schedule']
      : ['Acquirer disbursement agreement', 'NAGAD_MERCHANT_ID, NAGAD_PUBLIC_KEY & NAGAD_PRIVATE_KEY'],
    docsHintEn: 'Rocket & bank payouts remain manual batch review until acquirer disbursement APIs are contracted.',
    docsHintBn: 'রকেট ও ব্যাংক পেআউট আপাতত ম্যানুয়াল রিভিউ মোডে থাকবে; নগদ API কীগুলো পেলে Secrets-এ যোগ করুন।',
  };

  // 4. Google Ad Manager / IMA
  const gamRaw = getTrimmed(env, 'GAM_VIDEO_AD_TAG');
  const gamSet = Boolean(gamRaw);
  const gamFormatIssues: string[] = [];
  if (gamSet && !isValidVastTagUrl(gamRaw)) {
    gamFormatIssues.push('GAM_VIDEO_AD_TAG must be a valid public HTTPS VAST/IMA URL.');
  }
  const gamConfigured = gamSet && gamFormatIssues.length === 0;
  const gamStatus: ProviderDiagnosticItem['statusCode'] = gamConfigured
    ? 'configured'
    : gamSet
      ? 'partial'
      : 'missing';

  const gamItem: ProviderDiagnosticItem = {
    id: 'prov_gam',
    area: 'Video Advertising (Platform Default Fallback)',
    provider: 'Google Ad Manager / IMA',
    configured: gamConfigured,
    mode: gamConfigured ? 'sandbox_ready' : 'credentials_missing',
    statusCode: gamStatus,
    environment: gamConfigured ? 'sandbox' : 'unconfigured',
    honestStatus: gamConfigured
      ? 'Platform default HTTPS GAM tag detected; approved creator channel tags take priority when enabled.'
      : gamFormatIssues.length > 0
        ? 'GAM_VIDEO_AD_TAG is present but failed HTTPS URL validation.'
        : 'Optional platform fallback only — individual channel owners can submit their own VAST/GAM tag in Creator Studio for CEO approval.',
    vars: [
      makeVar(env, 'GAM_VIDEO_AD_TAG', false, 'Optional platform default HTTPS VAST/IMA tag'),
      makeVar(env, 'AD_PROVIDER', false, 'Default: google-ima'),
    ],
    formatIssues: gamFormatIssues,
    missingRequirements: gamConfigured
      ? ['Network IVT reconciliation']
      : ['Optional: add platform fallback tag, or approve creator-submitted tags in Creator Management'],
    docsHintEn: 'Creators submit their own HTTPS VAST/GAM tag in Creator Studio; CEO approves them in Creator Management. GAM_VIDEO_AD_TAG is only the optional platform fallback.',
    docsHintBn: 'যে চ্যানেল খুলবে সে Creator Studio থেকে নিজস্ব HTTPS VAST/GAM ট্যাগ জমা দেবে এবং আপনি (CEO) অনুমোদন করবেন। GAM_VIDEO_AD_TAG শুধু প্ল্যাটফর্মের ঐচ্ছিক ডিফল্ট/ব্যাকআপ ট্যাগ।',
  };

  // 5. Domain Registrars (ResellerClub / Namecheap / BTCL .bd)
  const rcUser = isSet(env, 'RESELLERCLUB_USER_ID');
  const rcKey = isSet(env, 'RESELLERCLUB_API_KEY');
  const ncUser = isSet(env, 'NAMECHEAP_API_USER');
  const ncKey = isSet(env, 'NAMECHEAP_API_KEY');
  const btclId = isSet(env, 'BTCL_PARTNER_ID');
  const btclKey = isSet(env, 'BTCL_API_KEY');

  const hasRc = rcUser && rcKey;
  const hasNc = ncUser && ncKey;
  const hasAnyRegistrar = hasRc || hasNc;
  const partialRegistrar =
    !hasAnyRegistrar && (rcUser || rcKey || ncUser || ncKey || btclId || btclKey);
  const registrarStatus: ProviderDiagnosticItem['statusCode'] = hasAnyRegistrar
    ? 'configured'
    : partialRegistrar
      ? 'partial'
      : 'missing';

  const registrarItem: ProviderDiagnosticItem = {
    id: 'prov_registrar',
    area: 'Domain Registration',
    provider: 'ResellerClub / Namecheap / BTCL .bd',
    configured: hasAnyRegistrar,
    mode: hasAnyRegistrar ? 'sandbox_ready' : 'credentials_missing',
    statusCode: registrarStatus,
    environment: hasAnyRegistrar ? 'sandbox' : 'unconfigured',
    honestStatus: hasAnyRegistrar
      ? 'Registrar API pair detected; .bd domains still follow BTCL NID/Trade License verification workflow.'
      : partialRegistrar
        ? 'Incomplete registrar credentials detected; provide both User ID and API Key for ResellerClub or Namecheap.'
        : 'Real RDAP availability lookup active; registrations create sandbox quotes only.',
    vars: [
      makeVar(env, 'RESELLERCLUB_USER_ID', false, 'ResellerClub Auth User ID (pair)'),
      makeVar(env, 'RESELLERCLUB_API_KEY', false, 'ResellerClub API Key (pair)'),
      makeVar(env, 'NAMECHEAP_API_USER', false, 'Namecheap API Username (pair)'),
      makeVar(env, 'NAMECHEAP_API_KEY', false, 'Namecheap API Key (pair)'),
      makeVar(env, 'BTCL_PARTNER_ID', false, 'Optional BTCL .bd Partner ID'),
      makeVar(env, 'BTCL_API_KEY', false, 'Optional BTCL .bd Partner Key'),
    ],
    formatIssues: [],
    missingRequirements: hasAnyRegistrar
      ? btclId && btclKey
        ? ['BTCL .bd registrant document verification']
        : ['BTCL partner verification for .bd TLDs']
      : ['Reseller API credentials & deposit (ResellerClub or Namecheap)', 'BTCL partner/registrant NID & Trade License flow'],
    docsHintEn: 'Configure either ResellerClub OR Namecheap credential pair for automated international TLDs.',
    docsHintBn: 'আন্তর্জাতিক ডোমেইনের জন্য ResellerClub অথবা Namecheap যেকোনো এক জোড়া কী যুক্ত করুন।',
  };

  const providers = [googleMerchantItem, sslItem, bkashItem, nagadItem, gamItem, registrarItem];
  const summary = {
    total: providers.length,
    configured: providers.filter((p) => p.statusCode === 'configured').length,
    partial: providers.filter((p) => p.statusCode === 'partial').length,
    missing: providers.filter((p) => p.statusCode === 'missing').length,
    manual: providers.filter((p) => p.statusCode === 'manual').length,
  };

  return { checkedAt, summary, providers };
}

/**
 * Returns the compact public-safe readiness list (no diagnostics internals).
 */
export function buildProviderReadiness(env: EnvSource = process.env): ProviderReadiness[] {
  return buildProviderDiagnostics(env).providers.map((item) => ({
    id: item.id,
    area: item.area,
    provider: item.provider,
    configured: item.configured,
    mode: item.mode,
    honestStatus: item.honestStatus,
    missingRequirements: item.missingRequirements,
  }));
}
