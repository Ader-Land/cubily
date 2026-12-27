# Cubily

Küpleri çözen ve öğreten mobil uygulama. React Native CLI (Expo yok), TypeScript, önce Android.

## Git
- Tek kimlik: `Ader-Land <yilmazahmederen@gmail.com>` (depoya özel git ayarı).
- Commit mesajlarına ve PR açıklamalarına `Co-Authored-By`, "Generated with" ya da benzeri atıf satırı EKLENMEZ.

## Mimari
- `src/engine/`: ortak motor (geometri, hamle, durum). Hiçbir küp türünü bilmez.
- `src/puzzles/<tür>/`: her küp türü bir paket. `src/puzzles/index.ts` kayıt listesidir.
- `src/render/`: Skia ile 3D çizim ve parmakla çevirme.
- `src/player/`: hamle oynatıcı; çözüm ekranı ve dersler ortak kullanır.
- `src/screens/`: ekranlar. Küpe özel kod içermez, her şeyi seçili küpün paketinden alır.
- `src/i18n/`: arayüz metinleri (`tr.json`). Ekranlara sabit metin yazılmaz.
- `src/storage/`: ilerleme ve ayarlar.
- `src/update/`: GitHub'daki yeni sürümü en fazla 6 saatte bir denetler ve sorar.

## Kurallar
- Hamlelerin etkisi geometriden hesaplanır, elle permütasyon tablosu yazılmaz.
- Küp türleri tek tek eklenir: 3x3, 2x2, Pyraminx, Skewb, 4x4, 5x5-7x7, Megaminx, Square-1. Biri çözücü, renk girişi, dersler ve testleriyle bitmeden sıradakine geçilmez.
- Uygulama adında ve mağaza adında "Rubik" kullanılmaz (tescilli marka).

## Sürüm
- Kural `docs/SURUMLEME.md` içindedir. Numara yalnızca `package.json`'da durur; yeni küp ya da özellik ARA'yı, düzeltme YAMA'yı artırır.
- Her yeni sürüm oradaki adımlarla derlenir, etiketlenir ve GitHub'da release olarak yayınlanır.
- Yüklü uygulamalar yeni sürümü bu release'lerden öğrenir: depo herkese açık kalmalı, etiket `vX.Y.Z`, dosya `.apk` olmalıdır.

## Komutlar
- `npm test`, `npm run typecheck`, `npm run lint`
- `npm run android`
