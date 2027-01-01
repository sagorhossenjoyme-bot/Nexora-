import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateDomainQuoteBdt, normalizeAndParseDomain, validateDnsRecordInput } from './domains';

test('normalizeAndParseDomain distinguishes .com.bd from .bd and strips protocol', () => {
  const bd = normalizeAndParseDomain('HTTPS://www.DhakaTech.COM.BD/home');
  assert.ok(bd);
  assert.equal(bd.normalized, 'dhakatech.com.bd');
  assert.equal(bd.tld, '.com.bd');
  assert.equal(bd.pricing?.minYears, 2);

  const invalid = normalizeAndParseDomain('invalid domain with spaces');
  assert.equal(invalid, null);
});

test('calculateDomainQuoteBdt enforces BTCL 2-year minimum for .bd and .com.bd', () => {
  const quote = calculateDomainQuoteBdt('.com.bd', 1);
  assert.equal(quote.years, 2);
  assert.equal(quote.totalBdt, 2200);
  assert.equal(quote.btclRequired, true);
  assert.equal(quote.adapter, 'btcl_bd_manual');
});

test('validateDnsRecordInput validates IPv4 A records and rejects malformed IPs', () => {
  assert.equal(
    validateDnsRecordInput({
      recordType: 'A',
      host: '@',
      value: '103.145.12.40',
      ttl: 3600,
      priority: 0,
    }).ok,
    true,
  );

  assert.equal(
    validateDnsRecordInput({
      recordType: 'A',
      host: '@',
      value: '999.999.1.1',
      ttl: 3600,
      priority: 0,
    }).ok,
    false,
  );
});
