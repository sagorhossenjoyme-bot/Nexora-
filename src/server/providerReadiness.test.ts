import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProviderDiagnostics,
  buildProviderReadiness,
  evaluateEnvVarPresence,
  isSafePartnerHttpsUrl,
  parseSandboxFlag,
} from './providerReadiness.ts';

test('empty env marks payment/ad/registrar providers unconfigured and Nagad manual', () => {
  const report = buildProviderDiagnostics({});
  assert.equal(report.summary.total, 6);
  assert.equal(report.summary.configured, 0);
  assert.equal(report.summary.partial, 0);
  assert.equal(report.summary.missing, 5);
  assert.equal(report.summary.manual, 1);

  const byId = new Map(report.providers.map((p) => [p.id, p]));
  assert.equal(byId.get('prov_google_merchant')?.statusCode, 'missing');
  assert.equal(byId.get('prov_sslcommerz')?.statusCode, 'missing');
  assert.equal(byId.get('prov_bkash')?.statusCode, 'missing');
  assert.equal(byId.get('prov_nagad_bank')?.statusCode, 'manual');
  assert.equal(byId.get('prov_gam')?.statusCode, 'missing');
  assert.equal(byId.get('prov_registrar')?.statusCode, 'missing');
});

test('partial credentials are reported honestly as partial', () => {
  const report = buildProviderDiagnostics({
    SSLCOMMERZ_STORE_ID: 'store_only_id',
    BKASH_APP_KEY: 'app_key_only',
    RESELLERCLUB_USER_ID: 'rc_only',
    NAGAD_MERCHANT_ID: 'nagad_only',
  });
  const byId = new Map(report.providers.map((p) => [p.id, p]));
  assert.equal(byId.get('prov_sslcommerz')?.statusCode, 'partial');
  assert.equal(byId.get('prov_sslcommerz')?.configured, false);
  assert.equal(byId.get('prov_bkash')?.statusCode, 'partial');
  assert.equal(byId.get('prov_registrar')?.statusCode, 'partial');
  assert.equal(byId.get('prov_nagad_bank')?.statusCode, 'partial');
});

test('invalid non-HTTPS or localhost partner URLs are flagged as format issues', () => {
  assert.equal(isSafePartnerHttpsUrl('http://example.com/ipn'), false);
  assert.equal(isSafePartnerHttpsUrl('https://localhost:3000/ipn'), false);
  assert.equal(isSafePartnerHttpsUrl('https://172.16.0.5/api'), false);
  assert.equal(isSafePartnerHttpsUrl('https://securepay.sslcommerz.com/ipn'), true);

  const report = buildProviderDiagnostics({
    GOOGLE_PAY_MERCHANT_ID: 'gp_id',
    GOOGLE_MERCHANT_FEED_URL: 'http://insecure.example/feed.xml',
    SSLCOMMERZ_STORE_ID: 'sid',
    SSLCOMMERZ_STORE_PASSWORD: 'spass',
    SSLCOMMERZ_IPN_URL: 'http://insecure.example/ipn',
    GAM_VIDEO_AD_TAG: 'http://localhost:8080/vast.xml',
  });
  const byId = new Map(report.providers.map((p) => [p.id, p]));
  assert.equal(byId.get('prov_google_merchant')?.configured, false);
  assert.equal(byId.get('prov_google_merchant')?.formatIssues.length, 1);
  assert.equal(byId.get('prov_sslcommerz')?.configured, false);
  assert.equal(byId.get('prov_sslcommerz')?.formatIssues.length, 1);
  assert.equal(byId.get('prov_gam')?.configured, false);
  assert.equal(byId.get('prov_gam')?.formatIssues.length, 1);
});

test('complete env marks providers configured and strictly never leaks secret values', () => {
  const secretToken = 'SUPER_SECRET_VALUE_DO_NOT_LEAK_998877';
  const fakeEnv = {
    GOOGLE_MERCHANT_ID: `gm_${secretToken}`,
    GOOGLE_PAY_MERCHANT_ID: `gp_${secretToken}`,
    GOOGLE_PAY_MERCHANT_NAME: 'NEXORA Test',
    GOOGLE_MERCHANT_FEED_URL: 'https://nexora.tube/merchant-feed.xml',
    GOOGLE_MERCHANT_SANDBOX: 'true',
    SSLCOMMERZ_STORE_ID: `id_${secretToken}`,
    SSLCOMMERZ_STORE_PASSWORD: `pw_${secretToken}`,
    SSLCOMMERZ_SANDBOX: 'false',
    SSLCOMMERZ_IPN_URL: 'https://nexora.tube/api/payments/ipn',
    BKASH_APP_KEY: `bk_${secretToken}`,
    BKASH_APP_SECRET: `bs_${secretToken}`,
    BKASH_SANDBOX: 'true',
    NAGAD_MERCHANT_ID: `nm_${secretToken}`,
    NAGAD_PUBLIC_KEY: `np_${secretToken}`,
    NAGAD_PRIVATE_KEY: `nr_${secretToken}`,
    NAGAD_BASE_URL: 'https://api.mynagad.com',
    GAM_VIDEO_AD_TAG: 'https://pubads.g.doubleclick.net/gampad/ads?sz=640x480',
    NAMECHEAP_API_USER: `nc_${secretToken}`,
    NAMECHEAP_API_KEY: `nk_${secretToken}`,
  };

  const report = buildProviderDiagnostics(fakeEnv);
  assert.equal(report.summary.configured, 6);
  assert.equal(report.summary.missing, 0);

  const byId = new Map(report.providers.map((p) => [p.id, p]));
  assert.equal(byId.get('prov_google_merchant')?.environment, 'sandbox');
  assert.equal(byId.get('prov_sslcommerz')?.environment, 'live');
  assert.equal(byId.get('prov_bkash')?.environment, 'sandbox');

  const serialized = JSON.stringify(report);
  assert.equal(serialized.includes(secretToken), false);

  const publicList = buildProviderReadiness(fakeEnv);
  assert.equal(publicList.length, 6);
  assert.equal(JSON.stringify(publicList).includes(secretToken), false);
});

test('parseSandboxFlag and evaluateEnvVarPresence behave cleanly', () => {
  assert.equal(parseSandboxFlag(undefined, true), true);
  assert.equal(parseSandboxFlag('false', true), false);
  assert.equal(parseSandboxFlag('live', true), false);
  assert.equal(parseSandboxFlag('true', false), true);
  assert.deepEqual(
    evaluateEnvVarPresence({ A: 'val', B: '   ', C: undefined }, ['A', 'B', 'C']),
    { A: true, B: false, C: false },
  );
});
