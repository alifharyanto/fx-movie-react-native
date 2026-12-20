import type { MediaItem } from '@/types';

/**
 * Katalog contoh berbasis ID TMDB & MyAnimeList nyata dari dokumentasi Vidlink.pro
 * agar pemutar Vidlink.pro dan tampilan katalog tetap dapat diuji sebelum API Key TMDB diisi.
 * Saat EXPO_PUBLIC_TMDB_API_KEY (atau key di tab Profile) aktif, aplikasi otomatis mengambil data live dari TMDB.
 */
export const SAMPLE_CATALOG: MediaItem[] = [
  {
    id: 786892,
    mediaType: 'movie',
    title: 'Furiosa: A Mad Max Saga',
    originalTitle: 'Furiosa: A Mad Max Saga',
    overview:
      'Saat dunia runtuh, Furiosa muda diculik dari Green Place of Many Mothers dan jatuh ke tangan gerombolan Biker Horde yang dipimpin Warlord Dementus.',
    posterPath: '/iADOJ8Zymht2JPMoy3R7xceZprc.jpg',
    backdropPath: '/wNAhuOZ3Zf84jCIlrcI6JhgmY5q.jpg',
    releaseDate: '2024-05-22',
    year: '2024',
    voteAverage: 7.6,
    genreIds: [28, 12, 878],
    originalLanguage: 'en',
  },
  {
    id: 94997,
    mediaType: 'tv',
    title: 'House of the Dragon',
    originalTitle: 'House of the Dragon',
    overview:
      'Kisah dinasti Targaryen 200 tahun sebelum peristiwa Game of Thrones, tentang perebutan takhta dan kehancuran dari dalam kerajaan.',
    posterPath: '/t9XkeE7HzOsdQcDDDapDYh8Rrmt.jpg',
    backdropPath: '/etj8E2o0Bud0HkONVQPjyCkIvpv.jpg',
    releaseDate: '2022-08-21',
    year: '2022',
    voteAverage: 8.4,
    genreIds: [10765, 18, 10759],
    originalLanguage: 'en',
  },
  {
    id: 76479,
    mediaType: 'tv',
    title: 'The Boys',
    originalTitle: 'The Boys',
    overview:
      'Sekelompok penjaga rahasia berjuang menjatuhkan para pahlawan super korup yang menyalahgunakan kekuatan mereka di balik citra korporasi besar.',
    posterPath: '/2zmTngn1tYC1AvfnrFLhxeD82hz.jpg',
    backdropPath: '/7cqKGQMnNabzOpi7qaIgZvQ7NGV.jpg',
    releaseDate: '2019-07-25',
    year: '2019',
    voteAverage: 8.5,
    genreIds: [10765, 10759],
    originalLanguage: 'en',
  },
  {
    id: 5,
    mediaType: 'anime',
    malId: 5,
    title: 'Cowboy Bebop: The Movie',
    originalTitle: 'Cowboy Bebop: Tengoku no Tobira',
    overview:
      'Kru kapal Bebop memburu teroris misterius di Mars yang menyebarkan virus mematikan menjelang festival Halloween. Diputar via Vidlink Anime embed.',
    posterPath: null,
    backdropPath: null,
    releaseDate: '2001-09-01',
    year: '2001',
    voteAverage: 8.4,
    genreIds: [16, 28, 878],
    originalLanguage: 'ja',
  },
];

export const SEARCH_GENRE_CATEGORIES = [
  {
    id: 'movie',
    title: 'Film & Serial',
    subtitle: 'Drama, Thriller, Aksi',
    filter: 'movie' as const,
    icon: 'film' as const,
    accent: false,
  },
  {
    id: 'anime',
    title: 'Anime & Animasi',
    subtitle: 'Subtitel & Sulih Suara',
    filter: 'anime' as const,
    icon: 'sparkles' as const,
    accent: true,
  },
  {
    id: 'indonesia',
    title: 'Film Lokal & Indie',
    subtitle: 'Karya Festival Nusantara',
    filter: 'indonesia' as const,
    icon: 'videocam' as const,
    accent: false,
  },
  {
    id: 'family',
    title: 'Keluarga & Anak',
    subtitle: 'Tayangan Aman Semua Umur',
    filter: 'family' as const,
    icon: 'people' as const,
    accent: false,
  },
] as const;

export const GENRE_MAP: Record<number, string> = {
  28: 'Aksi',
  12: 'Petualangan',
  16: 'Animasi',
  35: 'Komedi',
  80: 'Kriminal',
  99: 'Dokumenter',
  18: 'Drama',
  10751: 'Keluarga',
  14: 'Fantasi',
  36: 'Sejarah',
  27: 'Horor',
  10402: 'Musik',
  9648: 'Misteri',
  10749: 'Romansa',
  878: 'Fiksi Ilmiah',
  10770: 'Film TV',
  53: 'Thriller',
  10752: 'Perang',
  37: 'Barat',
  10759: 'Aksi & Petualangan',
  10762: 'Anak-anak',
  10763: 'Berita',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasi',
  10766: 'Drama Seri',
  10767: 'Talk Show',
  10768: 'Perang & Politik',
};
