import type { RightsReference } from './types';

const SHA256_REGEX = /^[a-f0-9]{64}$/;

export function normalizeSha256(hash: string): string {
  return hash.trim().toLowerCase();
}

export function isValidSha256(hash: string): boolean {
  return SHA256_REGEX.test(normalizeSha256(hash));
}

export function findExactRightsMatches(
  candidateHash: string,
  registry: ReadonlyArray<RightsReference>,
): RightsReference[] {
  const normalized = normalizeSha256(candidateHash);
  if (!isValidSha256(normalized)) {
    return [];
  }
  return registry.filter((item) => normalizeSha256(item.sha256) === normalized);
}

export function validateMusicReleaseInput(input: {
  title: string;
  artistName: string;
  genre: string;
  rightsConfirmed: boolean;
}): { ok: boolean; error?: string } {
  if (!input.rightsConfirmed) {
    return {
      ok: false,
      error: 'You must confirm rights ownership or valid distribution licensing before creating a release.',
    };
  }
  if (input.title.trim().length < 2 || input.artistName.trim().length < 2) {
    return { ok: false, error: 'Title and artist name must be at least 2 characters.' };
  }
  if (input.genre.trim().length < 2) {
    return { ok: false, error: 'Provide a valid music genre.' };
  }
  return { ok: true };
}

export function isValidVastTagUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
