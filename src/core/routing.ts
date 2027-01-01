export type PublicRouteKey =
  | 'home'
  | 'explore'
  | 'shorts'
  | 'watch'
  | 'channel'
  | 'channels'
  | 'music'
  | 'copyright'
  | 'domains'
  | 'account'
  | 'about'
  | 'terms'
  | 'privacy';

export type StudioSectionKey =
  | 'dashboard'
  | 'content'
  | 'insights'
  | 'community'
  | 'copyright'
  | 'earn'
  | 'customisation'
  | 'audio';

export type CeoSectionKey =
  | 'overview'
  | 'users'
  | 'creators'
  | 'revenue'
  | 'payments'
  | 'copyright'
  | 'complaints'
  | 'audit'
  | 'admins'
  | 'settings';

export type ParsedAppRoute =
  | { surface: 'public'; publicRoute: PublicRouteKey; normalizedPath: string; mediaId?: string; channelHandle?: string }
  | { surface: 'studio'; studioSection: StudioSectionKey; normalizedPath: string }
  | { surface: 'ceo'; ceoSection: CeoSectionKey; normalizedPath: string };

const PUBLIC_PATHS: Record<string, PublicRouteKey> = {
  '/': 'home',
  '/explore': 'explore',
  '/shorts': 'shorts',
  '/watch': 'watch',
  '/channels': 'channels',
  '/music': 'music',
  '/copyright': 'copyright',
  '/domains': 'domains',
  '/account': 'account',
  '/about': 'about',
  '/terms': 'terms',
  '/privacy': 'privacy',
};

const STUDIO_SECTION_PATHS: Record<string, StudioSectionKey> = {
  '/studio': 'dashboard',
  '/studio/dashboard': 'dashboard',
  '/studio/content': 'content',
  '/studio/insights': 'insights',
  '/studio/analytics': 'insights',
  '/studio/community': 'community',
  '/studio/copyright': 'copyright',
  '/studio/detection': 'copyright',
  '/studio/earn': 'earn',
  '/studio/customisation': 'customisation',
  '/studio/customization': 'customisation',
  '/studio/audio': 'audio',
  '/creator': 'dashboard',
};

const CEO_SECTION_PATHS: Record<string, CeoSectionKey> = {
  '/ce': 'overview',
  '/ce/overview': 'overview',
  '/ce/users': 'users',
  '/ce/creators': 'creators',
  '/ce/revenue': 'revenue',
  '/ce/payments': 'payments',
  '/ce/copyright': 'copyright',
  '/ce/complaints': 'complaints',
  '/ce/audit': 'audit',
  '/ce/admins': 'admins',
  '/ce/settings': 'settings',
};

export function normalizePathname(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!clean || clean === '/') return '/';
  const collapsed = clean.replace(/\/+/g, '/').replace(/\/$/, '');
  return collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
}

export function isCeoPath(rawPath: string): boolean {
  const normalized = normalizePathname(rawPath);
  return normalized === '/ce' || normalized.startsWith('/ce/');
}

export function isStudioPath(rawPath: string): boolean {
  const normalized = normalizePathname(rawPath);
  return normalized === '/studio' || normalized.startsWith('/studio/') || normalized === '/creator' || normalized.startsWith('/creator/');
}

function extractRawSegment(rawPath: string, prefix: string): string | undefined {
  const withoutQuery = (rawPath || '/').split('?')[0].split('#')[0].trim();
  const collapsed = withoutQuery.replace(/\/+/g, '/').replace(/\/$/, '');
  if (!collapsed.toLowerCase().startsWith(`${prefix}/`)) return undefined;
  const rest = collapsed.slice(prefix.length + 1);
  if (!rest || rest.includes('/')) return undefined;
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

export function parseAppRoute(rawPath: string): ParsedAppRoute {
  const normalized = normalizePathname(rawPath);

  if (isCeoPath(normalized)) {
    const section = CEO_SECTION_PATHS[normalized] ?? 'overview';
    return {
      surface: 'ceo',
      ceoSection: section,
      normalizedPath: section === 'overview' ? '/ce' : `/ce/${section}`,
    };
  }

  if (isStudioPath(normalized)) {
    const section = STUDIO_SECTION_PATHS[normalized] ?? 'dashboard';
    return {
      surface: 'studio',
      studioSection: section,
      normalizedPath: section === 'dashboard' ? '/studio' : `/studio/${section}`,
    };
  }

  if (normalized.startsWith('/@')) {
    const rawWithoutQuery = (rawPath || '/').split('?')[0].split('#')[0].trim().replace(/\/+/g, '/').replace(/\/$/, '');
    const handle = rawWithoutQuery.slice(2).split('/')[0]?.trim().toLowerCase();
    if (handle) {
      return {
        surface: 'public',
        publicRoute: 'channel',
        channelHandle: handle,
        normalizedPath: `/@${encodeURIComponent(handle)}`,
      };
    }
  }

  if (normalized.startsWith('/channel/')) {
    const handle = extractRawSegment(rawPath, '/channel');
    if (handle) {
      return {
        surface: 'public',
        publicRoute: 'channel',
        channelHandle: handle.toLowerCase(),
        normalizedPath: `/channel/${encodeURIComponent(handle)}`,
      };
    }
  }

  if (normalized.startsWith('/watch/')) {
    const mediaId = extractRawSegment(rawPath, '/watch');
    if (mediaId) {
      return {
        surface: 'public',
        publicRoute: 'watch',
        mediaId,
        normalizedPath: `/watch/${encodeURIComponent(mediaId)}`,
      };
    }
  }

  if (normalized.startsWith('/shorts/')) {
    const mediaId = extractRawSegment(rawPath, '/shorts');
    if (mediaId) {
      return {
        surface: 'public',
        publicRoute: 'shorts',
        mediaId,
        normalizedPath: `/shorts/${encodeURIComponent(mediaId)}`,
      };
    }
  }

  const publicRoute = PUBLIC_PATHS[normalized] ?? 'home';
  return {
    surface: 'public',
    publicRoute,
    normalizedPath: publicRoute === 'home' ? '/' : `/${publicRoute}`,
  };
}

export function getPublicPath(route: PublicRouteKey, mediaId?: string): string {
  if (route === 'home') return '/';
  if ((route === 'watch' || route === 'shorts') && mediaId) {
    return `/${route}/${encodeURIComponent(mediaId)}`;
  }
  if (route === 'channel' && mediaId) {
    const clean = mediaId.replace(/^@+/, '').trim().toLowerCase();
    return `/@${encodeURIComponent(clean)}`;
  }
  return `/${route}`;
}

export function getChannelPath(handleOrUid: string): string {
  const clean = handleOrUid.replace(/^@+/, '').trim().toLowerCase();
  return `/@${encodeURIComponent(clean)}`;
}

export function getStudioPath(section: StudioSectionKey = 'dashboard'): string {
  return section === 'dashboard' ? '/studio' : `/studio/${section}`;
}

export function getCeoPath(section: CeoSectionKey): string {
  return section === 'overview' ? '/ce' : `/ce/${section}`;
}

export function isPublicNavRouteAllowed(pathOrKey: string): boolean {
  const lower = pathOrKey.trim().toLowerCase();
  if (lower === 'ce' || lower === 'ceo' || lower === 'admin' || isCeoPath(lower)) {
    return false;
  }
  return true;
}

export function canRoleAccessCeoDashboard(role: string | undefined | null, twoFactorVerified: boolean): boolean {
  return role === 'ceo' && twoFactorVerified === true;
}
