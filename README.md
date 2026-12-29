# Atölye muhasebe

Mobilya atölyesi için cari, iş, malzeme, gider ve borç takibi. Web sitesi ve Android uygulaması aynı kayıtları kullanır.

- **Site:** Node 22.13 veya üstü yeter, ek paket yoktur. `npm start`, sonra http://localhost:4100
- **Android:** `android/` klasöründe. Uygulama siteyi sunucudan açar, kayıtlar telefonda durmaz. İlk açılışta sunucu adresini sorar.
- **Testler:** `npm test`

Kullanım: [KULLANIM.md](KULLANIM.md)

## APK
Her gönderimde GitHub Actions APK'yı derler. **Actions → APK → son çalışma → Artifacts** bölümünden `atolye-muhasebe-apk` indirilir.

Şimdilik her derleme geçici bir anahtarla imzalanır. Yeni sürümü kurmadan önce eskisini telefondan kaldırmak gerekir, kayıtlar sunucuda olduğu için kaybolmaz.

Müşteri kayıtları (`veri/`) bu depoya eklenmez.
