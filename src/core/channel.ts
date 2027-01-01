import type { ChannelAdTagStatus, VideoCategory } from './types';

export interface LocalChannelProfile {
  ownerUid: string;
  name: string;
  handle: string;
  category: VideoCategory;
  bio: string;
  customAdTagUrl?: string;
  customAdTagStatus?: ChannelAdTagStatus;
  createdAt: string;
}

export function slugifyChannelHandle(rawName: string): string {
  const cleaned = rawName
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/^[._-]+|[._-]+$/g, '');
  return cleaned.slice(0, 28);
}

export function validateChannelInput(input: {
  name: string;
  handle: string;
  bio?: string;
}): { ok: true; name: string; handle: string; bio: string } | { ok: false; error: string } {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 60) {
    return { ok: false, error: 'Channel name must be between 2 and 60 characters.' };
  }
  const normalizedHandle = slugifyChannelHandle(input.handle);
  if (normalizedHandle.length < 3 || normalizedHandle.length > 28) {
    return { ok: false, error: 'Handle must be 3–28 letters, numbers, dots, or hyphens.' };
  }
  const bio = (input.bio ?? '').trim().slice(0, 300);
  return { ok: true, name, handle: normalizedHandle, bio };
}

export function getChannelHandleForCreator(creatorName: string, creatorUid: string): string {
  const fromName = slugifyChannelHandle(creatorName.split('·')[0] || creatorName);
  if (fromName.length >= 3) return fromName;
  return slugifyChannelHandle(creatorUid) || 'channel';
}

