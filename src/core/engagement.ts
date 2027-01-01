export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = String(rounded % 60).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${secs}`;
  }
  return `${mins}:${secs}`;
}

export function formatCompactCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  if (count >= 1_000_000) {
    const val = (count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1);
    return `${val.replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    const val = (count / 1_000).toFixed(count >= 10_000 ? 0 : 1);
    return `${val.replace(/\.0$/, '')}K`;
  }
  return String(Math.floor(count));
}

export function toggleIdInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function stepShortIndex(currentIndex: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  const clamped = Math.max(0, Math.min(total - 1, currentIndex));
  return Math.max(0, Math.min(total - 1, clamped + delta));
}

export function validateCommentText(rawText: string): { ok: true; text: string } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (trimmed.length < 2) {
    return { ok: false, error: 'Please write at least 2 characters before posting.' };
  }
  if (trimmed.length > 500) {
    return { ok: false, error: 'Comments must be 500 characters or fewer.' };
  }
  return { ok: true, text: trimmed };
}

export function formatRelativeDate(isoDate: string, lang: 'en' | 'bn'): string {
  const parsed = Date.parse(isoDate);
  if (!Number.isFinite(parsed)) return '';
  const date = new Date(parsed);
  return date.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function resolveBaseSubscriberCount(creatorUid: string): number {
  let hash = 0;
  for (let i = 0; i < creatorUid.length; i += 1) {
    hash = (hash * 31 + creatorUid.charCodeAt(i)) % 9000;
  }
  return 1200 + hash;
}
