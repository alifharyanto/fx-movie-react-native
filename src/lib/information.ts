/**
 * Konfigurasi pusat informasi aplikasi & branding.
 * Ubah `appName` di sini untuk langsung mengganti nama aplikasi di header utama,
 * layar login/register, dan halaman Informasi Aplikasi.
 * Kamu bebas menambah atau menghapus baris di `EXTRA_APP_INFO_ROWS`.
 */
export interface AppInfoConfig {
  appName: string;
  tagline: string;
  description: string;
  developer: string;
  version: string;
  buildNumber: string;
  buildType: string;
  platform: string;
  contactEmail: string;
  websiteUrl?: string;
  license: string;
}

export interface AppInfoRow {
  label: string;
  value: string;
  mono?: boolean;
}

export const APP_INFO: AppInfoConfig = {
  appName: 'FX Movie',
  tagline: 'Streaming film, serial & anime',
  description:
    'Platform streaming sinema mobile dengan katalog TMDB, pemutar Vidlink.pro fullscreen landscape, dan autentikasi aman Neon PostgreSQL.',
  developer: 'FX Developer',
  version: '1.0.0',
  buildNumber: 'build.fxmovie.20.1226',
  buildType: 'Mobile App Android',
  platform: 'Android / iOS / Web (Expo)',
  contactEmail: 'fxdevelopers12@gmail.com',
  websiteUrl: 'fx-developer.vercel.app',
  license: 'Proprietary — FX Developer',
};

/**
 * Tambah atau hapus baris informasi kustom di sini sesuai kebutuhan.
 */
export const EXTRA_APP_INFO_ROWS: AppInfoRow[] = [
  // Contoh:
  // { label: 'Katalog Data', value: 'The Movie Database (TMDB)' },
  // { label: 'Media Player', value: 'Vidlink.pro Embed' },
];

export function getAppInformationRows(lang: 'id' | 'en' = 'id'): AppInfoRow[] {
  const baseRows: AppInfoRow[] =
    lang === 'en'
      ? [
          { label: 'App Name', value: APP_INFO.appName },
          { label: 'Developer', value: APP_INFO.developer },
          { label: 'Version', value: APP_INFO.version, mono: true },
          { label: 'Build Number', value: APP_INFO.buildNumber, mono: true },
          { label: 'Build Type', value: APP_INFO.buildType },
          { label: 'Platform', value: APP_INFO.platform },
          { label: 'Contact', value: APP_INFO.contactEmail, mono: true },
          ...(APP_INFO.websiteUrl
            ? [{ label: 'Website', value: APP_INFO.websiteUrl }]
            : []),
          { label: 'License', value: APP_INFO.license },
        ]
      : [
          { label: 'Nama Aplikasi', value: APP_INFO.appName },
          { label: 'Pengembang', value: APP_INFO.developer },
          { label: 'Versi Aplikasi', value: APP_INFO.version, mono: true },
          { label: 'Build Number', value: APP_INFO.buildNumber, mono: true },
          { label: 'Tipe Build', value: APP_INFO.buildType },
          { label: 'Platform', value: APP_INFO.platform },
          { label: 'Kontak', value: APP_INFO.contactEmail, mono: true },
          ...(APP_INFO.websiteUrl
            ? [{ label: 'Website', value: APP_INFO.websiteUrl }]
            : []),
          { label: 'Lisensi', value: APP_INFO.license },
        ];

  return [...baseRows, ...EXTRA_APP_INFO_ROWS];
}
