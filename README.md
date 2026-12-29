# Atölye muhasebe

Mobilya atölyesi için cari, iş, malzeme, gider ve borç takibi. Web sitesi ve Android uygulaması aynı kayıtları kullanır.

- **Site:** Node 22.13 veya üstü yeter, ek paket yoktur. `npm start`, sonra http://localhost:4100
- **Android:** `android/` klasöründe. Uygulama siteyi sunucudan açar, kayıtlar telefonda durmaz. İlk açılışta sunucu adresini sorar.
- **Testler:** `npm test`

Kullanım: [KULLANIM.md](KULLANIM.md)

## Android uygulamasını indir
**[Son sürümü indir](https://github.com/SsSalih/muhasabe/releases/latest/download/atolye-muhasebe.apk)** · [Bütün sürümler](https://github.com/SsSalih/muhasabe/releases)

Yeni sürüm çıkınca uygulama "Güncelleme mevcut" der. **Güncelle**'ye dokununca buradan indirir ve kurulumu açar. Eski sürümü silmek gerekmez.

`android/` klasörü her değişip `main` dalına gönderildiğinde GitHub Actions yeni sürümü imzalayıp yayınlar.

Müşteri kayıtları (`veri/`) bu depoya eklenmez.
