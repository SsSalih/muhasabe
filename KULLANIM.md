# Atölye muhasebe: kullanım

## Açma ve kapatma
`Baslat.cmd` dosyasına çift tıkla. Siyah bir pencere ve tarayıcı açılır. Sayfa ilk anda açılmazsa yenile. Siyah pencere açık kaldığı sürece uygulama çalışır, kapatınca durur.

İlk açılışta siyah pencerede bir **kurulum kodu** yazar. İlk hesabı bu kodla oluşturursun. Diğer kişileri Ayarlar bölümünden eklersin.

Şu an yalnızca bu bilgisayardan açılır. Telefondan kullanmak için sunucuya kurulması gerekir.

## Başlarken sıra
1. **Giderler:** kira, maaş, SSK, sigorta gibi sabit giderleri bir kez ekle. Her ay kendiliğinden gelir.
2. **Malzeme:** "Eldeki stoku yaz" ile elindekini gir. Yeni alışları "Alış ekle" ile yaz.
3. **Cariler:** "Defterden aktar" ile açık borçları gir.
4. **İşler:** yeni işi ekle, içinden "Malzeme çek" ve "Gider ekle" ile maliyetini yaz.
5. **Fiyat önerisi:** kâr hedefini ve ayda çalışılan günü yaz, kaydet.

## Hesaplar nasıl yapılıyor
- İş, başladığı ayın geliridir. Kâr KDV hariç hesaplanır.
- Çekilen malzemenin maliyeti, o an eldeki stokun ortalama alış fiyatıdır. Sonradan gelen zam eski işi değiştirmez.
- Sabit gidere zam gelince yeni tutarın başladığı ayı seç. Önceki aylar değişmez.
- Yıllık giderin on ikide biri her aya yazılır, ödemesi yılda bir kez istenir.
- Gider tutarları yazıldığı gibi gider sayılır. KDV'sini indirdiğin giderleri KDV hariç yaz.
- Yanlış kayıt silinmez, nedeni yazılarak iptal edilir.

## İş emri ve ödeme
- Ana ekranda açık iş emirleri durur. "Ödeme al" ile istediğin tutarı yazarsın, sıradaki taksit, yarısı ve tamamı hazır düğmedir.
- "İş emrini kapat" işi ana ekrandan çıkarır ve İşler bölümündeki "Yapılan" listesine kapanış tarihiyle yazar. Kalan borç alacaklarda durur.
- Sabit gider, ödenmemiş harcama veya ustaya verilen iş girilirken "Günü gelince hatırlatılsın mı?" sorulur. Evet denirse ödeme günü saat 09.00'da, uygulamaya girmiş herkesin Android telefonuna bildirim gider. Satırdaki zil ile sonradan açılıp kapatılır.
- "Hatırlat" günü gelen veya geçen ödeme için WhatsApp'ı hazır mesajla açar. Mesajı okuyup kendin gönderirsin.
- Yanlış kapattığın işi açıp durumunu değiştirirsen yeniden güncel işlere döner.

## Diğer harcamalar
- Yakıt, yemek, tamir gibi ay içinde harcananlar Giderler bölümünde "Harcama ekle" ile yazılır.
- Listede olmayan kalem için "Yeni kalem ekle" seçilir. Kalem sonraki giderlerde listede çıkar.

## Alışlar ve dış işler
- "Malzeme ekle" formunda ürün, miktar, fiyat ve nereden alındığı birlikte yazılır. Sayfanın üstünde ay ay malzemeye verilen para görünür.
- **Alışlar:** kulp, menteşe, tutkal gibi ürünlerin son fiyatı, zam oranı ve borcu. Tedarikçinin adına dokununca bütün alışları ve ödemeleri çıkar.
- **Dış işler:** boyacı, kapakçı gibi esnafa verilen iş ve borcumuz. "Hangi işimiz için" seçilirse tutar o işin maliyetine, seçilmezse ayın giderine yazılır.
- "Sil" kaydı listeden ve hesaptan çıkarır, izi kayıt geçmişinde kalır. Kısmi ödeme en eski borçtan düşer.

## Kayıtlar ve yedek
- Kayıtlar `veri/muhasebe.db` dosyasındadır. Bu dosyayı elle açma, taşıma veya silme.
- Uygulama açıkken her gün `veri/yedek` klasörüne bir yedek alınır, son 60 günlük yedek tutulur.
- Uygulama yeni sürüme geçerken kayıtları önce `veri/yedek/surum-...-oncesi.db` dosyasına kopyalar.
- Yedekler aynı diskte durur. Disk bozulursa ikisi de gider, bu yüzden Ayarlar bölümünden arada bir indirip başka bir yere koy.
- `YEDEK_KOPYA` ayarına ikinci bir klasör yazılırsa her yedek oraya da kopyalanır.

## Yedeği geri yükleme
Önce uygulamayı kapat, sonra bu klasörde çalıştır. Şu anki kayıtlar önce ayrıca yedeklenir.

    npm run geri-yukle -- veri/yedek/muhasebe-2026-12-29.db

## Şifre unutulursa

    npm run sifre-sifirla -- "Kullanıcı adı"

## Teknik
Node 22.13 veya üstü yeter, ek paket yoktur. Testler: `npm test`. Ayarlar: `PORT`, `HOST`, `VERI_KLASORU`, `YEDEK_KOPYA`, `GUVENLI_CEREZ=1` (yalnızca https arkasında).

## Sunucuda çalıştırma
Site sunucuda `~/muhasebe` klasöründe, Docker içinde çalışır. Komutlar o klasörde yazılır.
- Durum: `docker compose ps`. Durdur: `docker compose down`. Aç: `docker compose up -d --build`
- Kayıtlar `veri/muhasebe.db`, günlük yedekler `veri/yedek/` içindedir.
- Yedeği geri yükleme: önce `docker compose down`, sonra `docker compose run --rm muhasebe node araclar/geri-yukle.js /veri/yedek/<dosya>`, sonra `docker compose up -d`
