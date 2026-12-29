import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as O from '../public/ortak.js';
import { islem, veritabaniAc } from '../src/db.js';
import * as D from '../src/depo.js';
import * as H from '../src/hesap.js';

const B = D.bugun(), AY = B.slice(0, 7), ONCE = O.ayKaydir(AY, -1);
function kur() {
  const db = veritabaniAc(':memory:'), k = { id: H.kullaniciEkle(db, { ad: 'Kemal', sifre: 'deneme-123' }).id };
  const mu = D.musteriEkle(db, k, { ad: 'Elif' }).id, ted = D.tedarikciEkle(db, k, { ad: 'Orman' }).id, mal = D.malzemeEkle(db, k, { ad: 'Suntalam', birim: 'tabaka', sinir: 4 }).id;
  const is = ek => D.isEkle(db, k, { musteri_id: mu, ad: 'Dolap', birim: 'm²', miktar: 10, fiyat: 5000000, fatura: 'yok', durum: 'Onaylandı', baslangic: B, taksitler: [{ tarih: B, tutar: 5000000 }], ...ek }).id;
  const al = ek => D.alisEkle(db, k, { malzeme_id: mal, tedarikci_id: ted, tarih: B, miktar: 10, birim_fiyat: 200000, kdv_orani: 20, ...ek }).id;
  const veri = () => { const v = D.hepsi(db); v.isler = v.isler.map(i => O.isHesapla(i, v.bugun)); return v; };
  return { db, k, mu, ted, mal, is, al, veri, dene: fn => islem(db, fn) };
}
const hata = (fn, re) => assert.throws(fn, e => e instanceof D.Hata && re.test(e.message));

test('Stok, ortalama maliyet ve zamdan etkilenmeyen iş maliyeti', () => {
  const { db, k, mal, is, al, veri, dene } = kur(), id = is();
  al(); const c = D.cikisEkle(db, k, { malzeme_id: mal, is_id: id, miktar: 4, tarih: B });
  let v = veri(); assert.equal(O.isMaliyet(v, v.isler[0]).malzeme, 800000);
  const iki = al({ birim_fiyat: 300000 }); v = veri();
  assert.equal(O.isMaliyet(v, v.isler[0]).malzeme, 800000, 'zam eski işi değiştirmez');
  const o = O.malzemeOzet(v, v.malzemeler[0]); assert.deepEqual([o.miktar, o.deger, o.sonFiyat, o.degisim], [16, 4200000, 300000, 50]);
  D.cikisEkle(db, k, { malzeme_id: mal, miktar: 1, tarih: B, aciklama: 'Kırıldı' });
  hata(() => D.cikisEkle(db, k, { malzeme_id: mal, is_id: id, miktar: 15.5, tarih: B }), /Elde 15 tabaka/); hata(() => D.cikisEkle(db, k, { malzeme_id: mal, miktar: 1, tarih: B }), /Açıklama/);
  hata(() => dene(() => D.alisIptal(db, k, iki, { neden: 'x' })), /sonra malzeme çekilmiş/);
  D.cikisEkle(db, k, { malzeme_id: mal, is_id: id, miktar: 15, tarih: B });
  v = veri(); const s = O.malzemeOzet(v, v.malzemeler[0]); assert.deepEqual([s.miktar, s.deger, s.azaldi], [0, 0, true]);
  const r = O.raporAy(v, AY); assert.equal(r.maliyet + r.fire, 5000000); assert.equal(r.fire, 262500);
  hata(() => D.durumDegistir(db, k, id, { durum: 'İptal', surum: 1 }), /malzeme, gider/);
  D.cikisIptal(db, k, c.id, { neden: 'Yanlış' }); assert.equal(O.malzemeOzet(veri(), v.malzemeler[0]).miktar, 4);
});
test('Ondalıklı miktarlar kuruş kaybettirmez', () => {
  const { db, k, mal, is, al, veri } = kur(), id = is(); al({ miktar: 10, birim_fiyat: 33333, kdv_orani: 0 });
  for (let i = 0; i < 100; i++) D.cikisEkle(db, k, { malzeme_id: mal, is_id: id, miktar: 0.1, tarih: B });
  const v = veri(), o = O.malzemeOzet(v, v.malzemeler[0]); assert.deepEqual([o.miktar, o.deger], [0, 0]); assert.equal(O.isMaliyet(v, v.isler[0]).malzeme, 333330);
});
test('Tedarikçi borcu KDV dahil, maliyet KDV hariç', () => {
  const { db, k, ted, al, veri, dene } = kur(), a = al(), pesin = al({ odeme: 'Nakit' });
  assert.equal(O.tedarikciBorc(veri(), ted), 2400000); assert.equal(O.malzemeOzet(veri(), veri().malzemeler[0]).deger, 4000000);
  hata(() => D.tedarikciOde(db, k, ted, { tutar: 2400001, tarih: B, yontem: 'Nakit' }), /fazla ödeme/);
  const o = D.tedarikciOde(db, k, ted, { tutar: 2400000, tarih: B, yontem: 'Havale' }).id;
  hata(() => dene(() => D.alisIptal(db, k, a, { neden: 'x' })), /ödenmiş görünüyor/); assert.equal(O.tedarikciBorc(veri(), ted), 0);
  dene(() => D.alisIptal(db, k, pesin, { neden: 'iade' })); assert.equal(O.tedarikciBorc(veri(), ted), 0);
  D.tedarikciOdemeIptal(db, k, o, { neden: 'x' }); assert.equal(O.tedarikciBorc(veri(), ted), 2400000);
  al({ tedarikci_id: null, acilis: true }); assert.equal(O.tedarikciBorc(veri(), ted), 2400000); al({ tedarikci_id: null }); assert.equal(O.tedarikciBorc(veri(), ted), 2400000);
  assert.throws(() => db.exec('DELETE FROM alis'), /silinemez/);
});
test('Sabit gider her ay gelir, zam geçmişi değiştirmez, yıllık gider bölünür', () => {
  const { db, k, veri } = kur(), kira = D.sabitEkle(db, k, { ad: 'Kira', siklik: 'aylik', gun: 1, baslangic_ay: ONCE, tutar: 3500000 }).id;
  D.sabitEkle(db, k, { ad: 'Sigorta', siklik: 'yillik', gun: 15, ay: Number(AY.slice(5)), baslangic_ay: AY, tutar: 1800000 });
  let v = veri(); const t = a => O.sabitAy(v, a).reduce((x, y) => x + y.gider, 0);
  assert.equal(t(ONCE), 3500000); assert.equal(t(AY), 3650000); assert.equal(t(O.ayKaydir(AY, -2)), 0); assert.equal(O.odenmemisSabit(v, AY).length, 3); assert.equal(O.odenmemisSabit(v, O.ayKaydir(AY, 1)).length, 4);
  D.sabitGuncelle(db, k, kira, { ad: 'Kira', gun: 1, surum: 1, tutar: 4000000, tutar_ay: AY }); v = veri(); assert.equal(t(ONCE), 3500000); assert.equal(t(AY), 4150000);
  D.sabitOde(db, k, kira, { donem: AY, tutar: 4010000, tarih: B }); v = veri(); assert.equal(t(AY), 4160000); assert.equal(O.odenmemisSabit(v, AY).length, 2);
  hata(() => D.sabitOde(db, k, kira, { donem: AY, tutar: 4010000, tarih: B }), /zaten/); hata(() => D.sabitOde(db, k, 2, { donem: AY, tutar: 1, tarih: B }), /gideri düzenle/);
  hata(() => D.sabitGuncelle(db, k, kira, { ad: 'Kira', gun: 1, surum: 2, bitis_ay: ONCE }), /sonraya ait/);
  D.giderOdemeIptal(db, k, 1, { neden: 'x' }); D.sabitGuncelle(db, k, kira, { ad: 'Kira', gun: 1, surum: 2, bitis_ay: ONCE }); v = veri(); assert.equal(t(AY), 150000);
});
test('Ayın sonucu: işe özel gider, kart komisyonu ve ekstra gider', () => {
  const { db, k, is, veri } = kur(), id = is();
  D.tahsilatEkle(db, k, id, { tutar: 1000000, tarih: B, yontem: 'Kredi kartı', komisyon: 25000, hesaba_gecis: O.ayEkle(B, 1) });
  hata(() => D.tahsilatEkle(db, k, id, { tutar: 100, tarih: B, yontem: 'Kredi kartı', komisyon: 100 }), /Komisyon/);
  D.ekstraEkle(db, k, { is_id: id, ad: 'Nakliye', tutar: 150000, tarih: B, odendi: true });
  const e = D.ekstraEkle(db, k, { ad: 'Yakıt', tutar: 320000, tarih: B, son_odeme: B }).id;
  const v = veri(), r = O.raporAy(v, AY); assert.deepEqual([r.ciro, r.maliyet, r.ekstra, r.kar], [5000000, 175000, 320000, 4505000]); assert.equal(v.isler[0].kalan, 4000000);
  assert.equal(O.gelecekAy(v).ekstra, 320000); D.ekstraOde(db, k, e, { tarih: B }); assert.equal(O.gelecekAy(veri()).ekstra, 0); hata(() => D.ekstraOde(db, k, e, { tarih: B }), /ödenmiş/);
  D.ekstraIptal(db, k, e, { neden: 'x' }); assert.equal(O.raporAy(veri(), AY).ekstra, 0);
  D.defterdenAktar(db, k, { satirlar: [{ musteri: 'X', borc: 100, tarih: B }] }); hata(() => D.ekstraEkle(db, k, { is_id: 2, ad: 'Y', tutar: 1, tarih: B, odendi: true }), /Defterden/); assert.equal(O.raporAy(veri(), AY).ciro, 5000000);
});
test('Fiyat önerisi plandaki örneği verir, eksikte rakam göstermez', () => {
  const g = { sabit: 9000000, kar: 6000000, m2: 120, maliyet: 150000, gun: 25 }, r = O.fiyatOner(g);
  assert.deepEqual([r.m2EnAz, r.m2Fiyat, r.enAz, r.hedef, r.gunEnAz, r.gunHedef], [225000, 275000, 27000000, 33000000, 1080000, 1320000]);
  const e = O.fiyatOner({ ...g, kar: null, gun: null }); assert.deepEqual(e.eksik, ['Aylık kâr hedefi', 'Ayda çalışılan gün']); assert.equal(e.m2Fiyat, null);
  assert.equal(O.fiyatOner({ ...g, sabit: 0 }).m2EnAz, null);
  const { db, k, veri, is, mal, al } = kur(); const a = is({ durum: 'Teslim edildi', baslangic: ONCE + '-01' }); is({ miktar: 30 }); al(); D.cikisEkle(db, k, { malzeme_id: mal, is_id: a, miktar: 5, tarih: B });
  assert.deepEqual([O.oneriVerisi(veri()).m2, O.oneriVerisi(veri()).maliyet], [10, 100000]);
  D.ayarYaz(db, k, { kar: 6000000, gun: 25, m2: null, maliyet: 150000 }); assert.deepEqual(O.oneriGirdi(veri()), { sabit: 0, kar: 6000000, m2: 10, maliyet: 150000, gun: 25 });
  D.ayarYaz(db, k, { kar: null, gun: 25, m2: null, maliyet: null }); assert.equal(O.oneriGirdi(veri()).kar, null);
});
test('Eski sürüm veritabanı kayıpsız yükselir ve önce yedeklenir', () => {
  const kl = mkdtempSync(join(tmpdir(), 'muhasebe-')), yol = join(kl, 'muhasebe.db');
  try {
    const db = veritabaniAc(yol), k = { id: H.kullaniciEkle(db, { ad: 'Kemal', sifre: 'deneme-123' }).id }; D.musteriEkle(db, k, { ad: 'Elif' });
    // sonraki sürümlerin eklediklerini geri alarak birinci sürümü taklit eder
    db.exec(`PRAGMA foreign_keys=OFF; DROP TRIGGER tahsilat_kart_degismez; ${['usta_odeme', 'usta_isi', 'usta', 'tedarikci_odeme', 'cikis', 'alis', 'tedarikci', 'malzeme', 'ekstra_gider', 'gider_odeme', 'sabit_tutar', 'sabit_gider', 'ayar'].map(t => `DROP TABLE ${t};`).join('')} ALTER TABLE tahsilat DROP COLUMN komisyon; ALTER TABLE tahsilat DROP COLUMN hesaba_gecis; ALTER TABLE is_kaydi DROP COLUMN kapanis; PRAGMA user_version=1;`); db.close();
    const y = veritabaniAc(yol); assert.equal(D.hepsi(y).musteriler[0].ad, 'Elif'); assert.deepEqual(D.hepsi(y).malzemeler, []); y.close();
    assert.ok(existsSync(join(kl, 'yedek', 'surum-1-oncesi.db'))); const s = new DatabaseSync(join(kl, 'yedek', 'surum-1-oncesi.db')); assert.equal(s.prepare('PRAGMA user_version').get().user_version, 1); s.close();
  } finally { rmSync(kl, { recursive: true, force: true }); }
});
test('HTTP: her kayıt yolu kendi işini yapar, oturum açık kalır', async () => {
  const { sunucuKur } = await import('../src/server.js');
  const { db, mal, al, is, k } = kur(), { sunucu } = sunucuKur({ db, yedekKlasoru: tmpdir() }); const id = is(); al();
  await new Promise(r => sunucu.listen(0, '127.0.0.1', r)); let no = 0; const cookie = 'oturum=' + H.oturumAc(db, k.id);
  const git = async (yol, g, method = 'POST') => { const r = await fetch(`http://127.0.0.1:${sunucu.address().port}/api/${yol}`, { method, body: JSON.stringify(g), headers: { 'Content-Type': 'application/json', 'X-Istek-No': 'istek-numarasi-' + ++no, cookie } }); assert.equal(r.status, 200, yol + ' ' + await r.clone().text()); return r.json(); };
  try {
    const neden = { neden: 'x' }, kart = { tarih: B, tutar: 100, yontem: 'Nakit' };
    const c = await git('stok-cikis', { malzeme_id: mal, is_id: id, miktar: 1, tarih: B }); await git(`stok-cikis/${c.id}/iptal`, neden);
    const s = await git('sabit', { ad: 'Kira', siklik: 'aylik', gun: 1, baslangic_ay: AY, tutar: 100 }), o = await git(`sabit/${s.id}/ode`, { donem: AY, tutar: 100, tarih: B }); await git(`gider-odeme/${o.id}/iptal`, neden); await git('sabit/' + s.id, { ad: 'Kira 2', gun: 2, surum: 1 }, 'PUT');
    const e = await git('ekstra', { ad: 'Yakıt', tutar: 5, tarih: B, son_odeme: B }); await git(`ekstra/${e.id}/ode`, { tarih: B }); await git(`ekstra/${e.id}/iptal`, neden);
    const m = await git('malzeme', { ad: 'Vida', birim: 'kutu' }); await git('malzeme/' + m.id, { ad: 'Vida 4x40', birim: 'kutu', surum: 1 }, 'PUT');
    const t = await git('tedarikci', { ad: 'Hırdavat' }); await git('tedarikci/' + t.id, { ad: 'Hırdavatçı', surum: 1 }, 'PUT');
    const a = await git('alis', { malzeme_id: m.id, tedarikci_id: t.id, miktar: 1, birim_fiyat: 100, kdv_orani: 0, tarih: B }), p = await git(`tedarikci/${t.id}/ode`, kart); await git(`tedarikci-odeme/${p.id}/iptal`, neden); await git(`alis/${a.id}/iptal`, neden);
    await git(`malzeme/${m.id}/sil`, {}); await git(`tedarikci/${t.id}/sil`, {});
    const u = await git('usta', { ad: 'Hasan', meslek: 'Boyacı' }); await git('usta/' + u.id, { ad: 'Hasan Usta', meslek: 'Boyacı', surum: 1 }, 'PUT');
    const ui = await git('usta-isi', { usta_id: u.id, is_id: id, ad: 'Lake', tutar: 500, tarih: B }), uo = await git(`usta/${u.id}/ode`, kart); await git(`usta-odeme/${uo.id}/iptal`, neden); await git(`usta-isi/${ui.id}/iptal`, neden); await git(`usta/${u.id}/sil`, {});
    await git('ayar', { kar: 100, gun: 25 }); assert.ok(H.oturumBul(db, cookie.slice(7)));
  } finally { sunucu.close(); sunucu.closeAllConnections(); db.close(); }
});

test('İş emri kapanınca tarihiyle yazılır, geri açılınca güncele döner', () => {
  const { db, k, veri, is } = kur(), id = is({ durum: 'Üretimde', baslangic: ONCE + '-01' }), al = () => veri().isler.find(i => i.id === id);
  assert.ok(O.isGuncel(al())); assert.equal(al().kapanis, null);
  assert.throws(() => D.durumDegistir(db, k, id, { durum: 'Teslim edildi', kapanis: '2099-01-01', surum: al().surum }), /ileri bir gün/);
  assert.throws(() => D.durumDegistir(db, k, id, { durum: 'Teslim edildi', kapanis: '2001-01-01', surum: al().surum }), /başlangıcından önce/);
  const kalan = al().kalan; D.durumDegistir(db, k, id, { durum: 'Teslim edildi', kapanis: ONCE + '-15', surum: al().surum });
  assert.deepEqual([al().kapanis, al().kalan, O.isYapilan(al()), O.isGuncel(al())], [ONCE + '-15', kalan, true, false]);
  D.durumDegistir(db, k, id, { durum: 'Montajda', surum: al().surum }); assert.equal(al().kapanis, null); assert.ok(O.isGuncel(al()));
  D.durumDegistir(db, k, id, { durum: 'Teslim edildi', surum: al().surum }); assert.equal(al().kapanis, B);
});
test('Gider kalemi kaydedilir, bilinmeyen kalem kabul edilmez', () => {
  const { db, k, veri } = kur(), g = { ad: 'Dükkân', siklik: 'aylik', gun: 1, baslangic_ay: AY, tutar: 100 };
  const s = D.sabitEkle(db, k, { ...g, kalem: 'kira' }); D.sabitGuncelle(db, k, s.id, { ad: 'Dükkân', gun: 1, surum: 1, kalem: 'kredikarti' });
  D.ekstraEkle(db, k, { ad: 'Yakıt', kalem: 'yakit', tutar: 5, tarih: B, odendi: true });
  assert.deepEqual([veri().sabitler[0].kalem, veri().ekstralar[0].kalem], ['kredikarti', 'yakit']);
  assert.throws(() => D.sabitEkle(db, k, { ...g, kalem: 'yok' }), /Gider kalemi/);
  D.ekstraEkle(db, k, { ad: 'Stant', kalem: '*  Fuar  gideri ', tutar: 5, tarih: B, odendi: true }); assert.equal(veri().ekstralar.at(-1).kalem, '*Fuar gideri'); assert.equal(O.kalemAdi('*Fuar gideri'), 'Fuar gideri');
  assert.throws(() => D.ekstraEkle(db, k, { ad: 'x', kalem: '* ', tutar: 5, tarih: B, odendi: true }), /Kalem adı/);
});
test('İkinci sürümde teslim edilmiş işe kapanış günü yazılır', () => {
  const kl = mkdtempSync(join(tmpdir(), 'muhasebe-')), yol = join(kl, 'muhasebe.db');
  try {
    const db = veritabaniAc(yol), k = { id: H.kullaniciEkle(db, { ad: 'Kemal', sifre: 'deneme-123' }).id }, m = D.musteriEkle(db, k, { ad: 'Elif' }).id;
    const g = { musteri_id: m, ad: 'Dolap', birim: 'm²', miktar: 1, fiyat: 100, fatura: 'yok', durum: 'Onaylandı', baslangic: ONCE + '-01', taksitler: [{ tarih: B, tutar: 100 }] };
    const a = D.isEkle(db, k, g).id, b = D.isEkle(db, k, g).id; D.durumDegistir(db, k, a, { durum: 'Teslim edildi', surum: 1 });
    db.exec('ALTER TABLE is_kaydi DROP COLUMN kapanis; ALTER TABLE sabit_gider DROP COLUMN kalem; ALTER TABLE ekstra_gider DROP COLUMN kalem; ALTER TABLE sabit_gider DROP COLUMN hatirlat; ALTER TABLE ekstra_gider DROP COLUMN hatirlat; DROP TABLE usta_odeme; DROP TABLE usta_isi; DROP TABLE usta; ALTER TABLE alis DROP COLUMN acilis; ALTER TABLE malzeme DROP COLUMN silindi; ALTER TABLE tedarikci DROP COLUMN silindi; PRAGMA user_version=2;'); db.close();
    const y = veritabaniAc(yol), l = D.hepsi(y).isler; assert.equal(l.find(i => i.id === a).kapanis, B); assert.equal(l.find(i => i.id === b).kapanis, null); y.close();
  } finally { rmSync(kl, { recursive: true, force: true }); }
});

test('Dış iş: borç, peşinat, işin maliyeti ve silme', () => {
  const { db, k, veri, is, dene } = kur(), id = is(), u = D.ustaEkle(db, k, { ad: 'Hasan', meslek: 'Boyacı' }).id, n = { neden: 'Silindi' };
  assert.throws(() => D.ustaIsiEkle(db, k, { usta_id: u, ad: 'x', tutar: 100, odenen: 200, yontem: 'Nakit', tarih: B }), /fazla olamaz/);
  const a = D.ustaIsiEkle(db, k, { usta_id: u, is_id: id, ad: 'Lake boya', tutar: 100000, odenen: 30000, yontem: 'Nakit', tarih: B }).id, b = D.ustaIsiEkle(db, k, { usta_id: u, ad: 'Raf boya', tutar: 20000, tarih: B }).id;
  let v = veri(); assert.equal(O.ustaBorc(v, u), 90000); assert.deepEqual(O.ustaIsiKalan(v), { [a]: 70000, [b]: 20000 });
  assert.equal(O.isMaliyet(v, v.isler[0]).dis, 100000); assert.deepEqual([O.raporAy(v, AY).dis, O.raporAy(v, AY).kar], [20000, 5000000 - 120000]);
  assert.throws(() => D.durumDegistir(db, k, id, { durum: 'İptal', surum: 1 }), /dışarıya verilen/);
  assert.throws(() => D.ustaOde(db, k, u, { tutar: 90001, tarih: B, yontem: 'Nakit' }), /fazla ödeme/); assert.throws(() => D.ustaSil(db, k, u), /borcumuz/);
  const o = D.ustaOde(db, k, u, { tutar: 75000, tarih: B, yontem: 'Havale' }).id; assert.deepEqual(O.ustaIsiKalan(veri()), { [a]: 0, [b]: 15000 });
  assert.throws(() => dene(() => D.ustaIsiIptal(db, k, a, n)), /ödenmiş görünüyor/);
  D.ustaOdemeIptal(db, k, o, n); dene(() => D.ustaIsiIptal(db, k, a, n)); v = veri(); assert.equal(O.ustaBorc(v, u), 20000); assert.equal(O.isMaliyet(v, v.isler[0]).dis, 0);
  assert.throws(() => db.exec('DELETE FROM usta_isi'), /silinemez/);
});
test('Alış borcu ürün ürün izlenir, silinen ürün aynı adla geçmişiyle döner', () => {
  const { db, k, veri, al, ted, mal } = kur(), a = al({ kdv_orani: 0 }), b = al({ kdv_orani: 0, odeme: 'Nakit' }), c = al({ kdv_orani: 0 });
  assert.deepEqual(O.alisKalan(veri()), { [a]: 2000000, [b]: 0, [c]: 2000000 });
  D.tedarikciOde(db, k, ted, { tutar: 2500000, tarih: B, yontem: 'Nakit' }); assert.deepEqual(O.alisKalan(veri()), { [a]: 0, [b]: 0, [c]: 1500000 });
  assert.throws(() => D.tedarikciSil(db, k, ted), /borcumuz/);
  D.malzemeSil(db, k, mal); assert.ok(veri().malzemeler[0].silindi); assert.equal(O.tedarikciBorc(veri(), ted), 1500000);
  assert.equal(D.malzemeEkle(db, k, { ad: 'suntalam', birim: 'tabaka' }).id, mal); assert.equal(veri().malzemeler[0].silindi, null);
});

test('Malzeme fiyatıyla tek seferde eklenir, aylık harcama doğru çıkar', () => {
  const { db, k, veri, ted, al, mal, dene } = kur(), g = { yeni_malzeme: { ad: 'Siyah kulp', tur: 'Kulp', birim: 'adet' }, miktar: 50, toplam_fiyat: 260000, kdv_orani: 20, kdv_dahil: true, tarih: B };
  assert.throws(() => dene(() => D.alisEkle(db, k, { ...g, miktar: 0 })), /Miktar/); assert.equal(veri().malzemeler.length, 1);
  const a = dene(() => D.alisEkle(db, k, { ...g, tedarikci_id: ted })).id; let v = veri();
  assert.equal(v.malzemeler.length, 2); assert.deepEqual([O.alisAy(v, AY).toplam, O.alisAy(v, AY).borc, O.tedarikciBorc(v, ted)], [260000, 260000, 260000]);
  D.alisEkle(db, k, { malzeme_id: mal, miktar: 1, toplam_fiyat: 5000, kdv_orani: 0, tarih: B }); D.alisEkle(db, k, { malzeme_id: mal, acilis: true, miktar: 1, birim_fiyat: 9900, kdv_orani: 0, tarih: B }); al({ tarih: ONCE + '-10', kdv_orani: 0 });
  v = veri(); assert.deepEqual([O.alisAy(v, AY).toplam, O.alisAy(v, AY).borc, O.alisAy(v, ONCE).toplam], [265000, 260000, 2000000]);
  assert.throws(() => dene(() => D.alisEkle(db, k, g)), /zaten kayıtlı/); D.alisIptal(db, k, a, { neden: 'Silindi' }); assert.equal(O.alisAy(veri(), AY).toplam, 5000);
});

test('Ödeme günü bildirimi: yalnızca istenen ve ödenmemiş olanlar', () => {
  const { db, k, veri } = kur(), gun = Number(B.slice(8)), ek = { tutar: 50000, tarih: B, odendi: false, son_odeme: B }, l = () => O.hatirlatmalar(veri()), bugunku = () => l().filter(x => x.tarih === B).map(x => x.ad);
  const s = D.sabitEkle(db, k, { ad: 'Kredi kartı', kalem: 'kredikarti', siklik: 'aylik', gun, baslangic_ay: AY, tutar: 1200000, hatirlat: true }).id, sessiz = D.sabitEkle(db, k, { ad: 'Kira', siklik: 'aylik', gun, baslangic_ay: AY, tutar: 100 }).id;
  const e = D.ekstraEkle(db, k, { ...ek, ad: 'Tamir', hatirlat: true }).id; D.ekstraEkle(db, k, { ...ek, ad: 'Yakıt', hatirlat: false }); D.ekstraEkle(db, k, { ...ek, ad: 'Yemek', odendi: true, hatirlat: true });
  const u = D.ustaEkle(db, k, { ad: 'Hasan', meslek: 'Boyacı' }).id, ui = { usta_id: u, ad: 'Lake', tutar: 30000, tarih: B, hatirlat: true }; D.ustaIsiEkle(db, k, { ...ui, son_odeme: B }); const gunsuz = D.ustaIsiEkle(db, k, ui).id;
  assert.deepEqual(bugunku().sort(), ['Hasan, Lake', 'Kredi kartı', 'Tamir']); assert.deepEqual(l().find(x => x.ad === 'Kredi kartı'), { no: `s${s}-${B}`, tarih: B, ad: 'Kredi kartı', tutar: '12.000 TL' });
  assert.ok(l().some(x => x.ad === 'Kredi kartı' && x.tarih > B), 'gelecek ay da listede');
  D.sabitOde(db, k, s, { donem: AY, tutar: 1200000, tarih: B }); D.ekstraOde(db, k, e, { tarih: B }); D.ustaOde(db, k, u, { tutar: 60000, tarih: B, yontem: 'Nakit' }); assert.deepEqual(bugunku(), []);
  D.hatirlatYaz(db, k, { tur: 'sabit', id: sessiz, hatirlat: true }); assert.deepEqual(bugunku(), ['Kira']); D.hatirlatYaz(db, k, { tur: 'sabit', id: sessiz, hatirlat: false }); assert.deepEqual(bugunku(), []);
  hata(() => D.hatirlatYaz(db, k, { tur: 'usta', id: gunsuz, hatirlat: true }), /son ödeme günü yok/); hata(() => D.hatirlatYaz(db, k, { tur: 'constructor', id: 1 }), /geçersiz/);
});
