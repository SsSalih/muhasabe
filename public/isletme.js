// Malzeme, gider, fiyat önerisi ve rapor ekranları. K, app.js'in ortak yardımcılarıdır.
import * as O from '/ortak.js';

export function isletmeKur(K) {
  const { h, dugme, rozet, gun, kisiAd, musteri, bildir, api, sonra, yenile, girdi, secim, alan, paraGir, paraAl, sayiAl, hataVer, pencere, nedenSor, satir, bag, izgara, ikon, telBag } = K;
  const canli = x => !x.iptal_zaman, topla = (a, f) => a.reduce((x, y) => x + f(y), 0), bugunAy = () => K.V.bugun.slice(0, 7);
  const bul = (liste, id) => K.V[liste].find(x => x.id === id);
  const tarihGir = (ad = 'tarih', oz) => girdi(ad, { type: 'date', value: K.V.bugun, max: K.V.bugun, ...oz });
  const yuvarla = k => Math.round(k / 100) * 100;
  const iptalSoz = x => x.iptal_zaman && `${kisiAd(x.iptal_eden)} iptal etti: ${x.iptal_neden}`;
  const kayit = (x, baslik, alt, tutar, iptal, ...ek) => { const s = satir(h('strong', null, baslik), [...alt, kisiAd(x.giren) + ' girdi', iptalSoz(x)].filter(Boolean).join(' · '), h('span', { class: 'para' }, tutar), x.iptal_zaman ? rozet('İptal') : [ek, iptal && dugme('İptal et', iptal, 's')]); if (x.iptal_zaman) s.classList.add('iptal'); return s; };
  const toplamSatir = (l, v) => h('div', { class: 'satir toplam' }, h('span', null, l), h('span', { class: 'para' }, v));
  // Listede olmayanı formdan çıkmadan ekletir.
  function secimYeni(ad, secenek, deger, yeniYazi, form, degisti) {
    const e = h('select', { class: 'in', name: ad }); let son = String(deger ?? '');
    const doldur = v => { e.replaceChildren(...[['', 'Seç'], ...secenek(), ['yeni', yeniYazi]].map(([a, b]) => h('option', { value: a }, b))); e.value = son = String(v ?? ''); };
    doldur(deger);
    e.addEventListener('change', () => { if (e.value !== 'yeni') { son = e.value; return degisti?.(); } e.value = son; form(id => { doldur(id); degisti?.(); }); });
    return e;
  }
  const simgeli = (simge, s, baslik) => { s.querySelector('.gen').prepend(h('span', { class: 'kalem', title: baslik }, ikon(simge))); s.classList.add('ikonlu'); return s; };
  // Simgeli seçim kutucukları. liste: [[değer, yazı, simge]]
  const karo = (ad, baslik, liste, deger, degisti) => h('fieldset', { class: 'kalemler' }, h('legend', null, baslik), liste.map(([a, y, s]) => h('label', null, h('input', { type: 'radio', name: ad, value: a, checked: a === deger, onchange: () => degisti(a, y) }), ikon(s), h('span', null, y))));
  const silSor = (baslik, soz, yol, mesaj) => pencere(baslik, [h('p', { class: 'bilgi' }, soz)], async no => { await api(yol, { neden: 'Silindi' }, { no }); await sonra(mesaj); }, { dugmeYazi: 'Sil', sinif: 'tehlike' });
  const acik = l => K.V[l].filter(x => !x.silindi);
  const borcRozet = (kalan, tutar) => !kalan ? rozet('Ödendi', 'ok') : rozet(kalan < tutar ? `Kalan ${O.paraYaz(kalan)}` : 'Borç duruyor', 'w');
  const bitir = async (y, bitince, mesaj) => { if (bitince) { await yenile(); bitince(y.id); } else await sonra(mesaj); };

  // ---- malzeme
  const stokSoz = m => { const o = O.malzemeOzet(K.V, m); return `${O.sayiYaz(o.miktar)} ${m.birim}`; };
  const turSimge = m => O.simgeBul(O.MALZEME_TURLERI, m.tur);
  function malzemeFormu(m, bitince, ilkTur) {
    const ad = girdi('ad', { value: m?.ad, placeholder: 'Örnek: Siyah kulp 128 mm' }), birim = secim('birim', O.MALZEME_BIRIMLERI, m?.birim), sinir = girdi('sinir', { inputmode: 'decimal', value: m?.sinir ? O.sayiYaz(m.sinir) : '' });
    let tur = m?.tur || ilkTur || '';
    const birimOner = () => { const t = O.MALZEME_TURLERI.find(x => x[0] === tur); if (!m && t) birim.value = t[2]; }; birimOner();
    pencere(m ? 'Ürünü düzenle' : 'Yeni ürün', [karo('tur', 'Ne', O.MALZEME_TURLERI.map(([a, s]) => [a, a, s]), tur, a => { tur = a; birimOner(); }), izgara(alan('Ürün adı', ad), alan('Birimi', birim), alan('Kaça düşünce uyarsın', sinir, 'Boşsa uyarı çıkmaz'))], async no => { const y = await api(m ? 'malzeme/' + m.id : 'malzeme', { ad: ad.value, tur, birim: birim.value, sinir: sinir.value.trim() ? sayiAl(sinir, 'Uyarı sınırı') : 0, surum: m?.surum }, { y: m ? 'PUT' : 'POST', no }); await bitir(y, bitince, 'Ürün kaydedildi.'); });
  }
  function tedarikciFormu(t, bitince) {
    const ad = girdi('ad', { value: t?.ad }), tel = girdi('tel', { type: 'tel', value: t?.telefon }), not = girdi('not', { value: t?.notlar });
    pencere(t ? 'Tedarikçiyi düzenle' : 'Yeni tedarikçi', izgara(alan('Tedarikçi adı', ad), alan('Telefon', tel), alan('Not', not, null, 'tam')), async no => { const y = await api(t ? 'tedarikci/' + t.id : 'tedarikci', { ad: ad.value, telefon: tel.value, notlar: not.value, surum: t?.surum }, { y: t ? 'PUT' : 'POST', no }); await bitir(y, bitince, 'Tedarikçi kaydedildi.'); });
  }
  const malzemeSec = (deger, degisti) => secimYeni('malzeme', () => acik('malzemeler').map(m => [m.id, `${m.ad} (elde ${stokSoz(m)})`]), deger, '+ Yeni ürün ekle', f => malzemeFormu(null, f), degisti);
  // Tek form: ürün, miktar, fiyat ve nereden alındığı. yeni verilirse ürünü de ekler.
  function alisFormu(malzemeId, acilis, tedId = '', yeni) {
    const bilgi = h('div', { class: 'bilgi', 'aria-live': 'polite' }), miktar = girdi('miktar', { inputmode: 'decimal', placeholder: 'Örnek: 50' }), sekil = secim('sekil', [['toplam', 'Toplam ne kadar tuttu'], ['birim', 'Tanesi, kilosu kaç para']], acilis ? 'birim' : 'toplam'), fiyat = paraGir('fiyat'), oran = secim('oran', [...O.KDV_ORANLARI.map(o => [o, '%' + o]), [0, 'Faturasız, KDV yok']], acilis ? 0 : 20), dahil = secim('dahil', [['1', 'Dahil'], ['0', 'Hariç, üstüne eklenir']]), odeme = secim('odeme', [['', 'Borç yazıldı'], ...O.YONTEMLER.map(y => [y, 'Ödendi: ' + y])]), t = tarihGir();
    const ad = girdi('ad', { placeholder: 'Örnek: Siyah kulp 128 mm' }), birim = secim('birim', O.MALZEME_BIRIMLERI); let tur = yeni?.tur || '';
    const birimOner = () => { const x = O.MALZEME_TURLERI.find(x => x[0] === tur); if (x) birim.value = x[2]; }; birimOner();
    const mal = yeni ? null : malzemeSec(malzemeId, () => guncelle()), ted = acilis ? null : secimYeni('tedarikci', () => acik('tedarikciler').map(x => [x.id, x.ad]), tedId, '+ Yeni tedarikçi ekle', f => tedarikciFormu(null, f), () => guncelle()), dahilAlan = alan('Yazdığın fiyata KDV', dahil), odemeAlan = alan('Ödeme', odeme), fiyatYazi = h('span', null);
    const birimAd = () => yeni ? birim.value : bul('malzemeler', +mal.value)?.birim ?? 'birim', bos = () => !miktar.value.trim() && !fiyat.value.trim();
    const guncelle = () => {
      const q = O.sayiOku(miktar.value), p = O.paraOku(fiyat.value), m = mal && bul('malzemeler', +mal.value), son = m && O.malzemeOzet(K.V, m).sonOdenen, tek = sekil.value === 'birim';
      fiyatYazi.textContent = acilis ? 'Birim fiyatı, KDV hariç (TL)' : tek ? `1 ${birimAd()} fiyatı (TL)` : 'Toplam tutar (TL)'; dahilAlan.hidden = oran.value === '0' || !!acilis; odemeAlan.hidden = !ted?.value;
      const x = q && p ? O.kdvHesapla({ fiyat: tek ? Math.round(q * p) : p, oran: +oran.value, dahil: dahil.value === '1', faturali: oran.value !== '0' }) : null;
      bilgi.textContent = [x ? `Toplam ${O.paraYaz(x.toplam)}, 1 ${birimAd()} ${O.paraYaz(Math.round(x.toplam / q))}${x.kdv ? ', KDV dahil' : ''}.` : 'Miktarı ve fiyatı yazınca toplam çıkar.', x && !acilis && (ted.value ? odeme.value ? '' : 'Tutar tedarikçiye borç yazılır.' : 'Nereden aldığın yazılmadığı için ödendi sayılır.'), son && `Son alış 1 ${m.birim} ${O.paraYaz(son)}.`].filter(Boolean).join(' ');
    };
    for (const e of [miktar, sekil, fiyat, oran, dahil, birim, odeme]) e.addEventListener('input', guncelle); guncelle();
    const fiyatAlan = h('label', { class: 'alan' }, fiyatYazi, fiyat, acilis && h('span', { class: 'm' }, 'Aşağı yukarı kaça aldığın'));
    pencere(yeni ? 'Malzeme ekle' : acilis ? 'Eldeki stoku yaz' : 'Malzeme alışı', [acilis && h('p', { class: 'bilgi' }, 'Uygulamaya başlarken elinde olan malzeme için. Borç oluşturmaz, aylık harcamaya girmez.'), yeni && karo('tur', 'Ne aldın', O.MALZEME_TURLERI.map(([a, s]) => [a, a, s]), tur, a => { tur = a; birimOner(); guncelle(); }),
      izgara(yeni ? [alan('Malzeme adı', ad), alan('Birimi', birim)] : alan('Ürün', mal), alan('Miktar', miktar), !acilis && alan('Fiyatı nasıl yazacaksın', sekil), fiyatAlan, !acilis && [alan('Nereden aldın', ted, 'Yazmazsan ödendi sayılır'), odemeAlan, alan('KDV', oran), dahilAlan], alan('Tarih', t)), bilgi], async no => {
      if (yeni ? !ad.value.trim() : !mal.value) hataVer(yeni ? 'Malzeme adını yaz.' : 'Ürün seç.');
      const urun = { ad: ad.value, tur, birim: birim.value };
      if (yeni && bos()) { await api('malzeme', urun, { no }); return sonra('Malzeme kaydedildi. Fiyatını sonra "Fiyat gir" ile yazabilirsin.'); }
      const p = paraAl(fiyat, 'Fiyat');
      await api('alis', { ...(yeni ? { yeni_malzeme: urun } : { malzeme_id: +mal.value }), tedarikci_id: +ted?.value || null, acilis: !!acilis, miktar: sayiAl(miktar, 'Miktar'), ...(sekil.value === 'birim' ? { birim_fiyat: p } : { toplam_fiyat: p }), kdv_orani: acilis ? 0 : +oran.value, kdv_dahil: dahil.value === '1', odeme: ted?.value ? odeme.value || null : null, tarih: t.value }, { no }); await sonra(acilis ? 'Stok yazıldı.' : 'Alış kaydedildi.');
    });
  }
  function cikisFormu(is, malzemeId) {
    if (!acik('malzemeler').some(m => O.malzemeOzet(K.V, m).miktar > 0)) return bildir('Elde malzeme yok. Önce Alışlar bölümünden alış ekle.');
    const mal = secim('malzeme', acik('malzemeler').filter(m => O.malzemeOzet(K.V, m).miktar > 0).map(m => [m.id, `${m.ad} (elde ${stokSoz(m)})`]), malzemeId), miktar = girdi('miktar', { inputmode: 'decimal' }), t = tarihGir(), ac = girdi('aciklama'), bilgi = h('div', { class: 'bilgi' });
    const guncelle = () => { const m = bul('malzemeler', +mal.value), o = O.malzemeOzet(K.V, m), q = O.sayiOku(miktar.value); bilgi.textContent = !q ? `Elde ${O.sayiYaz(o.miktar)} ${m.birim} var.` : q > o.miktar ? `Elde yalnızca ${O.sayiYaz(o.miktar)} ${m.birim} var.` : `Maliyeti ${O.paraYaz(Math.round(o.deger * q / o.miktar))}, ortalama alış fiyatından.`; };
    mal.addEventListener('input', guncelle); miktar.addEventListener('input', guncelle); guncelle();
    pencere(is ? 'İşe malzeme çek' : 'Fire yaz', [izgara(alan('Malzeme', mal), alan('Miktar', miktar), alan('Tarih', t), alan(is ? 'Not' : 'Ne oldu', ac, is ? 'Boş bırakabilirsin' : 'Örnek: kırıldı, yanlış kesildi')), bilgi], async no => { await api('stok-cikis', { malzeme_id: +mal.value, is_id: is?.id ?? null, miktar: sayiAl(miktar, 'Miktar'), tarih: t.value, aciklama: ac.value }, { no }); await sonra(is ? 'Malzeme işe yazıldı.' : 'Fire yazıldı.'); });
  }
  function tedarikciOde(t) {
    const borc = O.tedarikciBorc(K.V, t.id), tutar = paraGir('tutar', borc), ta = tarihGir(), y = secim('yontem', O.YONTEMLER);
    pencere('Tedarikçiye ödeme', [h('p', { class: 'bilgi' }, `${t.ad} borcumuz ${O.paraYaz(borc)}.`), izgara(alan('Ödenen tutar (TL)', tutar), alan('Tarih', ta), alan('Nasıl ödendi', y))], async no => { await api(`tedarikci/${t.id}/ode`, { tutar: paraAl(tutar, 'Tutar'), tarih: ta.value, yontem: y.value }, { no }); await sonra('Ödeme kaydedildi.'); });
  }
  const alisIptal = a => silSor('Alış silinsin mi?', `${bul('malzemeler', a.malzeme_id).ad}, ${O.paraYaz(a.toplam)}. Malzeme stoktan, tutar borçtan düşer.`, `alis/${a.id}/iptal`, 'Alış silindi.');
  const malzemeSil = m => silSor('Ürün silinsin mi?', `${m.ad} listelerden kalkar. Eski alışları ve borcu durur. Aynı adla yeniden eklersen geçmişiyle geri gelir.`, `malzeme/${m.id}/sil`, 'Ürün silindi.');
  const cikisIptal = c => nedenSor('Malzeme çıkışını iptal et', 'Malzeme stoka geri döner.', `stok-cikis/${c.id}/iptal`, 'Malzeme stoka döndü.', 'Çıkışı iptal et');
  const degisimSoz = d => d == null ? 'Tek alış' : Math.abs(d) < .05 ? 'Değişmedi' : `${d > 0 ? '+' : '-'}%${O.sayiYaz(Math.round(Math.abs(d) * 10) / 10)}`;
  const tedAd = a => a.tedarikci_id ? bul('tedarikciler', a.tedarikci_id).ad : a.acilis ? 'Başlangıç stoğu' : 'Satıcı yazılmadı';
  const alisRozet = (a, kalan) => !a.acilis && borcRozet(kalan[a.id] || 0, a.toplam);
  function malzemeKart(m) {
    const V = K.V, o = O.malzemeOzet(V, m), kalan = O.alisKalan(V), al = V.alislar.filter(a => a.malzeme_id === m.id && canli(a)).reverse(), ck = V.cikislar.filter(c => c.malzeme_id === m.id).reverse();
    return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('div', null, h('h2', { class: 'buyuk' }, m.ad), h('div', { class: 'm' }, [m.tur, m.sinir ? `${O.sayiYaz(m.sinir)} ${m.birim} kalınca uyarır` : 'Uyarı sınırı yok'].filter(Boolean).join(' · '))), h('div', { class: 'dugmeler' }, dugme('Sil', () => malzemeSil(m)), dugme('Düzenle', () => malzemeFormu(m)), dugme('Eldeki stoku yaz', () => alisFormu(m.id, true)), o.miktar > 0 && dugme('Fire yaz', () => cikisFormu(null, m.id)), dugme('Alış ekle', () => alisFormu(m.id), 'y'))),
      h('div', { class: 'sayilar' }, [['Elde', `${O.sayiYaz(o.miktar)} ${m.birim}`], ['Son alış, KDV hariç', o.sonFiyat ? O.paraYaz(o.sonFiyat) : 'Yok'], ['Stok değeri', O.paraYaz(o.deger)]].map(([l, v]) => h('div', null, h('span', { class: 'm' }, l), h('strong', null, v)))),
      h('div', { class: 'yanyana' }, h('div', { class: 'dar' }, h('h2', null, 'Alış fiyatı geçmişi, KDV dahil'), al.length ? al.map(a => satir(h('strong', null, `${O.paraYaz(Math.round(a.toplam / a.miktar))} / ${m.birim}`), [gun(a.tarih), `${O.sayiYaz(a.miktar)} ${m.birim}`, tedAd(a)].join(' · '), alisRozet(a, kalan), h('span', { class: 'para' }, O.paraYaz(a.toplam)), dugme('Sil', () => alisIptal(a), 's'))) : h('p', { class: 'm' }, 'Henüz alış yok.')), h('div', { class: 'dar' }, h('h2', null, 'Nereye kullanıldı'), ck.length ? ck.map(c => kayit(c, c.is_id ? V.isler.find(i => i.id === c.is_id).ad : 'Fire', [gun(c.tarih), `${O.sayiYaz(c.miktar)} ${m.birim}`, c.aciklama], O.paraYaz(c.maliyet), () => cikisIptal(c))) : h('p', { class: 'm' }, 'Henüz kullanılmadı.'))));
  }
  function malzeme(id) {
    const V = K.V, m = acik('malzemeler').find(x => x.id === id), l = acik('malzemeler').map(x => ({ x, o: O.malzemeOzet(V, x) }));
    return h('div', { class: 'dizi' }, m && malzemeKart(m), h('section', { class: 'p' }, h('div', { class: 'bas' }, h('h2', null, 'Eldeki malzeme'), h('div', { class: 'dugmeler' }, h('a', { class: 'b', href: '#alis' }, 'Fiyatlar ve borçlar'), dugme('Eldeki stoku yaz', () => alisFormu(null, true)), dugme('Fire yaz', () => cikisFormu()), dugme('Malzeme ekle', () => urunEkle(), 'y'))),
      l.length ? [h('table', { class: 't liste' }, h('thead', null, h('tr', null, ['Malzeme', 'Elde', 'Son alış, KDV hariç', 'Stok değeri'].map((x, i) => h('th', { scope: 'col', class: i && 'r' }, x)))), h('tbody', null, l.map(({ x, o }) => h('tr', null, h('th', { scope: 'row' }, bag('malzeme/' + x.id, x.ad)), h('td', { class: 'r' }, o.azaldi && [rozet('Azaldı', 'w'), ' '], `${O.sayiYaz(o.miktar)} ${x.birim}`), h('td', { class: 'r', 'data-ad': 'Son alış' }, o.sonFiyat ? O.paraYaz(o.sonFiyat) : 'Yok'), h('td', { class: 'r', 'data-ad': 'Değeri' }, O.paraYaz(o.deger)))))), toplamSatir('Toplam stok değeri', O.paraYaz(topla(l, x => x.o.deger)))] : h('p', { class: 'm' }, 'Henüz malzeme yok. Önce elindeki malzemeyi yaz, sonra aldıkça ekle.')));
  }

  // ---- alışlar: ürün fiyatları, tedarikçiler ve borçlar
  let urunAra = '', urunTur = '';
  const kucuk = s => s.trim().toLocaleLowerCase('tr');
  const urunEkle = tur => alisFormu(null, false, '', { tur });
  let alisAyi = null;
  const ozetSerit = l => h('section', { class: 'ozet' }, l.map(([a, v, s]) => h('div', null, h('span', { class: 'm' }, a), h('strong', null, v), h('span', { class: 'm' }, s))));
  const tedarikciSil = t => silSor('Tedarikçi silinsin mi?', `${t.ad} listelerden kalkar. Eski alışları durur.`, `tedarikci/${t.id}/sil`, 'Tedarikçi silindi.');
  const alisSatir = (a, kalan, adla) => { const m = bul('malzemeler', a.malzeme_id); return simgeli(turSimge(m), satir(m.silindi ? h('strong', null, m.ad) : bag('malzeme/' + m.id, m.ad), [adla && tedAd(a), gun(a.tarih), `${O.sayiYaz(a.miktar)} ${m.birim} × ${O.paraYaz(Math.round(a.toplam / a.miktar))}`].filter(Boolean).join(' · '), alisRozet(a, kalan), h('span', { class: 'para' }, O.paraYaz(a.toplam)), dugme('Sil', () => alisIptal(a), 's')), m.tur); };
  const odemeSatir = (o, ad, yol) => satir(h('strong', null, ad), [gun(o.tarih), o.yontem, kisiAd(o.giren) + ' girdi'].join(' · '), h('span', { class: 'para' }, O.paraYaz(o.tutar)), dugme('Sil', () => silSor('Ödeme silinsin mi?', `${gun(o.tarih)} tarihli ${O.paraYaz(o.tutar)} ödeme silinir, borç geri artar.`, `${yol}/${o.id}/iptal`, 'Ödeme silindi.'), 's'));
  function tedarikciKart(t, kalan) {
    const V = K.V, al = V.alislar.filter(a => a.tedarikci_id === t.id && canli(a)).reverse(), od = V.tedarikciOdemeleri.filter(o => o.tedarikci_id === t.id && canli(o)).reverse(), borc = O.tedarikciBorc(V, t.id), top = topla(al, a => a.toplam);
    return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('div', null, h('h2', { class: 'buyuk' }, t.ad), h('div', { class: 'm' }, t.telefon && telBag(t.telefon), t.notlar)), h('div', { class: 'dugmeler' }, dugme('Sil', () => tedarikciSil(t)), dugme('Düzenle', () => tedarikciFormu(t)), dugme('Alış ekle', () => alisFormu(null, false, t.id)), borc > 0 && dugme('Öde', () => tedarikciOde(t), 'y'))),
      h('div', { class: 'sayilar' }, [['Toplam alış', top], ['Ödenen', top - borc], ['Kalan borcumuz', borc]].map(([l, v]) => h('div', null, h('span', { class: 'm' }, l), h('strong', null, O.paraYaz(v))))),
      h('div', { class: 'yanyana' }, h('div', { class: 'genis' }, h('h2', null, 'Aldıklarımız'), al.length ? al.map(a => alisSatir(a, kalan)) : h('p', { class: 'm' }, 'Henüz alış yok.')), h('div', { class: 'dar' }, h('h2', null, 'Yaptığımız ödemeler'), od.length ? od.map(o => odemeSatir(o, o.alis_id ? 'Alışta ödendi' : 'Borç ödemesi', 'tedarikci-odeme')) : h('p', { class: 'm' }, 'Henüz ödeme yok.'))));
  }
  // Ay ay malzemeye verilen para
  function ayKart(A) {
    const V = K.V, urun = new Map(); for (const a of A.liste) urun.set(a.malzeme_id, (urun.get(a.malzeme_id) || 0) + a.toplam);
    const once = O.alisAy(V, O.ayKaydir(A.ay, -1)).toplam, fark = A.toplam - once, son6 = [0, 1, 2, 3, 4, 5].map(i => O.ayKaydir(A.ay, -i)).map(a => [O.ayYaz(a), O.alisAy(V, a).toplam]);
    return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('h2', null, 'Ayda malzemeye verilen para'), aySec(A.ay, a => { alisAyi = a; K.ciz(); })), h('div', { class: 'dev' }, O.paraYaz(A.toplam)),
      h('p', { class: 'm' }, [`${A.liste.length} alış, KDV dahil`, A.toplam > 0 && `${O.paraYaz(A.toplam - A.borc)} ödendi`, A.borc > 0 && `${O.paraYaz(A.borc)} borç duruyor`, once > 0 && fark !== 0 && `önceki aydan ${O.paraYaz(Math.abs(fark))} ${fark > 0 ? 'fazla' : 'az'}`].filter(Boolean).join(' · ')),
      h('div', { class: 'yanyana ayrinti' }, h('div', { class: 'dar' }, h('h2', null, 'Hangi malzemeye'), urun.size ? cubuklar([...urun].map(([id, k]) => [bul('malzemeler', id).ad, k, 'malzeme/' + id]).sort((a, b) => b[1] - a[1])) : h('p', { class: 'm' }, 'Bu ay malzeme alınmadı.')), h('div', { class: 'dar' }, h('h2', null, 'Son 6 ay'), cubuklar(son6))));
  }
  function alislar(id) {
    const V = K.V, t = acik('tedarikciler').find(x => x.id === id), kalan = O.alisKalan(V), al = V.alislar.filter(canli), borclu = acik('tedarikciler').map(x => [x, O.tedarikciBorc(V, x.id)]).sort((a, b) => b[1] - a[1] || a[0].ad.localeCompare(b[0].ad, 'tr')), ay = alisAyi ?? bugunAy(), A = O.alisAy(V, ay, kalan), buAy = O.alisAy(V, bugunAy(), kalan), liste = h('div'), turler = h('div', { class: 'dugmeler turler' });
    const urunSatir = m => {
      const o = O.malzemeOzet(V, m), son = al.filter(a => a.malzeme_id === m.id).at(-1), borc = topla(al.filter(a => a.malzeme_id === m.id && a.tedarikci_id), a => kalan[a.id]), d = o.degisim;
      return simgeli(turSimge(m), satir(bag('malzeme/' + m.id, m.ad), son ? `${tedAd(son)} · ${gun(son.tarih)} · ${O.sayiYaz(son.miktar)} ${m.birim}` : 'Fiyatı henüz girilmedi', son && borc > 0 && rozet(`Borç ${O.paraYaz(borc)}`, 'w'), son && !borc && !son.acilis && rozet('Borç yok', 'ok'), o.sonFiyat && h('span', { class: 'fiyat' }, h('span', { class: 'para' }, `${O.paraYaz(o.sonOdenen)} / ${m.birim}`), d != null && h('span', { class: 'm' + (d >= .05 ? ' eksi' : '') }, Math.abs(d) < .05 ? 'Fiyat aynı' : `${degisimSoz(d)} ${d > 0 ? 'zam' : 'indirim'}`)), dugme(son ? 'Alış ekle' : 'Fiyat gir', () => alisFormu(m.id), son ? 's' : 's y'), dugme('Sil', () => malzemeSil(m), 's')), m.tur);
    };
    const tum = acik('malzemeler'), turAd = m => O.MALZEME_TURLERI.some(x => x[0] === m.tur) ? m.tur : 'Diğer';
    if (urunTur && !tum.some(m => turAd(m) === urunTur)) urunTur = '';
    const cizListe = () => {
      const l = tum.filter(m => (!urunTur || turAd(m) === urunTur) && kucuk(m.ad).includes(kucuk(urunAra)));
      liste.replaceChildren(...(l.length ? l.map(urunSatir) : [h('p', { class: 'm' }, 'Aradığın ürün yok.')]));
      turler.replaceChildren(...[['', 'Hepsi'], ...O.MALZEME_TURLERI.filter(x => tum.some(m => turAd(m) === x[0])).map(x => [x[0], x[0], x[1]])].map(([a, y, s]) => h('button', { type: 'button', class: 'b s', 'aria-pressed': String(a === urunTur), onclick: () => { urunTur = a; cizListe(); } }, s && ikon(s), `${y} (${a ? tum.filter(m => turAd(m) === a).length : tum.length})`)));
    };
    cizListe();
    return h('div', { class: 'dizi' }, ozetSerit([['Tedarikçilere borcumuz', O.paraYaz(topla(borclu, x => x[1])), `${borclu.filter(x => x[1] > 0).length} tedarikçi`], ['Bu ay aldığımız', O.paraYaz(buAy.toplam), `${buAy.liste.length} alış`], ['Takip edilen malzeme', String(tum.length), `${acik('tedarikciler').length} tedarikçiden`]]), t && tedarikciKart(t, kalan), al.some(a => !a.acilis) && ayKart(A, kalan),
      h('section', { class: 'p' }, h('div', { class: 'bas' }, h('h2', null, 'Malzemeler ve fiyatları'), h('div', { class: 'dugmeler' }, tum.length > 0 && dugme('Kayıtlı malzemeden al', () => alisFormu()), dugme('Malzeme ekle', () => urunEkle(), 'y'))),
        tum.length ? [h('p', { class: 'm' }, 'Birim fiyatlar son alıştan, KDV dahil. Fiyat geçmişi için adına dokun.'), h('div', { class: 'araclar' }, h('input', { class: 'in', type: 'search', placeholder: 'Malzeme ara', 'aria-label': 'Malzeme ara', value: urunAra, oninput: e => { urunAra = e.target.value; cizListe(); } }), turler), liste]
          : [h('p', { class: 'bilgi' }, 'Ne aldığını seç; miktarını, fiyatını ve nereden aldığını yaz. Sonraki alışlarda zam gelip gelmediğini burada görürsün.'), h('div', { class: 'dugmeler' }, O.MALZEME_TURLERI.map(([a, s]) => h('button', { type: 'button', class: 'b', onclick: () => urunEkle(a) }, ikon(s), a)))]),
      h('div', { class: 'yanyana' }, h('section', { class: 'p dar' }, h('div', { class: 'bas' }, h('h2', null, 'Tedarikçiler'), dugme('Tedarikçi ekle', () => tedarikciFormu(), 's')), borclu.length ? borclu.map(([x, b]) => satir(bag('alis/' + x.id, x.ad), b ? 'Borcumuz var' : 'Borcumuz yok', h('span', { class: 'para' }, O.paraYaz(b)), b > 0 && dugme('Öde', () => tedarikciOde(x), 's y'))) : h('p', { class: 'm' }, 'Henüz tedarikçi yok.')),
        h('section', { class: 'p genis' }, h('h2', null, `${O.ayYaz(ay)} alışları`), A.liste.length ? [...A.liste].reverse().map(a => alisSatir(a, kalan, true)) : h('p', { class: 'm' }, 'Bu ay malzeme alınmadı.'))));
  }

  // ---- dış işler: boyacı, kapakçı gibi esnafa yaptırılan iş ve borcumuz
  const meslekSimge = u => O.simgeBul(O.MESLEKLER, u.meslek);
  let disHepsi = false;
  function ustaFormu(u, bitince) {
    const ad = girdi('ad', { value: u?.ad, placeholder: 'Örnek: Boyacı Hasan' }), tel = girdi('tel', { type: 'tel', value: u?.telefon }), not = girdi('not', { value: u?.notlar }); let meslek = u?.meslek || '';
    pencere(u ? 'Ustayı düzenle' : 'Yeni usta', [karo('meslek', 'Ne iş yapıyor', O.MESLEKLER.map(([a, s]) => [a, a, s]), meslek, a => { meslek = a; }), izgara(alan('Adı veya dükkânı', ad), alan('Telefon', tel), alan('Not', not, null, 'tam'))], async no => {
      if (!meslek) hataVer('Ne iş yaptığını seç.');
      const y = await api(u ? 'usta/' + u.id : 'usta', { ad: ad.value, meslek, telefon: tel.value, notlar: not.value, surum: u?.surum }, { y: u ? 'PUT' : 'POST', no }); await bitir(y, bitince, 'Usta kaydedildi.');
    });
  }
  // Ödenecek kayıt girilirken sorulur. Evet denirse gününde herkesin telefonuna bildirim gider.
  const hatirlatSor = deger => { const e = secim('hatirlat', [['', 'Seç'], ['1', 'Evet, günü gelince bildir'], ['0', 'Hayır']], deger == null ? '' : deger ? '1' : '0'); return { e: alan('Günü gelince hatırlatılsın mı?', e, 'Bildirim herkesin telefonuna gider'), al: () => e.value ? e.value === '1' : hataVer('Hatırlatılsın mı, Evet veya Hayır seç.') }; };
  const zil = (tur, k) => h('button', { type: 'button', class: 'b s zil', 'aria-pressed': String(!!k.hatirlat), title: k.hatirlat ? 'Günü gelince bildirilecek. Kapatmak için dokun' : 'Bildirim kapalı. Açmak için dokun', 'aria-label': `${k.ad}: ödeme günü bildirimi`, onclick: async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await api('hatirlat', { tur, id: k.id, hatirlat: !k.hatirlat }); await sonra(k.hatirlat ? 'Bildirim kapatıldı.' : 'Günü gelince herkese bildirilecek.'); } catch (x) { bildir(x.message); b.disabled = false; }
  } }, ikon(k.hatirlat ? 'zil' : 'zilyok'));
  function ustaIsiFormu({ is, ustaId } = {}) {
    const hat = hatirlatSor();
    const usta = secimYeni('usta', () => acik('ustalar').map(u => [u.id, `${u.ad} (${u.meslek})`]), ustaId, '+ Yeni usta ekle', f => ustaFormu(null, f)), ad = girdi('ad', { placeholder: 'Örnek: 12 kapak lake boya' }), tutar = paraGir('tutar'), pesin = paraGir('pesin'), yontem = secim('yontem', O.YONTEMLER), t = tarihGir(), son = girdi('son', { type: 'date', bosalir: true });
    const bizim = secim('is', [['', 'Bir işe bağlı değil'], ...K.V.isler.filter(i => i.gecerli && !i.devir).sort((a, b) => O.isGuncel(b) - O.isGuncel(a)).map(i => [i.id, `${i.ad}, ${musteri(i.musteri_id).ad}`])], is?.id ?? '', { disabled: !!is }), bilgi = h('p', { class: 'm', 'aria-live': 'polite' }), yAlan = alan('Peşinat nasıl verildi', yontem);
    const guncelle = () => { const a = O.paraOku(tutar.value), p = O.paraOku(pesin.value) || 0; yAlan.hidden = !p; hat.e.hidden = !son.value; bilgi.textContent = !a ? '' : p > a ? 'Peşin verilen, tutardan fazla.' : p === a ? 'Borç kalmaz.' : `${O.paraYaz(a - p)} borç yazılır.`; };
    tutar.addEventListener('input', guncelle); pesin.addEventListener('input', guncelle); son.addEventListener('input', guncelle); guncelle();
    pencere('Dışarıya iş ver', [izgara(alan('Usta', usta), alan('Yaptırılan iş', ad), alan('Hangi işimiz için', bizim, 'Seçersen o işin maliyetine yazılır'), alan('Anlaşılan tutar (TL)', tutar), alan('Peşin verilen (TL)', pesin, 'Vermediysen boş bırak'), yAlan, alan('Tarih', t), alan('Son ödeme günü', son, 'Belli değilse boş bırak'), hat.e), bilgi], async no => {
      if (!usta.value) hataVer('Usta seç.');
      await api('usta-isi', { usta_id: +usta.value, is_id: +bizim.value || null, ad: ad.value, tutar: paraAl(tutar, 'Tutar'), odenen: pesin.value.trim() && O.paraOku(pesin.value) !== 0 ? paraAl(pesin, 'Peşin verilen') : 0, yontem: yontem.value, tarih: t.value, son_odeme: son.value || null, hatirlat: !!son.value && hat.al() }, { no }); await sonra('Dışarıya verilen iş kaydedildi.');
    });
  }
  function ustaOde(u) {
    const borc = O.ustaBorc(K.V, u.id), tutar = paraGir('tutar', borc), t = tarihGir(), y = secim('yontem', O.YONTEMLER);
    pencere('Ustaya ödeme', [h('p', { class: 'bilgi' }, `${u.ad} borcumuz ${O.paraYaz(borc)}. Bir kısmını da ödeyebilirsin.`), izgara(alan('Ödenen tutar (TL)', tutar), alan('Tarih', t), alan('Nasıl ödendi', y))], async no => { await api(`usta/${u.id}/ode`, { tutar: paraAl(tutar, 'Tutar'), tarih: t.value, yontem: y.value }, { no }); await sonra('Ödeme kaydedildi.'); });
  }
  const ustaIsiSil = i => silSor('Verilen iş silinsin mi?', `${i.ad}, ${O.paraYaz(i.tutar)}. Borçtan düşer, bağlı olduğu işin maliyetinden de çıkar.`, `usta-isi/${i.id}/iptal`, 'Verilen iş silindi.');
  function ustaIsiSatir(i, kalan, yer) {
    const V = K.V, u = bul('ustalar', i.usta_id), is = i.is_id && V.isler.find(x => x.id === i.is_id);
    return simgeli(meslekSimge(u), satir(h('strong', null, i.ad), [yer !== 'usta' && (u.silindi ? u.ad : bag('dis/' + u.id, u.ad)), gun(i.tarih), yer !== 'is' && (is ? bag('is/' + is.id, `${is.ad}, ${musteri(is.musteri_id).ad}`) : 'İşe bağlı değil'), kalan[i.id] > 0 && i.son_odeme && `Son gün ${gun(i.son_odeme)}`].filter(Boolean).flatMap((x, n) => n ? [' · ', x] : [x]), kalan[i.id] > 0 && i.son_odeme && i.son_odeme < V.bugun && rozet('Gecikti', 'bad'), borcRozet(kalan[i.id], i.tutar), h('span', { class: 'para' }, O.paraYaz(i.tutar)), kalan[i.id] > 0 && i.son_odeme && zil('usta', i), dugme('Sil', () => ustaIsiSil(i), 's')), u.meslek);
  }
  function ustaKart(u, kalan) {
    const V = K.V, l = V.ustaIsleri.filter(i => i.usta_id === u.id && canli(i)).reverse(), od = V.ustaOdemeleri.filter(o => o.usta_id === u.id && canli(o)).reverse(), borc = O.ustaBorc(V, u.id), top = topla(l, i => i.tutar);
    return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('div', null, h('h2', { class: 'buyuk' }, u.ad), h('div', { class: 'm' }, u.telefon && telBag(u.telefon), [u.meslek, u.notlar].filter(Boolean).join(' · '))), h('div', { class: 'dugmeler' }, dugme('Sil', () => silSor('Usta silinsin mi?', `${u.ad} listelerden kalkar. Eski işleri ve ödemeleri durur.`, `usta/${u.id}/sil`, 'Usta silindi.')), dugme('Düzenle', () => ustaFormu(u)), dugme('İş ver', () => ustaIsiFormu({ ustaId: u.id })), borc > 0 && dugme('Öde', () => ustaOde(u), 'y'))),
      h('div', { class: 'sayilar' }, [['Yaptırılan iş', top], ['Ödenen', top - borc], ['Kalan borcumuz', borc]].map(([a, v]) => h('div', null, h('span', { class: 'm' }, a), h('strong', null, O.paraYaz(v))))),
      h('div', { class: 'yanyana' }, h('div', { class: 'genis' }, h('h2', null, 'Verdiğimiz işler'), l.length ? l.map(i => ustaIsiSatir(i, kalan, 'usta')) : h('p', { class: 'm' }, 'Henüz iş verilmedi.')), h('div', { class: 'dar' }, h('h2', null, 'Yaptığımız ödemeler'), od.length ? od.map(o => odemeSatir(o, o.usta_isi_id ? 'Peşinat' : 'Borç ödemesi', 'usta-odeme')) : h('p', { class: 'm' }, 'Henüz ödeme yok.'))));
  }
  function disIsler(id) {
    const V = K.V, us = acik('ustalar').map(u => [u, O.ustaBorc(V, u.id)]).sort((a, b) => b[1] - a[1] || a[0].ad.localeCompare(b[0].ad, 'tr')), u = acik('ustalar').find(x => x.id === id), kalan = O.ustaIsiKalan(V), l = V.ustaIsleri.filter(canli).reverse(), borclu = l.filter(i => kalan[i.id] > 0), buAy = l.filter(i => i.tarih.startsWith(bugunAy())), gec = borclu.filter(i => i.son_odeme && i.son_odeme < V.bugun), gor = disHepsi ? l : borclu;
    if (!us.length && !l.length) return h('section', { class: 'p' }, h('h2', { class: 'buyuk' }, 'Dışarıya yaptırdığın işler'), h('p', { class: 'bilgi' }, 'Boyacı, kapakçı, döşemeci gibi esnafı ekle. Verdiğin işi ve tutarını yaz, ne kadar borcun kaldığını burada takip et.'), h('div', { class: 'dugmeler' }, dugme('Usta ekle', () => ustaFormu(), 'y'), dugme('Dışarıya iş ver', () => ustaIsiFormu())));
    return h('div', { class: 'dizi' }, ozetSerit([['Ustalara borcumuz', O.paraYaz(topla(us, x => x[1])), `${us.filter(x => x[1] > 0).length} usta`], ['Bu ay yaptırılan', O.paraYaz(topla(buAy, i => i.tutar)), `${buAy.length} iş`], ['Günü geçen borç', O.paraYaz(topla(gec, i => kalan[i.id])), gec.length ? `${gec.length} iş` : 'Geciken yok']]), u && ustaKart(u, kalan),
      h('div', { class: 'yanyana' }, h('section', { class: 'p dar' }, h('div', { class: 'bas' }, h('h2', null, 'Ustalar'), dugme('Usta ekle', () => ustaFormu(), 's')), us.map(([x, b]) => simgeli(meslekSimge(x), satir(bag('dis/' + x.id, x.ad), x.meslek, h('span', { class: 'para' }, b ? O.paraYaz(b) : 'Borç yok'), b > 0 && dugme('Öde', () => ustaOde(x), 's y')), x.meslek))),
        h('section', { class: 'p genis' }, h('div', { class: 'bas' }, h('h2', null, 'Verilen işler'), h('div', { class: 'dugmeler' }, [[false, `Borcu kalan (${borclu.length})`], [true, `Hepsi (${l.length})`]].map(([k, y]) => h('button', { type: 'button', class: 'b s', 'aria-pressed': String(k === disHepsi), onclick: () => { disHepsi = k; K.ciz(); } }, y)), dugme('Dışarıya iş ver', () => ustaIsiFormu(), 's y'))), gor.length ? gor.map(i => ustaIsiSatir(i, kalan)) : h('p', { class: 'm' }, l.length ? 'Borcu kalan iş yok.' : 'Henüz iş verilmedi.'))));
  }

  // ---- giderler
  const kalemIkon = k => h('span', { class: 'kalem', title: O.kalemAdi(k) }, ikon(O.ozelKalem(k) ? 'etiket' : k));
  // Kalem seçilince adı boşsa kendiliğinden yazılır.
  function kalemSec(deger, ad, ozel, harcama) {
    let k = deger || '', son = O.kalemAdi(deger);
    const uyari = h('p', { class: 'm' }), bak = () => { uyari.textContent = k === 'kredikarti' ? 'Kartla aldığın malzemeyi Alışlar bölümüne yazdıysan burada yeniden yazma, iki kez gider olur.' : ''; };
    const adYaz = y => { if (!ad.value.trim() || ad.value === son) ad.value = y; son = ad.value; };
    // Daha önce eklenen kendi kalemlerin de listede çıkar.
    const kendi = [...new Set([...K.V.sabitler, ...K.V.ekstralar.filter(canli)].map(x => x.kalem).filter(O.ozelKalem))].sort((a, b) => a.localeCompare(b, 'tr')), hazir = O.GIDER_KALEMLERI.filter(x => !ozel || x[2]), l = (harcama ? O.harcamaSirasi(hazir) : hazir).filter(x => x[0] !== 'diger').map(([a, y]) => [a, y, a]);
    const yeniAd = girdi('yeniKalem', { maxlength: 30, placeholder: 'Örnek: Fuar, bağış, park' }), yeniAlan = alan('Yeni kalemin adı', yeniAd, 'Bir kez yaz, sonraki giderlerde listede çıkar'); yeniAlan.hidden = true;
    yeniAd.addEventListener('input', () => adYaz(yeniAd.value));
    const kutu = karo('kalem', 'Gider kalemi', [...l, ...kendi.map(x => [x, O.kalemAdi(x), 'etiket']), ['diger', 'Diğer', 'diger'], ['yeni', 'Yeni kalem ekle', 'arti']], k, (a, y) => { k = a; yeniAlan.hidden = a !== 'yeni'; adYaz(a === 'diger' ? '' : a === 'yeni' ? yeniAd.value : y); bak(); if (a === 'yeni') yeniAd.focus(); });
    const yeniAl = () => { const y = kucuk(yeniAd.value).replace(/\s+/g, ' '); if (!y) hataVer('Yeni kalemin adını yaz.'); return O.GIDER_KALEMLERI.find(x => kucuk(x[1]) === y)?.[0] ?? kendi.find(x => kucuk(O.kalemAdi(x)) === y) ?? '*' + yeniAd.value.trim(); };
    bak();
    return { e: [kutu, uyari, yeniAlan], al: () => k === 'yeni' ? yeniAl() : k || hataVer('Gider kalemi seç.') };
  }
  let giderAy = null;
  const aySec = (deger, degisti) => h('div', { class: 'dugmeler' }, dugme('‹', () => degisti(O.ayKaydir(deger, -1)), 's onceki'), h('strong', null, O.ayYaz(deger)), dugme('›', () => degisti(O.ayKaydir(deger, 1)), 's sonraki'));
  const ayListe = (bas, n) => Array.from({ length: n }, (_, i) => { const a = O.ayKaydir(bas, i); return [a, O.ayYaz(a)]; });
  function sabitFormu(s) {
    const hat = hatirlatSor(s?.hatirlat);
    const bu = bugunAy(), yeni = !s, simdiki = s && (O.sabitTutar(s, bu) || s.tutarlar[0].tutar);
    const ad = girdi('ad', { value: s?.ad, placeholder: 'Örnek: Dükkân kirası' }), kalem = kalemSec(s?.kalem, ad), tutar = paraGir('tutar', simdiki), siklik = secim('siklik', [['aylik', 'Her ay'], ['yillik', 'Yılda bir']], s?.siklik ?? 'aylik', { disabled: !yeni }), g = girdi('gun', { inputmode: 'numeric', value: s?.gun }), ay = secim('ay', O.AY_ADLARI.map((a, i) => [i + 1, a]), s?.ay ?? +bu.slice(5)), bas = secim('bas', ayListe(O.ayKaydir(bu, -11), 24), bu), tutarAy = secim('tutarAy', ayListe(s && s.baslangic_ay > bu ? s.baslangic_ay : bu, 12), null), bitis = secim('bitis', [['', 'Devam ediyor'], ...ayListe(s && s.bitis_ay && s.bitis_ay < O.ayKaydir(bu, -1) ? s.bitis_ay : s && s.baslangic_ay > O.ayKaydir(bu, -1) ? s.baslangic_ay : O.ayKaydir(bu, -1), 14)], s?.bitis_ay ?? '');
    const ayAlan = alan('Hangi ay ödenir', ay), tutarYazi = h('span', { class: 'm' }), guncelle = () => { const y = siklik.value === 'yillik', t = O.paraOku(tutar.value); ayAlan.hidden = !y; tutarYazi.textContent = y ? `Yıllık tutarı yaz.${t ? ` Her aya ${O.paraYaz(Math.round(t / 12))} yazılır.` : ''}` : 'Aylık tutar'; };
    siklik.addEventListener('input', guncelle); tutar.addEventListener('input', guncelle); guncelle();
    pencere(yeni ? 'Sabit gider ekle' : 'Sabit gideri düzenle', [kalem.e, izgara(alan('Gider adı', ad), alan('Ne sıklıkta', siklik), h('label', { class: 'alan' }, h('span', null, 'Tutar (TL)'), tutar, tutarYazi), alan('Ayın kaçında ödenir', g), ayAlan, hat.e, yeni ? alan('Hangi aydan başlasın', bas, 'Önceki aylar borç olarak görünür') : [alan('Tutar değiştiyse hangi aydan', tutarAy, 'Önceki ayların gideri değişmez'), alan('Son ayı', bitis, 'Gider bittiyse seç')])], async no => {
      const gn = +g.value; if (!Number.isInteger(gn) || gn < 1 || gn > 31) hataVer('Ödeme günü 1 ile 31 arasında olmalı.');
      const t = paraAl(tutar, 'Tutar'), v = { kalem: kalem.al(), ad: ad.value, gun: gn, ay: siklik.value === 'yillik' ? +ay.value : null, hatirlat: hat.al() };
      if (yeni) Object.assign(v, { siklik: siklik.value, baslangic_ay: bas.value, tutar: t }); else { v.surum = s.surum; v.bitis_ay = bitis.value || null; if (t !== O.sabitTutar(s, tutarAy.value)) Object.assign(v, { tutar: t, tutar_ay: tutarAy.value }); }
      await api(yeni ? 'sabit' : 'sabit/' + s.id, v, { y: yeni ? 'POST' : 'PUT', no }); await sonra('Gider kaydedildi.');
    });
  }
  function sabitOdeFormu(x) {
    const yil = x.s.siklik === 'yillik', tutar = paraGir('tutar', x.plan, { readonly: yil }), t = tarihGir();
    pencere('Gider ödendi', [h('p', { class: 'bilgi' }, `${x.s.ad}, ${O.ayYaz(x.ay)}.` + (yil ? '' : ' Fatura farklı geldiyse tutarı değiştir, o ayın gideri buna göre yazılır.')), izgara(alan('Ödenen tutar (TL)', tutar, yil && 'Değiştiyse önce gideri düzenle'), alan('Ödeme tarihi', t))], async no => { await api(`sabit/${x.s.id}/ode`, { donem: x.ay, tutar: paraAl(tutar, 'Tutar'), tarih: t.value }, { no }); await sonra('Ödeme kaydedildi.'); });
  }
  function ekstraFormu(is) {
    const hat = hatirlatSor(); hat.e.hidden = true;
    const ad = girdi('ad', { placeholder: is ? 'Örnek: nakliye, montaj' : 'Örnek: Kamyonet yakıtı' }), kalem = kalemSec(null, ad, !!is, true), tutar = paraGir('tutar'), t = tarihGir(), od = secim('odendi', [['1', 'Ödendi'], ['0', 'Daha ödenmedi']]), son = girdi('son', { type: 'date', value: K.V.bugun }), sonAlan = alan('Son ödeme günü', son); sonAlan.hidden = true;
    od.addEventListener('input', () => { sonAlan.hidden = hat.e.hidden = od.value === '1'; });
    pencere(is ? 'İşe özel gider' : 'Harcama ekle', [kalem.e, izgara(alan('Gider adı', ad), alan('Tutar (TL)', tutar), alan('Tarih', t), alan('Ödeme', od), sonAlan, hat.e)], async no => { await api('ekstra', { kalem: kalem.al(), is_id: is?.id ?? null, ad: ad.value, tutar: paraAl(tutar, 'Tutar'), tarih: t.value, odendi: od.value === '1', son_odeme: son.value, hatirlat: od.value === '0' && hat.al() }, { no }); await sonra('Gider kaydedildi.'); });
  }
  function ekstraOde(e) { const t = tarihGir(); pencere('Gider ödendi', [h('p', { class: 'bilgi' }, `${e.ad}, ${O.paraYaz(e.tutar)}.`), alan('Ödeme tarihi', t)], async no => { await api(`ekstra/${e.id}/ode`, { tarih: t.value }, { no }); await sonra('Ödeme kaydedildi.'); }); }
  const ikonlu = (k, s) => { s.querySelector('.gen').prepend(kalemIkon(k)); s.classList.add('ikonlu'); return s; };
  const ekstraSatir = (e, ...on) => ikonlu(e.kalem, kayit(e, e.ad, [...on, gun(e.tarih), e.odeme_tarihi ? 'Ödendi' : `Son gün ${gun(e.son_odeme)}`], O.paraYaz(e.tutar), () => nedenSor('Gideri iptal et', `${e.ad}, ${O.paraYaz(e.tutar)}. Kayıt üstü çizili kalır.`, `ekstra/${e.id}/iptal`, 'Gider iptal edildi.', 'Gideri iptal et'), !e.odeme_tarihi && [e.son_odeme < K.V.bugun && rozet('Gecikti', 'bad'), zil('ekstra', e), dugme('Ödendi yap', () => ekstraOde(e), 's y')]));
  function giderler() {
    const V = K.V, ay = giderAy ?? bugunAy(), l = O.sabitAy(V, ay), geciken = O.odenmemisSabit(V, O.ayKaydir(bugunAy(), -1)), ek = V.ekstralar.filter(e => !e.is_id && e.tarih.startsWith(ay)).reverse(), eskiEk = V.ekstralar.filter(e => canli(e) && !e.odeme_tarihi && (e.is_id || !e.tarih.startsWith(ay))), { fire, dis } = O.raporAy(V, ay), isAdi = e => e.is_id && 'İş: ' + V.isler.find(i => i.id === e.is_id).ad;
    const sabitSatir = x => ikonlu(x.s.kalem, satir(h('strong', null, x.s.ad), [x.s.siklik === 'yillik' ? `Yıllık ${O.paraYaz(x.plan)}, aya bölündü${x.odenir ? `, son gün ${gun(x.vade)}` : ''}` : `Son gün ${gun(x.vade)}`, x.odeme && `${gun(x.odeme.tarih)} ödendi, ${kisiAd(x.odeme.giren)} girdi`].filter(Boolean).join(' · '), h('span', { class: 'para' }, O.paraYaz(x.gider)), zil('sabit', x.s), dugme('Düzenle', () => sabitFormu(x.s), 's'), x.odenir && (x.odeme ? dugme('Ödemeyi geri al', () => nedenSor('Gider ödemesini iptal et', `${x.s.ad} yeniden ödenmedi olur.`, `gider-odeme/${x.odeme.id}/iptal`, 'Ödeme iptal edildi.', 'Ödemeyi iptal et'), 's') : [x.vade < V.bugun && rozet('Gecikti', 'bad'), dugme('Ödendi yap', () => sabitOdeFormu(x), 's y')])));
    return h('div', { class: 'dizi' }, geciken.length > 0 && h('section', { class: 'p' }, h('h2', null, 'Önceki aylardan ödenmeyenler'), geciken.map(x => ikonlu(x.s.kalem, satir(h('strong', null, x.s.ad), O.ayYaz(x.ay), h('span', { class: 'para' }, O.paraYaz(x.plan)), dugme('Ödendi yap', () => sabitOdeFormu(x), 's y'))))),
      h('div', { class: 'bas' }, aySec(ay, a => { giderAy = a; K.ciz(); }), h('div', { class: 'dugmeler' }, dugme('Sabit gider ekle', () => sabitFormu()), dugme('Harcama ekle', () => ekstraFormu(), 'y'))), h('div', { class: 'satir toplam aygider' }, h('span', null, 'Ayın gideri'), h('span', { class: 'para' }, O.paraYaz(topla(l, x => x.gider) + topla(ek.filter(canli), e => e.tutar) + fire + dis))),
      h('div', { class: 'yanyana' }, h('section', { class: 'p genis' }, h('h2', null, 'Sabit giderler'), l.length ? l.map(sabitSatir) : h('p', { class: 'm' }, 'Bu ay için sabit gider yok. Kira, maaş, SSK ve sigortayı bir kez ekle, her ay kendiliğinden gelir.'), toplamSatir('Aylık toplam', O.paraYaz(topla(l, x => x.gider)))),
        h('section', { class: 'p dar' }, h('h2', null, 'Diğer harcamalar'), ek.length ? ek.map(e => ekstraSatir(e)) : h('p', { class: 'm' }, 'Bu ay başka harcama yok. Yakıt, yemek, tamir gibi harcadıklarını "Harcama ekle" ile yaz.'), toplamSatir('Bu ay', O.paraYaz(topla(ek.filter(canli), e => e.tutar))), fire > 0 && h('p', { class: 'm' }, `Ayrıca ${O.paraYaz(fire)} fire yazıldı.`), dis > 0 && h('p', { class: 'm' }, `Ayrıca ustalara ${O.paraYaz(dis)} iş yaptırıldı.`), eskiEk.length > 0 && [h('h2', { class: 'ara' }, 'Ödenmemiş öteki giderler'), eskiEk.map(e => ekstraSatir(e, isAdi(e)))])));
  }

  // ---- işin maliyeti
  function isMaliyetKart(is) {
    const V = K.V, m = O.isMaliyet(V, is), c = V.cikislar.filter(x => x.is_id === is.id), e = V.ekstralar.filter(x => x.is_id === is.id), us = V.ustaIsleri.filter(x => x.is_id === is.id && canli(x)), usKalan = O.ustaIsiKalan(V);
    const cubuk = h('div', { class: 'bolme', 'aria-hidden': 'true' }, h('i', { en: Math.min(100, m.toplam / is.net * 100) + '%' }));
    return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('h2', null, 'Maliyet ve kazanç'), is.gecerli && h('div', { class: 'dugmeler' }, dugme('Gider ekle', () => ekstraFormu(is)), dugme('Dışarıya iş ver', () => ustaIsiFormu({ is })), dugme('Malzeme çek', () => cikisFormu(is)))),
      h('div', { class: 'yanyana' }, h('div', { class: 'genis' }, c.map(x => { const a = V.malzemeler.find(y => y.id === x.malzeme_id); return kayit(x, a.ad, [`${O.sayiYaz(x.miktar)} ${a.birim}`, gun(x.tarih), x.aciklama], O.paraYaz(x.maliyet), () => cikisIptal(x)); }), us.map(x => ustaIsiSatir(x, usKalan, 'is')), e.map(x => ekstraSatir(x)), m.komisyon > 0 && satir(h('strong', null, 'Kart komisyonu'), 'Kredi kartı tahsilatlarından', h('span', { class: 'para' }, O.paraYaz(m.komisyon))), !c.length && !e.length && !us.length && !m.komisyon && h('p', { class: 'm' }, 'Henüz malzeme veya gider yazılmadı.'), toplamSatir('İşin maliyeti', O.paraYaz(m.toplam))),
        h('div', { class: 'dar' }, h('span', { class: 'm' }, m.kalan < 0 ? 'Bu işten zarar' : 'Bu işten kalan'), h('div', { class: 'dev' + (m.kalan < 0 ? ' eksi' : '') }, O.paraYaz(Math.abs(m.kalan))), h('p', { class: 'm' }, `m² başına ${O.paraYaz(Math.round(m.kalan / is.m2))}. KDV hariç. Sabit giderler bu paradan karşılanır.`), cubuk, h('div', { class: 'uclar' }, h('span', null, 'Maliyet'), h('span', null, 'Kalan')))));
  }

  // ---- ana ekrandaki hedef
  function hedefKart() {
    const V = K.V, ay = bugunAy(), ciro = O.raporAy(V, ay).ciro, r = O.fiyatOner(O.oneriGirdi(V)), tl = k => O.paraYaz(yuvarla(k)), olcek = r.hedef ?? (r.enAz ? r.enAz * 1.15 : null);
    const [y, a] = ay.split('-').map(Number), gunSayi = new Date(Date.UTC(y, a, 0)).getUTCDate(), beklenen = r.hedef && r.hedef * +V.bugun.slice(8) / gunSayi;
    const soz = !r.enAz ? 'Hedef için eksik bilgi var.' : ciro < r.enAz ? `Zarar etmemek için ${tl(r.enAz - ciro)}${r.hedef ? `, kârlı hedef için ${tl(r.hedef - ciro)}` : ''} daha iş gerekiyor.` : r.hedef && ciro < r.hedef ? `Masraflar çıktı. Hedefe ${tl(r.hedef - ciro)} kaldı.` : r.hedef ? 'Bu ayın kârlı hedefine ulaştın.' : 'Bu ayın masrafları çıktı.';
    const serit = olcek && h('div', { class: 'serit hedefli' }, h('i', { en: Math.min(100, ciro / olcek * 100) + '%' })), cizgi = olcek && h('b', null, h('span', null, `Zarar etmeme ${tl(r.enAz)}`));
    if (cizgi) { cizgi.style.left = Math.min(100, r.enAz / olcek * 100) + '%'; if (r.enAz / olcek < .5) cizgi.classList.add('sol'); serit.append(cizgi); }
    return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('div', null, h('h2', null, 'Bu ay yapılan iş, KDV hariç'), h('div', { class: 'dev' }, O.paraYaz(ciro))), h('div', { class: 'soz' }, soz, ' ', r.eksik.length > 0 && bag('fiyat', 'Eksik bilgileri gir'), beklenen && ciro < r.hedef && h('div', { class: 'm' }, `Hedefe göre bugüne kadar ${tl(beklenen)} olmalıydı.`))), serit, olcek && h('div', { class: 'uclar' }, h('span', null, '0 TL'), h('strong', null, r.hedef ? `Kârlı hedef ${tl(r.hedef)}` : 'Kâr hedefi girilmedi')));
  }
  function yapilacak(sinir) {
    const V = K.V, l = [];
    for (const x of O.odenmemisSabit(V, sinir.slice(0, 7)).filter(x => x.vade <= sinir)) l.push([x.vade, `${x.s.ad} öde`, `${O.paraYaz(x.plan)}, ${gun(x.vade)}`, 'gider']);
    for (const e of V.ekstralar.filter(e => canli(e) && !e.odeme_tarihi && e.son_odeme <= sinir)) l.push([e.son_odeme, `${e.ad} öde`, `${O.paraYaz(e.tutar)}, ${gun(e.son_odeme)}`, 'gider']);
    const uk = O.ustaIsiKalan(V); for (const i of V.ustaIsleri.filter(i => uk[i.id] > 0 && i.son_odeme && i.son_odeme <= sinir)) l.push([i.son_odeme, `${bul('ustalar', i.usta_id).ad} öde`, `${i.ad}, ${O.paraYaz(uk[i.id])}, ${gun(i.son_odeme)}`, 'dis/' + i.usta_id]);
    l.sort((a, b) => a[0] < b[0] ? -1 : 1);
    for (const m of acik('malzemeler')) if (O.malzemeOzet(V, m).azaldi) l.push(['9', `${m.ad} azaldı`, `${stokSoz(m)} kaldı`, 'malzeme/' + m.id]);
    return l.map(([t, b, a, y]) => satir(h('strong', null, b), a, t < V.bugun && rozet('Gecikti', 'bad'), h('a', { class: 'b s', href: '#' + y }, 'Aç')));
  }
  function ozetSayilar() {
    const V = K.V, r = O.raporAy(V, bugunAy()), odenmemis = topla(O.odenmemisSabit(V, bugunAy()), x => x.plan) + topla(V.ekstralar.filter(e => canli(e) && !e.odeme_tarihi), e => e.tutar), borc = topla(V.tedarikciler, t => O.tedarikciBorc(V, t.id)), usta = topla(V.ustalar, u => O.ustaBorc(V, u.id));
    return [['Bu ayın gideri', r.sabit + r.ekstra + r.fire + r.dis, `${O.paraYaz(odenmemis)} ödenmedi`], ['Esnafa borcumuz', borc + usta, `Tedarikçi ${O.paraYaz(borc)}, usta ${O.paraYaz(usta)}`]];
  }
  const rozetler = () => ({ dis: (k => K.V.ustaIsleri.filter(i => k[i.id] > 0 && i.son_odeme && i.son_odeme < K.V.bugun).length)(O.ustaIsiKalan(K.V)), malzeme: acik('malzemeler').filter(m => O.malzemeOzet(K.V, m).azaldi).length, gider: O.odenmemisSabit(K.V, bugunAy()).filter(x => x.vade < K.V.bugun).length + K.V.ekstralar.filter(e => canli(e) && !e.odeme_tarihi && e.son_odeme < K.V.bugun).length });

  // ---- fiyat önerisi
  function fiyat() {
    const V = K.V, v = O.oneriVerisi(V), a = V.ayar, g = O.oneriGirdi(V), sonuc = h('div', { class: 'genis' }), hata = h('p', { class: 'hata', role: 'alert' });
    const e = { sabit: paraGir('sabit', g.sabit ? yuvarla(g.sabit) : 0), kar: paraGir('kar', g.kar, { placeholder: 'Örnek: 60.000', ...(g.kar === 0 && { value: '0' }) }), m2: girdi('m2', { inputmode: 'decimal', value: g.m2 ? O.sayiYaz(g.m2) : '', placeholder: 'Örnek: 100' }), maliyet: paraGir('maliyet', g.maliyet ? yuvarla(g.maliyet) : 0, { placeholder: 'Örnek: 1.500' }), gun: girdi('gun', { inputmode: 'numeric', value: g.gun ?? '', placeholder: 'Örnek: 25' }) }, kirli = new Set();
    const tl = k => O.paraYaz(yuvarla(k));
    const oku = () => ({ sabit: kirli.has('sabit') ? O.paraOku(e.sabit.value) : g.sabit, kar: O.paraOku(e.kar.value), m2: O.sayiOku(e.m2.value), maliyet: kirli.has('maliyet') ? O.paraOku(e.maliyet.value) : g.maliyet, gun: O.sayiOku(e.gun.value) });
    const cizSonuc = () => {
      const x = oku(), r = O.fiyatOner(x);
      if (r.eksik.length) return sonuc.replaceChildren(h('section', { class: 'p eksik' }, h('h2', { class: 'buyuk' }, 'Fiyat önerisi için eksik bilgi var'), h('p', { class: 'm' }, 'Şunları girince önerilen fiyat burada çıkar:'), r.eksik.map(y => satir(h('strong', null, y), '', rozet('Eksik', 'w')))));
      const parca = [['Malzeme, iş', x.maliyet], ['Sabit gider', x.sabit / x.m2], ['Kâr', x.kar / x.m2]], ay = O.raporAy(V, bugunAy());
      sonuc.replaceChildren(h('section', { class: 'p oneri' }, h('div', null, 'Önerilen m² fiyatı'), h('div', { class: 'koca' }, tl(r.m2Fiyat)), h('p', null, `${tl(r.m2EnAz)} altına inersen zarar edersin.`), h('div', { class: 'cetvel' }),
        h('div', { class: 'sayilar' }, [['Günlük kazanılması gereken', r.gunHedef, r.gunEnAz], ['Aylık kazanılması gereken', r.hedef, r.enAz]].map(([l, b, k]) => h('div', null, h('span', null, l), h('strong', null, tl(b)), h('span', null, `En az ${tl(k)}`)))),
        h('div', { class: 'parcalar' }, h('strong', null, '1 m² fiyatın içinde'), parca.map(([l, k], i) => h('div', null, h('span', null, l), h('span', { class: 'cubuk p' + i }, h('i', { en: k / r.m2Fiyat * 100 + '%' })), h('strong', null, tl(k))))),
        h('p', null, `Tutarlar KDV hariçtir. Gelir vergisi ve diğer harcamalar dahil değildir.${ay.m2 ? ` Bu ay verdiğin ortalama fiyat ${tl(ay.ciro / ay.m2)}.` : ''}`)));
    };
    for (const [k, x] of Object.entries(e)) x.addEventListener('input', () => { kirli.add(k); hata.textContent = ''; cizSonuc(); });
    cizSonuc();
    const kaynak = (k, soz, yok) => a[k] != null ? 'Senin yazdığın değer' : (k === 'm2' ? v.m2 : v.maliyet) ? soz : yok;
    const kaydet = async ev => {
      const bos = x => !x.value.trim(), p = (x, ad) => bos(x) ? null : O.paraOku(x.value) ?? hataVer(`${ad} okunamadı. Örnek yazım: 60.000`);
      ev.target.disabled = true; hata.textContent = '';
      try {
        const y = { kar: p(e.kar, 'Kâr hedefi'), gun: bos(e.gun) ? null : O.sayiOku(e.gun.value) ?? hataVer('Çalışılan gün okunamadı.'), m2: kirli.has('m2') ? bos(e.m2) ? null : sayiAl(e.m2, 'Aylık m²') : a.m2 ?? null, maliyet: kirli.has('maliyet') ? p(e.maliyet, 'm² başına gider') || null : a.maliyet ?? null };
        await api('ayar', y); await sonra('Rakamların kaydedildi.');
      } catch (x) { hata.textContent = x.message; } finally { ev.target.disabled = false; }
    };
    return h('div', { class: 'yanyana' }, h('section', { class: 'p dar' }, h('h2', null, 'Senin rakamların'), alan('Aylık sabit gider (TL)', e.sabit, 'Giderler bölümünden gelir. Buradaki değişiklik yalnızca denemedir.'), alan('Ayda kazanmak istediğin (TL)', e.kar, 'Giderlerden sonra sana kalacak para'), alan('Ayda yaptığın iş (m²)', e.m2, kaynak('m2', v.gecmis ? `Son ${v.aySayi} ayın ortalaması` : 'Bu ay şimdiye kadar yazılan işler', 'Henüz kayıt yok, tahmini yaz')), alan('m² başına malzeme ve iş gideri (TL)', e.maliyet, kaynak('maliyet', 'Teslim edilen işlerden hesaplandı', 'Teslim edilmiş ve maliyeti yazılmış iş yok, tahmini yaz')), alan('Ayda çalışılan gün', e.gun), h('p', { class: 'bilgi' }, 'Rakamları değiştirince sonuç hemen değişir. "Kira artarsa ne olur" gibi denemeler için kaydetmen gerekmez.'), hata, h('div', { class: 'dugmeler' }, dugme('Kaydet', kaydet, 'y'), dugme('Denemeyi geri al', () => K.ciz()), (a.m2 != null || a.maliyet != null) && dugme('Kayıtlardan hesapla', async () => { try { await api('ayar', { kar: a.kar ?? null, gun: a.gun ?? null, m2: null, maliyet: null }); await sonra('m² ve gider kayıtlardan hesaplanıyor.'); } catch (x) { bildir(x.message); } }))), sonuc);
  }

  // ---- raporlar
  let raporSecili = null;
  const duz = k => (k / 100).toFixed(2).replace('.', ',');
  function indir(ad, baslik, satirlar) {
    // Excel'in formül sanacağı metinlerin başına tek tırnak konur.
    const hucre = x => { let s = String(x ?? ''); if (typeof x === 'string' && /^[=+@\t\r-]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
    const metin = '\ufeff' + [baslik, ...satirlar].map(r => r.map(hucre).join(';')).join('\r\n'), dosya = `${ad}-${K.V.bugun}.csv`;
    if (window.AtolyeAndroid) return window.AtolyeAndroid.dosyaKaydet(dosya, metin); // telefon uygulamasında
    const u = URL.createObjectURL(new Blob([metin], { type: 'text/csv;charset=utf-8' })), l = h('a', { href: u, download: dosya });
    document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  const iptalMi = x => x.iptal_zaman ? 'İptal' : '';
  const CIKTI = {
    İşler: () => indir('isler', ['Müşteri', 'İş', 'Durum', 'Başlangıç', 'Teslim', 'Kapanış', 'Miktar', 'Birim', 'm²', 'KDV hariç', 'KDV', 'Toplam', 'Alınan', 'Kalan borç', 'Maliyet', 'İşten kalan', 'Fatura', 'Fatura no'], K.V.isler.map(i => { const m = O.isMaliyet(K.V, i); return [musteri(i.musteri_id).ad, i.ad, i.durum, i.baslangic, i.teslim, i.kapanis, String(i.miktar).replace('.', ','), i.birim, String(i.m2).replace('.', ','), duz(i.net), duz(i.kdv), duz(i.toplam), duz(i.alinan), duz(i.kalan), i.devir ? '' : duz(m.toplam), i.devir ? '' : duz(m.kalan), i.devir ? 'Defterden' : i.fatura, i.fatura_no]; })),
    Tahsilatlar: () => indir('tahsilatlar', ['Tarih', 'Müşteri', 'İş', 'Tutar', 'Ödeme şekli', 'Komisyon', 'Hesaba geçiş', 'Giren', 'Durum'], K.V.isler.flatMap(i => i.tahsilatlar.map(t => [t.tarih, musteri(i.musteri_id).ad, i.ad, duz(t.tutar), t.yontem, duz(t.komisyon), t.hesaba_gecis, kisiAd(t.giren), iptalMi(t)])).sort((a, b) => a[0] < b[0] ? -1 : 1)),
    Giderler: () => { const l = []; const son = bugunAy(); let ilk = K.V.sabitler.map(s => s.baslangic_ay).sort()[0]; for (; ilk && ilk <= son; ilk = O.ayKaydir(ilk, 1)) for (const x of O.sabitAy(K.V, ilk)) l.push([ilk, 'Sabit', O.kalemAdi(x.s.kalem), x.s.ad, '', duz(x.gider), x.odeme ? x.odeme.tarih : x.odenir ? 'Ödenmedi' : 'Aya bölünmüş pay', '']); for (const e of K.V.ekstralar) l.push([e.tarih, e.is_id ? 'İşe özel' : 'Harcama', O.kalemAdi(e.kalem), e.ad, e.is_id ? K.V.isler.find(i => i.id === e.is_id).ad : '', duz(e.tutar), e.odeme_tarihi || 'Ödenmedi', iptalMi(e)]); indir('giderler', ['Ay veya tarih', 'Tür', 'Kalem', 'Gider', 'İş', 'Tutar', 'Ödeme', 'Durum'], l.sort((a, b) => a[0] < b[0] ? -1 : 1)); },
    'Malzeme alışları': () => indir('alislar', ['Tarih', 'Malzeme', 'Tedarikçi', 'Miktar', 'Birim', 'KDV hariç', 'KDV', 'Toplam', 'Durum'], K.V.alislar.map(a => { const m = bul('malzemeler', a.malzeme_id); return [a.tarih, m.ad, a.tedarikci_id ? bul('tedarikciler', a.tedarikci_id).ad : a.acilis ? 'Başlangıç stoğu' : '', String(a.miktar).replace('.', ','), m.birim, duz(a.net), duz(a.kdv), duz(a.toplam), iptalMi(a)]; })),
    'Dış işler': () => { const k = O.ustaIsiKalan(K.V); indir('dis-isler', ['Tarih', 'Usta', 'Meslek', 'Yaptırılan iş', 'Bizim işimiz', 'Tutar', 'Kalan borç', 'Durum'], K.V.ustaIsleri.map(i => { const u = bul('ustalar', i.usta_id); return [i.tarih, u.ad, u.meslek, i.ad, i.is_id ? K.V.isler.find(x => x.id === i.is_id).ad : '', duz(i.tutar), duz(k[i.id] || 0), iptalMi(i)]; })); }
  };
  const cubuklar = l => { const enb = Math.max(1, ...l.map(x => Math.abs(x[1]))); return l.map(([ad, k, yol]) => h('div', { class: 'cubuklu' }, h('div', { class: 'uclar' }, yol ? bag(yol, ad) : h('span', null, ad), h('strong', { class: k < 0 && 'eksi' }, O.paraYaz(k))), h('div', { class: 'cubuk' + (k < 0 ? ' eksi' : '') }, h('i', { en: Math.abs(k) / enb * 100 + '%' })))); };
  function rapor() {
    const V = K.V, ay = raporSecili ?? bugunAy(), r = O.raporAy(V, ay), n = O.gelecekAy(V), mus = new Map(), kart = V.isler.flatMap(i => i.tahsilatlar).filter(t => canli(t) && t.hesaba_gecis > V.bugun);
    for (const x of r.isler) mus.set(x.is.musteri_id, (mus.get(x.is.musteri_id) || 0) + x.m.kalan);
    const buyuk = (a, b) => b[1] - a[1], son6 = [5, 4, 3, 2, 1, 0].map(i => O.raporAy(V, O.ayKaydir(ay, -i)));
    return h('div', { class: 'dizi' }, h('div', { class: 'bas' }, aySec(ay, a => { raporSecili = a; K.ciz(); })),
      h('div', { class: 'yanyana' }, h('section', { class: 'p dar' }, h('h2', null, `${O.ayYaz(ay)} sonucu`), [['Yapılan iş, KDV hariç', r.ciro], ['Malzeme ve işe özel gider', -r.maliyet], ['Sabit giderler', -r.sabit], ['Diğer harcamalar', -r.ekstra], ['İşe bağlı olmayan usta işleri', -r.dis], ['Fire', -r.fire]].map(([l, k]) => h('div', { class: 'satir' }, h('span', null, l), h('span', { class: 'para' }, O.paraYaz(k || 0)))), h('div', { class: 'satir toplam' }, h('span', null, r.kar < 0 ? 'Zarar' : 'Kâr'), h('span', { class: 'para' + (r.kar < 0 ? ' eksi' : '') }, O.paraYaz(Math.abs(r.kar)))), h('p', { class: 'm' }, `Kasaya giren para değil, o ay başlayan işlere göre hesaplanır.${r.bitmeyen ? ` ${r.bitmeyen} iş henüz teslim edilmedi, maliyeti artabilir.` : ''}`)),
        h('section', { class: 'p dar' }, h('h2', null, 'Hangi iş ne bıraktı'), r.isler.length ? cubuklar(r.isler.map(x => [`${x.is.ad}, ${musteri(x.is.musteri_id).ad}`, x.m.kalan, 'is/' + x.is.id]).sort(buyuk)) : h('p', { class: 'm' }, 'Bu ay başlayan iş yok.'), mus.size > 0 && [h('h2', { class: 'ara' }, 'Müşteriye göre'), cubuklar([...mus].map(([id, k]) => [musteri(id).ad, k, 'cari/' + id]).sort(buyuk))])),
      h('section', { class: 'p' }, h('h2', null, `${O.ayYaz(n.ay)} beklentisi`), h('div', { class: 'sayilar' }, [['O ay vadesi gelen', n.gelecek], ['Öncesinden kalan alacak', n.kalan], ['Gider ödemeleri', n.sabit + n.ekstra], ['Tedarikçi ve usta borcu', n.malzeme + n.usta]].map(([l, k]) => h('div', null, h('span', { class: 'm' }, l), h('strong', null, O.paraYaz(k))))), h('p', null, n.fark >= 0 ? `Alacakların zamanında gelirse ödemeler karşılanıyor, ${O.paraYaz(n.fark)} artıyor.` : `Alacakların hepsi gelse bile ${O.paraYaz(-n.fark)} daha gerekiyor.`), h('p', { class: 'm' }, `Gider ödemelerine bugüne kadar ödenmemişler de dahildir.${kart.length ? ` Karttan hesaba geçecek ${O.paraYaz(topla(kart, t => t.tutar - t.komisyon))} var, en yakını ${gun(kart.map(t => t.hesaba_gecis).sort()[0])}.` : ''}`)),
      h('section', { class: 'p' }, h('h2', null, 'Son 6 ay'), h('div', { class: 'kaydir' }, h('table', { class: 't alti' }, h('thead', null, h('tr', null, ['Ay', 'Yapılan iş', 'Gider ve maliyet', 'Kâr'].map((x, i) => h('th', { scope: 'col', class: i && 'r' }, x)))), h('tbody', null, son6.map(x => h('tr', null, h('th', { scope: 'row' }, O.ayYaz(x.ay)), h('td', { class: 'r' }, O.paraYaz(x.ciro)), h('td', { class: 'r' }, O.paraYaz(x.ciro - x.kar)), h('td', { class: 'r' + (x.kar < 0 ? ' eksi' : '') }, O.paraYaz(x.kar)))))))),
      h('section', { class: 'p' }, h('h2', null, 'Excel için indir'), h('p', { class: 'bilgi' }, 'Dosyalar Excel ile açılır ve bütün kayıtları içerir.'), h('div', { class: 'dugmeler' }, Object.entries(CIKTI).map(([ad, fn]) => dugme(ad, fn)))));
  }
  return { urunEkle, ekstraFormu, ustaIsiFormu, alislar, disIsler, malzeme, giderler, fiyat, rapor, isMaliyetKart, hedefKart, yapilacak, ozetSayilar, rozetler };
}
