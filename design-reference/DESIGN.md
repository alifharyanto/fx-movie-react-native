---
name: "LAYAR"
description: "Sistem desain sinema mobile bernuansa ruang pemutaran malam dengan permukaan obsidian dalam, tipografi serif editorial, dan aksen merah kirmizi."
---

## Overview

LAYAR adalah sistem desain untuk aplikasi streaming video mobile berbahasa Indonesia yang menghadirkan pengalaman menonton film, serial, anime, karya indie lokal, dan tayangan keluarga dalam suasana ruang sinema pribadi. Antarmuka dirancang untuk pemirsa urban Indonesia usia 18–35 tahun yang berpindah-pindah antara layar ponsel saat perjalanan dan bersantai di rumah.

Gaya visualnya memadukan **Nocturnal Cinema Editorial** dengan **Hairline Minimalism**: latar gelap obsidian yang tenang membiarkan poster dan cuplikan 35mm memegang seluruh bobot warna, sementara tombol aksi utama putih pekat dan aksen merah kirmizi menuntun perhatian tanpa kebisingan visual.

## Colors

Palet LAYAR bertumpu pada permukaan netral gelap mendalam (bukan hitam murni `#000000` agar teks putih tidak berpendar/halate), kontras tinggi pada tombol aksi utama putih pekat, dan satu warna aksen kirmizi untuk penanda aktif, progres tontonan, dan lencana kurasi.

- **Surface & Container:** Lapisan obsidian berjenjang dari `#0B0B0E` hingga `#22222B` untuk memisahkan kanvas utama, kartu episode, dan bilah navigasi tanpa bayangan berat.
- **Primary:** Putih pekat (`#FFFFFF`) dengan teks gelap (`#0B0B0E`) untuk tombol aksi utama seperti *Putar* agar jalur konversi selalu jelas.
- **Accent:** Merah kirmizi (`#C4122B`) untuk penanda tab aktif, bilah progres pemutar, dan sorotan kurasi *Top 10*.
- **Outline:** Garis tipis 1px (`#2A2A34`) sebagai pengganti kotak kartu yang berat.

```yaml
colors:
  primary: "#FFFFFF"
  on-primary: "#0B0B0E"
  primary-container: "#E4E4E9"
  on-primary-container: "#0B0B0E"
  secondary: "#22222B"
  on-secondary: "#F4F4F6"
  secondary-container: "#2C2C36"
  on-secondary-container: "#F4F4F6"
  accent: "#C4122B"
  on-accent: "#FFFFFF"
  surface: "#0B0B0E"
  surface-dim: "#08080A"
  surface-bright: "#2A2A34"
  surface-container-lowest: "#08080A"
  surface-container-low: "#121217"
  surface-container: "#18181F"
  surface-container-high: "#22222B"
  surface-container-highest: "#2C2C36"
  on-surface: "#F4F4F6"
  on-surface-variant: "#A0A4AB"
  outline: "#6E727B"
  outline-variant: "#2A2A34"
  error: "#DC2626"
  on-error: "#FFFFFF"
  warning: "#F59E0B"
  on-warning: "#0B0B0E"
  success: "#22C55E"
  on-success: "#0B0B0E"
  scrim: "#08080A"
```

## Typography

LAYAR menggunakan strategi dua jenis huruf dari Google Fonts: **Instrument Serif** (tegak dan miring) untuk judul film/serial berukuran besar bergaya poster sinema, serta **Inter** untuk seluruh elemen antarmuka, metadata episode, chip kategori, dan kontrol pemutar video agar tetap tajam di layar 390px.

- Gunakan varian `-mobile` untuk seluruh level di atas `32px` pada layar ponsel.
- Gunakan `tabular-nums` untuk durasi video, persentase kecocokan, nomor episode, dan peringkat *Top 10*.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Serif"
    fontSize: 44px
    fontWeight: 400
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: -0.25px
  display-md:
    fontFamily: "Instrument Serif"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 40px
    letterSpacing: -0.25px
  display-md-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: -0.2px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
```

## Layout & Spacing

Tata letak mobile (`390px`) mengikuti **Fluid Grid** dengan margin horizontal `16px` (`page-margin`) dan ritme kelipatan `4px`/`8px`. Rak katalog horizontal memberi ruang napas `20px`–`24px` antar bagian agar poster tidak terasa sesak.

- Bilah atas pada beranda bersifat transparan mengambang di atas poster utama dengan scrim gradasi atas agar ikon pencarian dan profil selalu terbaca.
- Navigasi bawah tetap (`64px` tinggi) menyematkan 4 tujuan utama: *Beranda*, *Baru & Populer*, *Cari*, dan *Saya*.
- Layar detail dan pemutar video menggunakan header kontekstual dengan tombol kembali tanpa bilah navigasi bawah yang mengganggu.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 28px
  page-margin: 16px
```

## Elevation & Depth

Hierarki visual dibangun melalui **Tonal Layers** dan **Low-Contrast Hairlines**, bukan bayangan jatuh yang berat. Permukaan dasar (`surface`) menampung poster tanpa bingkai, sementara panel episode, input pencarian, dan lembar informasi menggunakan `surface-container` dengan garis tepi `1px solid outline-variant`. Teks di atas gambar atau video wajib dilindungi scrim gradasi gelap (`scrim`) agar kontras tetap terjaga.

## Shapes

Poster film dan thumbnail episode memakai sudut membulat sedang (`8px`–`12px`) agar terasa sinematik namun ramah sentuhan mobile. Tombol aksi utama, chip kategori, dan lencana metadata menggunakan bentuk pil (`9999px`) atau kapsul rapat.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Gerakan terasa responsif dan senyap seperti tirai bioskop: umpan balik sentuhan pada tombol dan chip selesai dalam `120ms`, sedangkan transisi panel atau pemutar video melambat halus dalam `240ms`. Tidak ada animasi berulang yang mengalihkan perhatian dari tayangan.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Nada suara:** Akrab, sinematik, dan ringkas dalam Bahasa Indonesia alami. Hindari istilah teknis kaku atau terjemahan literal yang janggal.
- **Kapitalisasi:** *Sentence case* untuk judul bagian, deskripsi, dan tombol (`Lanjutkan menonton`, `Putar sekarang`, `Daftar Saya`).
- **Label aksi:** Selalu gunakan kata kerja yang jelas (*Putar*, *Tambah ke Daftar*, *Unduh*, *Bagikan*, *Lewati Intro*).
- **Angka & waktu:** Format durasi ringkas (`1j 48m`, `24m`), rating usia (`13+`, `18+`, `SU`), dan tahun rilis (`2025`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
