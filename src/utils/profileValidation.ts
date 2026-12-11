export const USERNAME_REGEX = /^[a-zA-Z0-9_.]{2,40}$/;

export const PROFILE_LIMITS = {
  displayNameMax: 80,
  usernameMin: 2,
  usernameMax: 40,
  emailMax: 160,
  photoURLMax: 500,
  coverURLMax: 500,
  bioMax: 300,
  locationMax: 100,
  websiteMax: 200,
  socialMax: 120,
} as const;

export interface CoverPreset {
  id: string;
  label: string;
  gradientClass: string;
  accentHex: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'preset:kongo-emerald',
    label: 'Émeraude Kongo',
    gradientClass: 'from-[#003B20] via-[#0B2216] to-[#050505]',
    accentHex: '#00E640',
  },
  {
    id: 'preset:kinshasa-night',
    label: 'Nuits de Kinshasa',
    gradientClass: 'from-[#102E1C] via-[#121212] to-[#050505]',
    accentHex: '#00E640',
  },
  {
    id: 'preset:fleuve-gold',
    label: 'Fleuve & Cuivre',
    gradientClass: 'from-[#2A1B0A] via-[#0F2418] to-[#050505]',
    accentHex: '#F59E0B',
  },
  {
    id: 'preset:matonge-studio',
    label: 'Matonge Studio',
    gradientClass: 'from-[#064026] via-[#0A1E14] to-[#080808]',
    accentHex: '#34D399',
  },
];

export function findCoverPreset(coverURL?: string): CoverPreset {
  return COVER_PRESETS.find((p) => p.id === coverURL) || COVER_PRESETS[0];
}

export function isCoverPreset(coverURL?: string): boolean {
  return Boolean(coverURL && COVER_PRESETS.some((p) => p.id === coverURL));
}

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeHttpsUrl(raw: string | undefined, maxLen: number): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!isValidHttpsUrl(trimmed)) {
    throw new Error('INVALID_URL');
  }
  return trimmed.slice(0, maxLen);
}

export function sanitizeCoverUrl(raw: string | undefined): string {
  if (!raw) return COVER_PRESETS[0].id;
  const trimmed = raw.trim();
  if (!trimmed) return COVER_PRESETS[0].id;
  if (isCoverPreset(trimmed)) return trimmed;
  return sanitizeHttpsUrl(trimmed, PROFILE_LIMITS.coverURLMax);
}

export function sanitizeSocialValue(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim().slice(0, PROFILE_LIMITS.socialMax);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    if (!isValidHttpsUrl(trimmed)) {
      throw new Error('INVALID_URL');
    }
    return trimmed;
  }
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    throw new Error('INVALID_URL');
  }
  return trimmed.replace(/^@+/, '');
}

export function buildSocialHref(
  platform: 'instagram' | 'x' | 'youtube' | 'tiktok',
  value: string,
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https:\/\//i.test(trimmed) && isValidHttpsUrl(trimmed)) {
    return trimmed;
  }
  const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
  if (!handle) return null;
  switch (platform) {
    case 'instagram':
      return `https://instagram.com/${handle}`;
    case 'x':
      return `https://x.com/${handle}`;
    case 'youtube':
      return `https://youtube.com/@${handle}`;
    case 'tiktok':
      return `https://tiktok.com/@${handle}`;
  }
}
