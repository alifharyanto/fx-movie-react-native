# Backup Embed Original `vidlink.pro` (`fx-movie-apk`)

Folder ini berisi cadangan utuh logika & komponen pemutar **Vidlink.pro** asli sebelum migrasi ke embed custom **`api-fx-movie`**.

## Isi Backup
- `VidlinkPlayer.tsx` → salinan asli `src/components/player/VidlinkPlayer.tsx` (WebView langsung ke `vidlink.pro` + pemblokir iklan + sinkronisasi `vidLinkProgress`)
- `player-screen.tsx` → salinan asli `src/app/(app)/player/[type]/[id].tsx` (overlay tombol kembali, rating animasi Netflix, resume toast)
- `vidlink.ts` → salinan asli `src/services/vidlink.ts` (`buildVidlinkUrl`, parser `MEDIA_DATA`/`PLAYER_EVENT`, formatter waktu)

## Cara Mengembalikan ke `vidlink.pro`
Salin kembali ketiga file di folder ini ke lokasinya semula:
- `VidlinkPlayer.tsx` → `src/components/player/VidlinkPlayer.tsx`
- `player-screen.tsx` → `src/app/(app)/player/[type]/[id].tsx`
- `vidlink.ts` → `src/services/vidlink.ts`

*(Folder ini otomatis dikecualikan di `tsconfig.json` agar tidak mengganggu proses typecheck/build.)*
