# Sürümleme

Sürüm numarası `ANA.ARA.YAMA` biçimindedir, örneğin `0.1.0`.

| Bölüm | Ne zaman artar | Örnek |
| --- | --- | --- |
| ANA | Mağazaya ilk çıkışta `1` olur. Sonra yalnızca uygulama baştan aşağı değişince artar. | `0.8.2` → `1.0.0` |
| ARA | Yeni bir küp türü ya da kullanıcının fark edeceği yeni bir özellik gelince artar. YAMA sıfırlanır. | 2x2 eklendi: `0.1.3` → `0.2.0` |
| YAMA | Yalnızca hata düzeltmesi, metin ya da görünüm düzeltmesi varsa artar. | `0.2.0` → `0.2.1` |

Bir sürümde hem yenilik hem düzeltme varsa büyük olan bölüm artar. Yalnızca test, belge ya da
kod düzeni değiştiyse yeni sürüm çıkmaz.

## Kurallar

- Numara **tek yerde** durur: `package.json`. Android'in `versionName` ve `versionCode` değerleri
  oradan hesaplanır, `build.gradle` içine elle yazılmaz.
- `versionCode = ANA * 10000 + ARA * 100 + YAMA` (`0.1.0` → `100`, `1.2.3` → `10203`).
  Bu yüzden ARA ve YAMA en fazla 99 olabilir.
- Numara hiç geri gitmez ve yayınlanmış bir sürümün dosyası değiştirilmez. Hata çıkarsa YAMA
  artırılıp yeni sürüm yayınlanır.
- Yeni sürüm, bir önceki sürümün kayıtlarını (küpler, dersler, ayarlar) okuyabilmelidir.
- Git etiketi `v` ile başlar: `v0.1.0`. Etiket, APK'nın derlendiği commit'i gösterir.
- `1.0.0` öncesindeki sürümler GitHub'da "pre-release" olarak işaretlenir.
- APK'lar uygulamaya özel anahtarla imzalanır (aşağıda). 0.3.0 ve öncesi geliştirme anahtarıyla
  imzalıydı; onların üstüne kurulamaz, önce kaldırılmaları gerekir.

## İmza anahtarı

- Anahtar ve parolası depoda değil, geliştiricinin bilgisayarında `~/.cubily` klasöründedir.
  `build.gradle` oradan okur. Klasör yoksa APK imzasız çıkar ve kurulamaz.
- **Klasör kaybolursa uygulamaya bir daha güncelleme çıkarılamaz.** Güvenli bir yerde yedeği durur.
- Depoya, release'e ya da mesajlara konmaz.
- Yayınlanan her APK'nın imza özeti (SHA-256) şudur:
  `f57213556c687eb11508ec8efcdef3465675726eef11e4530eed4b8a2a8fbfa2`

## Uygulama içi güncelleme

Uygulama açılınca ve yeniden öne gelince, en fazla 6 saatte bir, bu deponun GitHub release'lerine
bakar (`src/update/`). Kurulu olandan yeni bir sürüm varsa güncellemeyi sorar. "Güncelle" APK'yı
tarayıcıda indirir. "Sonra" denirse bir sonraki denetimde yeniden sorulur. Bunun çalışması için:

- Depo herkese açık kalır. Gizli olursa uygulama sürümleri göremez.
- Etiket `vX.Y.Z` biçimindedir ve release'e bir `.apk` eklidir. Biri eksikse sürüm görülmez.
- APK hep aynı anahtarla imzalanır. Anahtar değişirse Android üstüne kurmaz.
- Sorunlu bir sürüm yayından kaldırılırsa artık önerilmez; onu kurmuş olanlar için YAMA artırılıp
  yeni sürüm çıkarılır.

## Yeni sürüm çıkarma

1. Numarayı artır: `npm version 0.2.0 --no-git-tag-version`
2. Kontroller hatasız geçmeli: `npm run lint`, `npm run typecheck`, `npm test`
3. Değişikliği commit'le: `Sürüm 0.2.0`
4. Eski çıktıları (`android/build`, `android/app/build`, `android/app/.cxx`) sil ve `android`
   klasöründe derle:
   `./gradlew :app:assembleRelease --no-build-cache -PreactNativeArchitectures=arm64-v8a,armeabi-v7a`
   Sonra imzayı denetle, özet yukarıdakiyle aynı olmalı: `apksigner verify --print-certs <apk>`
5. APK'yı telefona eski sürümün **üstüne** kur, açılışı ve kayıtların durduğunu kontrol et.
6. Commit'i `main`'e al, etiketle ve ikisini de gönder: `git tag -a v0.2.0 -m "Cubily 0.2.0"`
7. GitHub'da release aç. APK'nın adı `cubily-0.2.0.apk` olur. Notlarda kullanıcının göreceği
   yenilikler, düzeltmeler ve dosyanın SHA-256 özeti yazar.
