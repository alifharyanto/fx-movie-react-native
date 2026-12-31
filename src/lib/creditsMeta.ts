import type { MediaDetail } from '@/types';

const COUNTRY_SHORT_ID: Record<string, string> = {
  US: 'AS',
  GB: 'Inggris',
  KR: 'Korea Selatan',
  JP: 'Jepang',
  CN: 'Tiongkok',
  TW: 'Taiwan',
  HK: 'Hong Kong',
  TH: 'Thailand',
  ID: 'Indonesia',
  FR: 'Prancis',
  DE: 'Jerman',
  ES: 'Spanyol',
  IT: 'Italia',
  CA: 'Kanada',
  AU: 'Australia',
  IN: 'India',
  MY: 'Malaysia',
  PH: 'Filipina',
  SG: 'Singapura',
  MX: 'Meksiko',
  BR: 'Brasil',
};

const COUNTRY_SHORT_EN: Record<string, string> = {
  US: 'the US',
  GB: 'the UK',
  KR: 'South Korea',
  JP: 'Japan',
  CN: 'China',
  ID: 'Indonesia',
};

const LANG_TO_COUNTRY: Record<string, string> = {
  id: 'ID',
  ko: 'KR',
  ja: 'JP',
  zh: 'CN',
  th: 'TH',
  en: 'US',
  fr: 'FR',
  de: 'DE',
  es: 'ES',
  it: 'IT',
  hi: 'IN',
};

export interface CreditsDisplayMeta {
  directors: string[];
  writers: string[];
  ageRating: string;
  advisory: string;
  originLabel: string;
  genres: string[];
  moodTags: string[];
}

function deriveOriginLabel(detail: MediaDetail, isEn: boolean): string {
  const fromBackend = (detail.originCountries ?? []).filter(Boolean);
  if (fromBackend.length > 0) {
    return isEn ? `From ${fromBackend[0]}` : `Dari ${fromBackend[0]}`;
  }

  const codes = [...(detail.originCountry ?? [])]
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length === 2);
  if (codes.length === 0 && detail.originalLanguage) {
    const inferred = LANG_TO_COUNTRY[detail.originalLanguage.toLowerCase()];
    if (inferred) codes.push(inferred);
  }
  if (codes.length === 0) return '';

  const cc = codes[0];
  let name = isEn ? COUNTRY_SHORT_EN[cc] : COUNTRY_SHORT_ID[cc];
  if (!name) {
    try {
      name = new Intl.DisplayNames([isEn ? 'en' : 'id'], { type: 'region' }).of(cc) ?? cc;
    } catch {
      name = cc;
    }
  }
  return isEn ? `From ${name}` : `Dari ${name}`;
}

function deriveAdvisory(detail: MediaDetail, ageRating: string, isEn: boolean): string {
  if (detail.contentAdvisory?.trim()) return detail.contentAdvisory.trim();

  const ids = new Set(detail.genres.map((g) => g.id));
  const rating = ageRating.toUpperCase();
  const isMature = rating === '18+' || rating === '21+' || rating === '16+';
  const tags: string[] = [];
  const push = (idText: string, enText: string) => {
    const val = isEn ? enText : idText;
    if (!tags.includes(val)) tags.push(val);
  };

  if (ids.has(28) || ids.has(10759) || ids.has(10752) || ids.has(10768)) {
    push('kekerasan', 'violence');
  }
  if (ids.has(27)) {
    push('adegan menyeramkan', 'frightening scenes');
  }
  if (ids.has(80) || ids.has(53) || ids.has(9648)) {
    if (isMature) push('bahasa kurang pantas', 'coarse language');
    else push('ketegangan ringan', 'mild suspense');
  }

  if (tags.length === 0) {
    if (rating === 'SU' || rating === '7+') {
      return isEn ? 'suitable for all ages' : 'cocok untuk semua usia';
    }
    if (isMature) {
      return isEn ? 'mature themes, coarse language' : 'tema dewasa, bahasa kurang pantas';
    }
    return isEn ? 'mild violence, coarse language' : 'kekerasan ringan, bahasa kurang pantas';
  }
  if (isMature && !tags.some((t) => t.includes('bahasa') || t.includes('language'))) {
    push('bahasa kurang pantas', 'coarse language');
  }
  return tags.slice(0, 3).join(', ');
}

function deriveMoodTags(detail: MediaDetail, isEn: boolean): string[] {
  if (detail.moodTags && detail.moodTags.length > 0) {
    return detail.moodTags.slice(0, 3);
  }

  const ids = new Set(detail.genres.map((g) => g.id));
  const moods: string[] = [];
  const push = (idText: string, enText: string) => {
    const val = isEn ? enText : idText;
    if (!moods.includes(val) && moods.length < 3) moods.push(val);
  };

  if (ids.has(878) || ids.has(14) || ids.has(10765)) push('Imajinatif', 'Imaginative');
  if (ids.has(28) || ids.has(12) || ids.has(10759)) push('Menegangkan', 'Exciting');
  if (ids.has(53) || ids.has(80) || ids.has(9648)) push('Penuh teka-teki', 'Suspenseful');
  if (ids.has(27)) push('Mencekam', 'Chilling');
  if (ids.has(10749)) push('Romantis', 'Romantic');
  if (ids.has(35)) push('Ringan & menghibur', 'Feel-good');
  if (ids.has(18)) push('Emosional', 'Emotional');
  if (ids.has(16)) push('Penuh imajinasi', 'Imaginative');
  if (ids.has(99) || ids.has(36)) push('Informatif', 'Insightful');
  if (ids.has(10751)) push('Ramah keluarga', 'Heartfelt');

  return moods.slice(0, 3);
}

export function buildCreditsDisplayMeta(
  detail: MediaDetail,
  ageRating: string,
  language: 'id' | 'en',
): CreditsDisplayMeta {
  const isEn = language === 'en';
  return {
    directors: detail.directors.filter(Boolean),
    writers: (detail.writers ?? []).filter(Boolean),
    ageRating,
    advisory: deriveAdvisory(detail, ageRating, isEn),
    originLabel: deriveOriginLabel(detail, isEn),
    genres: detail.genres.map((g) => g.name).filter(Boolean),
    moodTags: deriveMoodTags(detail, isEn),
  };
}
