import type { DnsRecordType, RegistrarAdapter } from './types';

export interface TldPricing {
  tld: string;
  annualPriceBdt: number;
  renewalPriceBdt: number;
  minYears: number;
  adapter: RegistrarAdapter;
  btclRequired: boolean;
  notesEn: string;
  notesBn: string;
}

export const TLD_CATALOG: ReadonlyArray<TldPricing> = [
  {
    tld: '.com',
    annualPriceBdt: 1650,
    renewalPriceBdt: 1790,
    minYears: 1,
    adapter: 'resellerclub_adapter',
    btclRequired: false,
    notesEn: 'ICANN gTLD via ResellerClub/Namecheap adapter',
    notesBn: 'ResellerClub/Namecheap অ্যাডাপ্টারের মাধ্যমে ICANN gTLD',
  },
  {
    tld: '.net',
    annualPriceBdt: 1850,
    renewalPriceBdt: 1950,
    minYears: 1,
    adapter: 'resellerclub_adapter',
    btclRequired: false,
    notesEn: 'Network & infrastructure gTLD',
    notesBn: 'নেটওয়ার্ক ও অবকাঠামোর জন্য gTLD',
  },
  {
    tld: '.org',
    annualPriceBdt: 1750,
    renewalPriceBdt: 1890,
    minYears: 1,
    adapter: 'namecheap_adapter',
    btclRequired: false,
    notesEn: 'Organizations & nonprofits',
    notesBn: 'সংগঠন ও অলাভজনক প্রতিষ্ঠানের জন্য',
  },
  {
    tld: '.io',
    annualPriceBdt: 6200,
    renewalPriceBdt: 6500,
    minYears: 1,
    adapter: 'namecheap_adapter',
    btclRequired: false,
    notesEn: 'Tech & SaaS startup standard',
    notesBn: 'টেক ও SaaS স্টার্টআপের জনপ্রিয় এক্সটেনশন',
  },
  {
    tld: '.dev',
    annualPriceBdt: 2400,
    renewalPriceBdt: 2550,
    minYears: 1,
    adapter: 'resellerclub_adapter',
    btclRequired: false,
    notesEn: 'HTTPS-enforced HSTS developer TLD',
    notesBn: 'HTTPS-বাধ্যতামূলক ডেভেলপার ডোমেইন',
  },
  {
    tld: '.com.bd',
    annualPriceBdt: 1100,
    renewalPriceBdt: 1100,
    minYears: 2,
    adapter: 'btcl_bd_manual',
    btclRequired: true,
    notesEn: 'BTCL ccTLD · 2-year minimum · NID/Trade License/TIN required',
    notesBn: 'BTCL ccTLD · সর্বনিম্ন ২ বছর · NID/ট্রেড লাইসেন্স/TIN প্রয়োজন',
  },
  {
    tld: '.bd',
    annualPriceBdt: 1500,
    renewalPriceBdt: 1500,
    minYears: 2,
    adapter: 'btcl_bd_manual',
    btclRequired: true,
    notesEn: 'Direct .bd registry · 2-year minimum · BTCL verification mandatory',
    notesBn: 'সরাসরি .bd রেজিস্ট্রি · সর্বনিম্ন ২ বছর · BTCL যাচাইকরণ বাধ্যতামূলক',
  },
  {
    tld: '.xyz',
    annualPriceBdt: 550,
    renewalPriceBdt: 1650,
    minYears: 1,
    adapter: 'namecheap_adapter',
    btclRequired: false,
    notesEn: 'Introductory multi-purpose gTLD',
    notesBn: 'সাশ্রয়ী বহুমুখী gTLD ডোমেইন',
  },
];

export interface ParsedDomain {
  normalized: string;
  label: string;
  tld: string;
  pricing: TldPricing | null;
}

const LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeAndParseDomain(rawInput: string): ParsedDomain | null {
  const cleaned = rawInput
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0];

  if (!cleaned || cleaned.length > 253 || !cleaned.includes('.')) {
    return null;
  }

  // Match longest TLD first (e.g. .com.bd before .bd)
  const sortedTlds = [...TLD_CATALOG].sort((a, b) => b.tld.length - a.tld.length);
  for (const item of sortedTlds) {
    if (cleaned.endsWith(item.tld)) {
      const label = cleaned.slice(0, cleaned.length - item.tld.length);
      if (!LABEL_REGEX.test(label)) {
        return null;
      }
      return {
        normalized: `${label}${item.tld}`,
        label,
        tld: item.tld,
        pricing: item,
      };
    }
  }

  const parts = cleaned.split('.');
  if (parts.length < 2) return null;
  const label = parts[0];
  const tld = `.${parts.slice(1).join('.')}`;
  if (!LABEL_REGEX.test(label)) return null;

  return {
    normalized: cleaned,
    label,
    tld,
    pricing: null,
  };
}

export function calculateDomainQuoteBdt(tld: string, requestedYears: number): {
  years: number;
  annualPriceBdt: number;
  totalBdt: number;
  btclRequired: boolean;
  adapter: RegistrarAdapter;
} {
  const catalogEntry = TLD_CATALOG.find((t) => t.tld === tld) ?? TLD_CATALOG[0];
  const years = Math.max(catalogEntry.minYears, Math.min(10, Math.floor(requestedYears || catalogEntry.minYears)));
  return {
    years,
    annualPriceBdt: catalogEntry.annualPriceBdt,
    totalBdt: catalogEntry.annualPriceBdt * years,
    btclRequired: catalogEntry.btclRequired,
    adapter: catalogEntry.adapter,
  };
}

const IPV4_REGEX = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_REGEX = /^[0-9a-fA-F:]+$/;
const HOSTNAME_REGEX = /^(@|\*|[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+)*)$/;

export function validateDnsRecordInput(input: {
  recordType: DnsRecordType;
  host: string;
  value: string;
  ttl: number;
  priority: number;
}): { ok: boolean; error?: string } {
  const host = input.host.trim();
  const value = input.value.trim();

  if (!HOSTNAME_REGEX.test(host)) {
    return { ok: false, error: 'Host must be @, *, or a valid DNS label (e.g., www, mail).' };
  }
  if (!Number.isInteger(input.ttl) || input.ttl < 60 || input.ttl > 86400) {
    return { ok: false, error: 'TTL must be an integer between 60 and 86400 seconds.' };
  }
  if (!Number.isInteger(input.priority) || input.priority < 0 || input.priority > 65535) {
    return { ok: false, error: 'Priority must be between 0 and 65535.' };
  }

  switch (input.recordType) {
    case 'A':
      if (!IPV4_REGEX.test(value)) {
        return { ok: false, error: 'A record value must be a valid IPv4 address (e.g., 103.145.12.10).' };
      }
      break;
    case 'AAAA':
      if (!value.includes(':') || !IPV6_REGEX.test(value)) {
        return { ok: false, error: 'AAAA record value must be a valid IPv6 address.' };
      }
      break;
    case 'CNAME':
    case 'NS':
    case 'MX':
      if (value.length < 3 || !value.includes('.')) {
        return { ok: false, error: `${input.recordType} record target must be a valid domain hostname.` };
      }
      break;
    case 'TXT':
      if (value.length < 1 || value.length > 512) {
        return { ok: false, error: 'TXT record value must be between 1 and 512 characters.' };
      }
      break;
    case 'SRV':
      if (value.length < 3) {
        return { ok: false, error: 'SRV record value cannot be empty.' };
      }
      break;
  }

  return { ok: true };
}
