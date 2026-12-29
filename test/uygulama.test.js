import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as O from '../public/ortak.js';
import { islem, veritabaniAc } from '../src/db.js';
import * as D from '../src/depo.js';
import * as H from '../src/hesap.js';
import { sunucuKur } from '../src/server.js';
import { saglam, yedekAl, yedekler } from '../src/yedek.js';

const B = D.bugun();
function kur() {
  const db = veritabaniAc(':memory:'), kisi = { id: H.kullaniciEkle(db, { ad: 'Kemal', sifre: 'deneme-123' }).id, ad: 'Kemal' };
  const m = D.musteriEkle(db, kisi, { ad: 'Elif Karaca', odeme_gunu: 5 }).id;
  const is = ek => ({ musteri_id: m, ad: 'Mutfak', birim: 'mtül', miktar: 8, m2: 24, fiyat: 6600000, fatura: 'kesilecek', kdv_orani: 20, kdv_dahil: false, durum: 'Onaylandı', baslangic: B, taksitler: [{ tarih: B, tutar: 7920000 }], ...ek });
  return { db, kisi, m, is, getir: id => D.isGetir(db, id) };
}
const hata = (fn, re) => assert.throws(fn, e => e instanceof D.Hata && re.test(e.message));

test('Türkçe para yazımı doğru okunur, belirsiz yazım reddedilir', () => {
  for (const [s, k] of [['10.000', 1000000], ['10000', 1000000], ['10.000,50', 1000050], ['1,5', 150], ['1.234.567,89 TL', 123456789], ['0', 0]]) assert.equal(O.paraOku(s), k, s);
  for (const s of ['10.5', '1.0000', '10,000', '-5', 'abc', '', null, '1e5', '12.50']) assert.equal(O.paraOku(s), null, String(s));
  assert.equal(O.paraOku(O.paraAlan(123456789)), 123456789);
  assert.equal(O.sayiOku('4,5'), 4.5);
});
test('KDV dahil ve hariç hesap kuruşu kuruşuna tutar', () => {
  assert.deepEqual(O.kdvHesapla({ fiyat: 4800000, oran: 20, dahil: true, faturali: true }), { net: 4000000, kdv: 800000, toplam: 4800000 });
  assert.deepEqual(O.kdvHesapla({ fiyat: 6600000, oran: 20, dahil: false, faturali: true }), { net: 6600000, kdv: 1320000, toplam: 7920000 });
  assert.deepEqual(O.kdvHesapla({ fiyat: 500, oran: 20, dahil: true, faturali: false }), { net: 500, kdv: 0, toplam: 500 });
  for (let f = 1; f < 3000; f += 7) for (const oran of [1, 10, 20]) for (const dahil of [true, false]) { const h = O.kdvHesapla({ fiyat: f, oran, dahil, faturali: true }); assert.equal(h.net + h.kdv, h.toplam); if (dahil) assert.equal(h.toplam, f); }
});
test('Ödeme planı toplamı korur, ay sonunu taşırmaz', () => {
  assert.equal(O.ayEkle('2026-12-31', 2), '2027-02-28'); assert.equal(O.ayEkle('2028-01-31', 1), '2028-02-29'); assert.equal(O.ayEkle('2026-12-15', 1), '2027-01-15');
  const p = O.planUret({ toplam: 10000, kapora: 1000, kaporaTarih: '2026-12-29', sayi: 7, ilkTarih: '2027-01-31' });
  assert.equal(p.reduce((a, t) => a + t.tutar, 0), 10000); assert.equal(p.length, 8); assert.equal(p[2].tarih, '2027-02-28'); assert.equal(p[3].tarih, '2027-03-31');
  assert.deepEqual(O.planUret({ toplam: 5920000, sayi: 3, ilkTarih: '2027-01-05' }).map(t => t.tutar), [1973300, 1973300, 1973400]);
  assert.equal(O.tarihGecerli('2026-02-30'), false);
});
test('Tahsilat taksitlere sırayla dağılır, durumlar doğru çıkar', () => {
  const is = { durum: 'Üretimde', toplam: 300, taksitler: [{ tarih: '2026-01-03', tutar: 100 }, { tarih: '2026-01-01', tutar: 100 }, { tarih: '2026-01-02', tutar: 100 }], tahsilatlar: [{ tutar: 150 }, { tutar: 90, iptal_zaman: 'x' }] };
  const h = O.isHesapla(is, '2026-01-03');
  assert.deepEqual(h.taksitler.map(t => t.durum), ['Ödendi', 'Gecikti', 'Bugün']); assert.equal(h.kalan, 150); assert.equal(h.taksitler[1].kalan, 50);
});
test('İş, kapora, fazla tahsilat ve iptal', () => {
  const { db, kisi, is, getir } = kur();
  const { id } = D.isEkle(db, kisi, is({ kapora: { tutar: 3000000, tarih: B, yontem: 'Havale' } }));
  assert.equal(getir(id).kalan, 4920000);
  hata(() => D.tahsilatEkle(db, kisi, id, { tutar: 4920001, tarih: B, yontem: 'Nakit' }), /Kalan borç/);
  hata(() => D.tahsilatEkle(db, kisi, id, { tutar: 100, tarih: '2099-01-01', yontem: 'Nakit' }), /ileri/);
  hata(() => D.tahsilatEkle(db, kisi, id, { tutar: 100, tarih: B, yontem: 'Çek' }), /Ödeme şekli/);
  hata(() => D.tahsilatEkle(db, kisi, id, { tutar: 10.5, tarih: B, yontem: 'Nakit' }), /tutar/);
  const t = D.tahsilatEkle(db, kisi, id, { tutar: 4920000, tarih: B, yontem: 'Kredi kartı' }).id;
  assert.equal(getir(id).kalan, 0);
  hata(() => D.tahsilatIptal(db, kisi, t, { neden: ' ' }), /neden/);
  D.tahsilatIptal(db, kisi, t, { neden: 'Yanlış müşteri' });
  assert.equal(getir(id).kalan, 4920000); assert.equal(getir(id).tahsilatlar.length, 2);
  hata(() => D.tahsilatIptal(db, kisi, t, { neden: 'x' }), /zaten/);
  assert.throws(() => db.exec('DELETE FROM tahsilat'), /silinemez/); assert.throws(() => db.exec('UPDATE tahsilat SET tutar = 1'), /degistirilemez/); assert.throws(() => db.exec('DELETE FROM gecmis'), /silinemez/);
  assert.ok(D.gecmisGetir(db, id).some(g => g.islem === 'Tahsilat iptal edildi' && g.kim === 'Kemal'));
});
test('Plan tutmazsa veya bilgi eksikse iş kaydedilmez', () => {
  const { db, kisi, is } = kur();
  hata(() => D.isEkle(db, kisi, is({ taksitler: [{ tarih: B, tutar: 1 }] })), /eşit olmalı/);
  hata(() => D.isEkle(db, kisi, is({ m2: undefined })), /Yaklaşık m²/); hata(() => D.isEkle(db, kisi, is({ musteri_id: 99 })), /Müşteri/); hata(() => D.isEkle(db, kisi, is({ kdv_orani: 7 })), /KDV/);
  assert.throws(() => islem(db, () => D.isEkle(db, kisi, is({ durum: 'Teklif', kapora: { tutar: 100, tarih: B, yontem: 'Nakit' } }))), /Teklif/);
  assert.equal(D.hepsi(db).isler.length, 0);
});
test('Değişiklik kuralları: çakışma, alınmış para, kesilmiş fatura', () => {
  const { db, kisi, is, getir } = kur(), { id } = D.isEkle(db, kisi, is({ kapora: { tutar: 3000000, tarih: B, yontem: 'Nakit' } }));
  D.isGuncelle(db, kisi, id, is({ surum: 1, ad: 'Mutfak ve ada' }));
  hata(() => D.isGuncelle(db, kisi, id, is({ surum: 1 })), /başka biri/);
  hata(() => D.isGuncelle(db, kisi, id, is({ surum: 2, fiyat: 1000000, taksitler: [{ tarih: B, tutar: 1200000 }] })), /bundan az olamaz/);
  hata(() => D.durumDegistir(db, kisi, id, { durum: 'İptal', surum: 2 }), /tahsilatları iptal/);
  D.faturaKes(db, kisi, id, { no: 'abc-1', tarih: B }); assert.equal(getir(id).fatura_no, 'ABC-1');
  hata(() => D.isGuncelle(db, kisi, id, is({ surum: 3, fiyat: 7000000, taksitler: [{ tarih: B, tutar: 8400000 }] })), /faturası kesilmiş/);
  D.isGuncelle(db, kisi, id, is({ surum: 3, notlar: 'Not eklendi' })); assert.equal(getir(id).fatura, 'kesildi');
  const iki = D.isEkle(db, kisi, is()).id; hata(() => D.faturaKes(db, kisi, iki, { no: 'ABC-1', tarih: B }), /başka bir işte/);
  D.faturaGeri(db, kisi, id, { neden: 'Yanlış' }); assert.equal(getir(id).fatura, 'kesilecek');
});
test('Teklif ve iptal borç sayılmaz, devir yapılan işe katılmaz', () => {
  const { db, kisi, is } = kur(); D.isEkle(db, kisi, is()); D.isEkle(db, kisi, is({ durum: 'Teklif' }));
  D.defterdenAktar(db, kisi, { satirlar: [{ musteri: 'elif  KARACA', is: 'Eski dolap', borc: 300000, tarih: '2027-01-05' }, { musteri: 'Işıl Çınar', borc: 1250000, tarih: '2027-01-31' }] });
  const v = D.hepsi(db), o = O.ozet(v.isler.map(i => O.isHesapla(i, B)), B);
  assert.equal(v.musteriler.length, 2); assert.equal(o.alacak, 7920000 + 1550000); assert.equal(o.ayIs, 6600000); assert.equal(o.kesilecek.length, 1);
  const n = v.isler.length;
  assert.throws(() => islem(db, () => D.defterdenAktar(db, kisi, { satirlar: [{ musteri: 'Yeni Kişi', borc: 100, tarih: B }, { musteri: 'X', borc: 0, tarih: B }] })), /2\. satır/);
  assert.equal(D.hepsi(db).isler.length, n); assert.equal(D.hepsi(db).musteriler.length, 2);
});
test('Yedek alınır, denetlenir ve geri yüklenir', () => {
  const k = mkdtempSync(join(tmpdir(), 'muhasebe-'));
  try {
    const db = veritabaniAc(join(k, 'muhasebe.db')), kisi = { id: H.kullaniciEkle(db, { ad: 'Kemal', sifre: 'deneme-123' }).id };
    D.musteriEkle(db, kisi, { ad: 'Yedekteki' });
    const y = yedekAl(db, join(k, 'yedek'), B, { kopya: join(k, 'kopya') }); assert.ok(saglam(join(k, 'yedek', y.ad)) && saglam(join(k, 'kopya', y.ad)));
    D.musteriEkle(db, kisi, { ad: 'Sonradan' }); db.close();
    const calis = d => execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'araclar/geri-yukle.js', d], { env: { ...process.env, VERI_KLASORU: k }, stdio: 'pipe' }).toString();
    writeFileSync(join(k, 'bozuk.db'), 'bozuk'); assert.throws(() => calis(join(k, 'bozuk.db')));
    assert.match(calis(join(k, 'yedek', y.ad)), /geri yüklendi/);
    const son = veritabaniAc(join(k, 'muhasebe.db')); assert.deepEqual(D.hepsi(son).musteriler.map(m => m.ad), ['Yedekteki']); son.close();
    assert.equal(yedekler(join(k, 'yedek')).length, 2);
  } finally { rmSync(k, { recursive: true, force: true }); }
});
test('HTTP: kurulum, giriş, yetki, çift istek, başka site', async () => {
  const k = mkdtempSync(join(tmpdir(), 'muhasebe-')), db = veritabaniAc(':memory:'), { sunucu } = sunucuKur({ db, yedekKlasoru: k, kurulumKodu: 'ABCD1234' });
  await new Promise(r => sunucu.listen(0, '127.0.0.1', r));
  const u = `http://127.0.0.1:${sunucu.address().port}`; let cerez = '', no = 0;
  const git = async (yol, g, ek = {}, y = g ? 'POST' : 'GET') => { const r = await fetch(u + yol, { method: y, body: g && JSON.stringify(g), headers: { ...(g && { 'Content-Type': 'application/json', 'X-Istek-No': 'istek-numarasi-' + ++no }), cookie: cerez, ...ek } }); return { kod: r.status, cerez: r.headers.get('set-cookie'), r, v: /json/.test(r.headers.get('content-type')) ? await r.json() : await r.arrayBuffer() }; };
  try {
    assert.equal((await git('/api/veri')).kod, 401); assert.equal((await git('/api/durum')).v.kurulum, true);
    assert.equal((await git('/api/kurulum', { kod: 'x', ad: 'Kemal', sifre: 'deneme-123' })).kod, 403);
    let r = await git('/api/kurulum', { kod: 'abcd1234', ad: 'Kemal', sifre: 'deneme-123' }); assert.equal(r.kod, 200); assert.match(r.cerez, /HttpOnly; SameSite=Strict/); cerez = r.cerez.split(';')[0];
    assert.equal((await git('/api/kurulum', { kod: 'ABCD1234', ad: 'Kotu', sifre: 'deneme-123' })).kod, 409);
    const ayni = { 'X-Istek-No': 'ayni-istek-numarasi' }, bir = await git('/api/musteri', { ad: 'Elif' }, ayni), iki = await git('/api/musteri', { ad: 'Elif' }, ayni);
    assert.deepEqual(bir.v, iki.v); assert.equal((await git('/api/musteri', { ad: 'Başka' }, ayni)).kod, 409); assert.equal((await git('/api/veri')).v.musteriler.length, 1);
    assert.equal((await git('/api/musteri', { ad: 'Diğer' }, { 'Sec-Fetch-Site': 'cross-site' })).kod, 403);
    assert.equal((await git('/api/musteri', { ad: 'Diğer' }, { 'Content-Type': 'text/plain' })).kod, 415);
    assert.ok(!JSON.stringify((await git('/api/veri')).v).includes('sifre'));
    const y = (await git('/api/yedek', {})).v.ad; assert.equal((await git('/api/yedek/' + y)).kod, 200); assert.equal((await git('/api/yedek/..%2Fmuhasebe.db')).kod, 404); assert.equal((await git('/../src/db.js')).kod, 404);
    const z = (await git('/api/kullanici', { ad: 'Zeynep', sifre: 'zeynep-123' })).v.id, benim = cerez;
    r = await git('/api/giris', { ad: ' ZEYNEP ', sifre: 'zeynep-123' }); const onun = r.cerez.split(';')[0]; assert.equal(r.kod, 200);
    await git(`/api/kullanici/${z}/aktif`, { aktif: false }); cerez = onun; assert.equal((await git('/api/veri')).kod, 401); assert.equal((await git('/api/giris', { ad: 'Zeynep', sifre: 'zeynep-123' })).kod, 401);
    cerez = benim; r = await git('/api/sifre', { eski: 'deneme-123', yeni: 'yeni-sifre-1' }); assert.equal(r.kod, 200); assert.equal((await git('/api/veri')).kod, 401); cerez = r.cerez.split(';')[0]; assert.equal((await git('/api/veri')).kod, 200);
    await git('/api/cikis', {}); assert.equal((await git('/api/veri')).kod, 401); cerez = '';
    for (let i = 0; i < 8; i++) assert.equal((await git('/api/giris', { ad: 'Kemal', sifre: 'yanlis' })).kod, 401);
    assert.equal((await git('/api/giris', { ad: 'Kemal', sifre: 'yeni-sifre-1' })).kod, 429);
  } finally { sunucu.close(); sunucu.closeAllConnections(); db.close(); rmSync(k, { recursive: true, force: true }); }
});

test('Ödeme hatırlatma: numara ve mesaj', () => {
  for (const t of ['5321234567', '0532 123 45 67', '+90 532 123 45 67', '905321234567', '0090 (532) 123-45-67', '+90 0532 123 45 67']) assert.equal(O.waNumara(t), '905321234567', t);
  for (const t of ['', null, '12345', '532123456', '+90 532']) assert.equal(O.waNumara(t), null, String(t)); assert.equal(O.waNumara('+49 1512 3456789'), '4915123456789');
  const is = (ad, taksitler, alinan = 0) => O.isHesapla({ musteri_id: 1, ad, durum: 'Üretimde', toplam: taksitler.reduce((a, t) => a + t.tutar, 0), taksitler, tahsilatlar: alinan ? [{ tutar: alinan }] : [] }, '2026-12-29'), m = { id: 1, ad: 'Ali' };
  const a = is('Mutfak', [{ tarih: '2026-12-10', tutar: 4000000 }, { tarih: '2027-01-10', tutar: 100 }], 1000000), b = is('Dolap', [{ tarih: '2026-12-29', tutar: 500000 }]);
  assert.match(O.hatirlatma(m, [a], '2026-12-29'), /"Mutfak" işiniz için 30\.000 TL ödemenizin günü 10 Aralık tarihinde geçti/);
  assert.match(O.hatirlatma(m, [a, b], '2026-12-29'), /Mutfak: 10 Aralık, 30\.000 TL\n- Dolap: 29 Aralık, 5\.000 TL\nToplam: 35\.000 TL/);
  assert.match(O.hatirlatma(m, [b], '2026-12-29'), /günü bugün\.\nBilginize/); assert.match(O.hatirlatma(m, [is('Raf', [{ tarih: '2027-01-10', tutar: 100 }])], '2026-12-29'), /günü 10 Ocak 2027/);
  assert.equal(O.hatirlatma(m, [is('Raf', [{ tarih: '2027-01-10', tutar: 100 }], 100)], '2026-12-29'), null); assert.equal(O.hatirlatma({ id: 2, ad: 'x' }, [a], '2026-12-29'), null);
});
