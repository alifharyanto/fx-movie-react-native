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
    '',
  developer: 'FX Developer',
  version: '4.1.0',
  buildNumber: 'build.fxmovie.31.1226',
  buildType: 'com.fxmovie.android',
  platform: 'Android',
  contactEmail: 'fxdevelopers12@gmail.com',
  websiteUrl: 'fx-developer.vercel.app',
  license: 'fx-developer.com/license',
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
