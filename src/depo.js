import { BIRIMLER, DURUMLAR, GIDER_KALEMLERI, KDV_ORANLARI, MESLEKLER, MALZEME_BIRIMLERI, YONTEMLER, ayGecerli, isGecerli, isHesapla, kdvHesapla, ozelKalem, paraYaz, sabitAktif, sabitTutar, sayiYaz, stokHesapla, tarihGecerli } from '../public/ortak.js';

export class Hata extends Error { constructor(mesaj, kod = 400) { super(mesaj); this.kod = kod; } }
const dur = (m, k) => { throw new Hata(m, k); };
export const bugun = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
const simdi = () => new Date().toISOString();
export const anahtarYap = s => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');

const metin = (v, ad, { zorunlu = false, en = 120 } = {}) => {
  if (v != null && typeof v !== 'string') dur(`${ad} geçersiz.`);
  const s = (v || '').trim();
  if (zorunlu && !s) dur(`${ad} boş olamaz.`);
  if (s.length > en) dur(`${ad} en çok ${en} karakter olabilir.`);
  return s;
};
const para = (v, ad) => Number.isSafeInteger(v) && v > 0 && v <= 1e12 ? v : dur(`${ad} geçersiz.`);
const olcu = (v, ad) => typeof v === 'number' && isFinite(v) && v > 0 && v <= 1e6 ? Math.round(v * 1000) / 1000 : dur(`${ad} geçersiz.`);
const tarih = (v, ad) => tarihGecerli(v) ? v : dur(`${ad} geçersiz.`);
const biri = (v, liste, ad) => liste.includes(v) ? v : dur(`${ad} geçersiz.`);

const yaz = (db, kisi, tur, id, islem, ayrinti) => db.prepare('INSERT INTO gecmis (zaman, kullanici_id, tur, kayit_id, islem, ayrinti) VALUES (?,?,?,?,?,?)').run(simdi(), kisi.id, tur, id, islem, JSON.stringify(ayrinti));

// ---- okuma
export function isGetir(db, id) {
  const is = db.prepare('SELECT * FROM is_kaydi WHERE id = ?').get(id) ?? dur('İş bulunamadı.', 404);
  is.taksitler = db.prepare('SELECT tarih, tutar FROM taksit WHERE is_id = ? ORDER BY tarih, id').all(id);
  is.tahsilatlar = db.prepare('SELECT * FROM tahsilat WHERE is_id = ? ORDER BY tarih, id').all(id);
  return isHesapla(is, bugun());
}
export function hepsi(db) {
  const isler = db.prepare('SELECT * FROM is_kaydi ORDER BY baslangic DESC, id DESC').all(), harita = new Map(isler.map(i => [i.id, Object.assign(i, { taksitler: [], tahsilatlar: [] })]));
  for (const t of db.prepare('SELECT is_id, tarih, tutar FROM taksit ORDER BY tarih, id').all()) harita.get(t.is_id).taksitler.push({ tarih: t.tarih, tutar: t.tutar });
  for (const t of db.prepare('SELECT * FROM tahsilat ORDER BY tarih, id').all()) harita.get(t.is_id).tahsilatlar.push(t);
  const al = s => db.prepare(s).all(), tutarlar = al('SELECT * FROM sabit_tutar ORDER BY ay');
  return { bugun: bugun(), sabitler: al('SELECT * FROM sabit_gider ORDER BY gun, id').map(s => ({ ...s, tutarlar: tutarlar.filter(t => t.gider_id === s.id) })), giderOdemeleri: al('SELECT * FROM gider_odeme ORDER BY id'), ekstralar: al('SELECT * FROM ekstra_gider ORDER BY tarih, id'), malzemeler: al('SELECT * FROM malzeme ORDER BY anahtar'), tedarikciler: al('SELECT * FROM tedarikci ORDER BY anahtar'), alislar: al('SELECT * FROM alis ORDER BY tarih, id'), cikislar: al('SELECT * FROM cikis ORDER BY tarih, id'), ustalar: al('SELECT * FROM usta ORDER BY anahtar'), ustaIsleri: al('SELECT * FROM usta_isi ORDER BY tarih, id'), ustaOdemeleri: al('SELECT * FROM usta_odeme ORDER BY tarih, id'), tedarikciOdemeleri: al('SELECT * FROM tedarikci_odeme ORDER BY tarih, id'), ayar: Object.fromEntries(al('SELECT * FROM ayar').map(a => [a.anahtar, a.deger])),
    musteriler: db.prepare('SELECT * FROM musteri').all(), isler, kullanicilar: db.prepare('SELECT id, ad, aktif FROM kullanici ORDER BY id').all() };
}
export const gecmisGetir = (db, isId) => db.prepare(`SELECT g.zaman, g.islem, g.ayrinti, k.ad AS kim FROM gecmis g JOIN kullanici k ON k.id = g.kullanici_id WHERE g.tur = 'is' AND g.kayit_id = ? ORDER BY g.id DESC`).all(isId).map(g => ({ ...g, ayrinti: JSON.parse(g.ayrinti) }));

// ---- müşteri
const musteriAl = g => ({
  ad: metin(g.ad, 'Müşteri adı', { zorunlu: true }).replace(/\s+/g, ' '), telefon: metin(g.telefon, 'Telefon', { en: 40 }), adres: metin(g.adres, 'Adres', { en: 300 }),
  vergi: metin(g.vergi, 'Vergi bilgisi'), notlar: metin(g.notlar, 'Not', { en: 1000 }),
  gun: g.odeme_gunu == null ? null : Number.isInteger(g.odeme_gunu) && g.odeme_gunu >= 1 && g.odeme_gunu <= 31 ? g.odeme_gunu : dur('Ödeme günü 1 ile 31 arasında olmalı.')
});
const adBos = (db, ad, haric = 0) => { if (db.prepare('SELECT 1 FROM musteri WHERE anahtar = ? AND id <> ?').get(anahtarYap(ad), haric)) dur('Bu adla bir müşteri zaten var.', 409); };
export function musteriEkle(db, kisi, g) {
  const m = musteriAl(g); adBos(db, m.ad);
  const id = Number(db.prepare('INSERT INTO musteri (ad, anahtar, telefon, adres, vergi, odeme_gunu, notlar, giren, zaman) VALUES (?,?,?,?,?,?,?,?,?)').run(m.ad, anahtarYap(m.ad), m.telefon, m.adres, m.vergi, m.gun, m.notlar, kisi.id, simdi()).lastInsertRowid);
  yaz(db, kisi, 'musteri', id, 'Eklendi', m);
  return { id };
}
export function musteriGuncelle(db, kisi, id, g) {
  const eski = db.prepare('SELECT * FROM musteri WHERE id = ?').get(id) ?? dur('Müşteri bulunamadı.', 404), m = musteriAl(g);
  surumBak(eski, g); adBos(db, m.ad, id);
  db.prepare('UPDATE musteri SET ad=?, anahtar=?, telefon=?, adres=?, vergi=?, odeme_gunu=?, notlar=?, surum=surum+1 WHERE id=?').run(m.ad, anahtarYap(m.ad), m.telefon, m.adres, m.vergi, m.gun, m.notlar, id);
  yaz(db, kisi, 'musteri', id, 'Değiştirildi', { eski, yeni: m });
  return { id };
}
const surumBak = (eski, g) => { if (g.surum !== eski.surum) dur('Bu kaydı siz açıkken başka biri değiştirdi. Pencereyi kapatıp yeniden açın.', 409); };

// ---- iş
function planAl(plan, toplam) {
  if (!Array.isArray(plan) || !plan.length || plan.length > 60) dur('Ödeme planı en az bir satır olmalı.');
  const p = plan.map(t => ({ tarih: tarih(t?.tarih, 'Ödeme planındaki tarih'), tutar: para(t?.tutar, 'Ödeme planındaki tutar') }));
  const top = p.reduce((a, t) => a + t.tutar, 0);
  if (top !== toplam) dur(`Ödeme planının toplamı ${paraYaz(top)}, işin tutarı ${paraYaz(toplam)}. İkisi eşit olmalı.`);
  return p;
}
function isAl(db, g, eski) {
  const devir = eski ? !!eski.devir : false;
  if (!db.prepare('SELECT 1 FROM musteri WHERE id = ?').get(Number(g.musteri_id) || 0)) dur('Müşteri seçilmedi.');
  const fatura = eski?.fatura === 'kesildi' ? 'kesildi' : devir ? 'yok' : biri(g.fatura, ['yok', 'kesilecek'], 'Fatura seçimi');
  const oran = fatura === 'yok' ? 0 : biri(g.kdv_orani, KDV_ORANLARI, 'KDV oranı'), dahil = fatura !== 'yok' && !!g.kdv_dahil;
  const h = kdvHesapla({ fiyat: para(g.fiyat, 'Fiyat'), oran, dahil, faturali: fatura !== 'yok' });
  const birim = devir ? 'm²' : biri(g.birim, BIRIMLER, 'Ölçü birimi'), miktar = devir ? 0 : olcu(g.miktar, 'Miktar');
  const durum = devir ? 'Teslim edildi' : biri(g.durum, DURUMLAR, 'Durum'), baslangic = tarih(g.baslangic, 'Başlangıç tarihi');
  return {
    musteri_id: Number(g.musteri_id), ad: metin(g.ad, 'İşin adı', { zorunlu: true }), birim, miktar, m2: devir ? 0 : birim === 'm²' ? miktar : olcu(g.m2, 'Yaklaşık m²'), ...h, oran, dahil: dahil ? 1 : 0, fatura,
    durum, baslangic, kapanis: kapanisAl(g.kapanis, durum, baslangic, eski), teslim: g.teslim ? tarih(g.teslim, 'Teslim tarihi') : null,
    notlar: metin(g.notlar, 'Not', { en: 1000 }), plan: planAl(g.taksitler, h.toplam)
  };
}
// Teslim edilen işin emri kapanır ve günü yazılır. Durum geri alınırsa kapanış günü silinir, geçmişte durur.
function kapanisAl(v, durum, baslangic, eski) {
  if (durum !== 'Teslim edildi' || eski?.devir) return null;
  const t = v ? gecmisTarih(v, 'Kapanış tarihi') : eski?.kapanis ?? bugun();
  if (t < baslangic) dur('Kapanış tarihi işin başlangıcından önce olamaz.');
  return t;
}
const planYaz = (db, id, plan) => { db.prepare('DELETE FROM taksit WHERE is_id = ?').run(id); const s = db.prepare('INSERT INTO taksit (is_id, tarih, tutar) VALUES (?,?,?)'); for (const t of plan) s.run(id, t.tarih, t.tutar); };
function isYaz(db, kisi, y, devir) {
  const id = Number(db.prepare('INSERT INTO is_kaydi (musteri_id, ad, birim, miktar, m2, net, kdv, toplam, kdv_orani, kdv_dahil, fatura, durum, baslangic, teslim, kapanis, notlar, devir, giren, zaman) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(y.musteri_id, y.ad, y.birim, y.miktar, y.m2, y.net, y.kdv, y.toplam, y.oran, y.dahil, y.fatura, y.durum, y.baslangic, y.teslim, y.kapanis ?? null, y.notlar, devir ? 1 : 0, kisi.id, simdi()).lastInsertRowid);
  planYaz(db, id, y.plan);
  yaz(db, kisi, 'is', id, devir ? 'Defterden aktarıldı' : 'Eklendi', { toplam: y.toplam });
  return id;
}
export function isEkle(db, kisi, g) {
  const y = isAl(db, g);
  if (y.durum === 'İptal') dur('Yeni iş iptal durumunda açılamaz.');
  const id = isYaz(db, kisi, y, false);
  if (g.kapora) tahsilatEkle(db, kisi, id, g.kapora);
  return { id };
}
export function isGuncelle(db, kisi, id, g) {
  const eski = isGetir(db, id); surumBak(eski, g);
  const y = isAl(db, g, eski);
  if (eski.fatura === 'kesildi' && ['net', 'kdv', 'toplam', 'musteri_id'].some(k => y[k] !== eski[k])) dur('Bu işin faturası kesilmiş. Tutarı veya müşteriyi değiştirmek için önce faturayı geri al.');
  durumBak(db, eski, y.durum);
  if (y.toplam < eski.alinan) dur(`Bu işten ${paraYaz(eski.alinan)} alınmış. İşin tutarı bundan az olamaz.`);
  if (y.musteri_id !== eski.musteri_id && eski.alinan) dur('Ödeme alınmış bir işin müşterisi değiştirilemez.');
  db.prepare('UPDATE is_kaydi SET musteri_id=?, ad=?, birim=?, miktar=?, m2=?, net=?, kdv=?, toplam=?, kdv_orani=?, kdv_dahil=?, fatura=?, durum=?, baslangic=?, teslim=?, kapanis=?, notlar=?, surum=surum+1 WHERE id=?')
    .run(y.musteri_id, y.ad, y.birim, y.miktar, y.m2, y.net, y.kdv, y.toplam, y.oran, y.dahil, y.fatura, y.durum, y.baslangic, y.teslim, y.kapanis, y.notlar, id);
  planYaz(db, id, y.plan);
  const { tahsilatlar, ...onceki } = eski;
  yaz(db, kisi, 'is', id, 'Değiştirildi', { eski: onceki, yeni: y, eskiToplam: eski.toplam, toplam: y.toplam });
  return { id };
}
function durumBak(db, is, yeni) {
  if (isGecerli({ durum: yeni })) return;
  if (is.alinan) dur(`Bu işten ${paraYaz(is.alinan)} alınmış. ${yeni} yapmak için önce tahsilatları iptal et.`);
  if (is.fatura === 'kesildi') dur(`Bu işin faturası kesilmiş. ${yeni} yapmak için önce faturayı geri al.`);
  if (['cikis', 'ekstra_gider', 'usta_isi'].some(t => db.prepare(`SELECT 1 FROM ${t} WHERE is_id = ? AND iptal_zaman IS NULL`).get(is.id))) dur(`Bu işe malzeme, gider veya dışarıya verilen iş yazılmış. ${yeni} yapmak için önce onları iptal et.`);
}
export function durumDegistir(db, kisi, id, g) {
  const is = isGetir(db, id), yeni = biri(g.durum, DURUMLAR, 'Durum'); surumBak(is, g);
  if (is.devir && yeni !== 'İptal' && yeni !== 'Teslim edildi') dur('Defterden aktarılan borç yalnızca iptal edilebilir.');
  if (is.durum === yeni) return { id };
  durumBak(db, is, yeni);
  const kapanis = kapanisAl(g.kapanis, yeni, is.baslangic, is);
  db.prepare('UPDATE is_kaydi SET durum=?, kapanis=?, surum=surum+1 WHERE id=?').run(yeni, kapanis, id);
  yaz(db, kisi, 'is', id, 'Durum değişti', { eskiDurum: is.durum, durum: yeni, ...(kapanis && { kapanis }) });
  return { id };
}

// ---- tahsilat
export function tahsilatEkle(db, kisi, isId, g) {
  const is = isGetir(db, isId), tutar = para(g.tutar, 'Alınan tutar'), t = tarih(g.tarih, 'Tahsilat tarihi'), yontem = biri(g.yontem, YONTEMLER, 'Ödeme şekli'), kart = yontem === 'Kredi kartı';
  const komisyon = kart && g.komisyon ? para(g.komisyon, 'Komisyon') : 0, gecis = kart && g.hesaba_gecis ? tarih(g.hesaba_gecis, 'Hesaba geçiş tarihi') : null;
  if (komisyon >= tutar) dur('Komisyon alınan tutardan az olmalı.');
  if (gecis && gecis < t) dur('Hesaba geçiş tarihi tahsilattan önce olamaz.');
  if (!is.gecerli) dur(`${is.durum} durumundaki işe tahsilat girilemez.`);
  if (t > bugun()) dur('Tahsilat tarihi ileri bir gün olamaz.');
  if (tutar > is.kalan) dur(`Kalan borç ${paraYaz(is.kalan)}. Bundan fazla tahsilat girilemez.`);
  const id = Number(db.prepare('INSERT INTO tahsilat (is_id, tarih, tutar, yontem, komisyon, hesaba_gecis, giren, zaman) VALUES (?,?,?,?,?,?,?,?)').run(isId, t, tutar, yontem, komisyon, gecis, kisi.id, simdi()).lastInsertRowid);
  yaz(db, kisi, 'is', isId, 'Tahsilat girildi', { tutar, tarih: t, yontem });
  return { id };
}
export function tahsilatIptal(db, kisi, id, g) {
  const t = db.prepare('SELECT * FROM tahsilat WHERE id = ?').get(id) ?? dur('Tahsilat bulunamadı.', 404), neden = metin(g.neden, 'İptal nedeni', { zorunlu: true, en: 300 });
  if (t.iptal_zaman) dur('Bu tahsilat zaten iptal edilmiş.', 409);
  db.prepare('UPDATE tahsilat SET iptal_eden=?, iptal_zaman=?, iptal_neden=? WHERE id=?').run(kisi.id, simdi(), neden, id);
  yaz(db, kisi, 'is', t.is_id, 'Tahsilat iptal edildi', { tutar: t.tutar, neden });
  return { id };
}

// ---- fatura
export function faturaKes(db, kisi, id, g) {
  const is = isGetir(db, id), no = metin(g.no, 'Fatura numarası', { zorunlu: true, en: 40 }).toLocaleUpperCase('tr'), t = tarih(g.tarih, 'Fatura tarihi');
  if (is.fatura !== 'kesilecek' || !is.gecerli) dur('Bu iş için kesilecek fatura yok.', 409);
  if (t > bugun()) dur('Fatura tarihi ileri bir gün olamaz.');
  if (db.prepare('SELECT 1 FROM is_kaydi WHERE fatura_no = ?').get(no)) dur('Bu fatura numarası başka bir işte kayıtlı.', 409);
  db.prepare(`UPDATE is_kaydi SET fatura='kesildi', fatura_no=?, fatura_tarihi=?, surum=surum+1 WHERE id=?`).run(no, t, id);
  yaz(db, kisi, 'is', id, 'Fatura kesildi', { no, tarih: t });
  return { id };
}
export function faturaGeri(db, kisi, id, g) {
  const is = isGetir(db, id), neden = metin(g.neden, 'Neden', { zorunlu: true, en: 300 });
  if (is.fatura !== 'kesildi') dur('Bu işin kesilmiş faturası yok.', 409);
  db.prepare(`UPDATE is_kaydi SET fatura='kesilecek', fatura_no=NULL, fatura_tarihi=NULL, surum=surum+1 WHERE id=?`).run(id);
  yaz(db, kisi, 'is', id, 'Fatura geri alındı', { no: is.fatura_no, neden });
  return { id };
}

// ---- defterden aktarma: hepsi kaydedilir ya da hiçbiri
export function defterdenAktar(db, kisi, g) {
  if (!Array.isArray(g.satirlar) || !g.satirlar.length || g.satirlar.length > 200) dur('En az bir satır doldur.');
  g.satirlar.forEach((s, i) => {
    try {
      const ad = metin(s?.musteri, 'Müşteri', { zorunlu: true }), borc = para(s.borc, 'Kalan borç'), t = tarih(s.tarih, 'Ödeme tarihi');
      const m = db.prepare('SELECT id FROM musteri WHERE anahtar = ?').get(anahtarYap(ad)) ?? musteriEkle(db, kisi, { ad, odeme_gunu: Number(t.slice(8)) });
      isYaz(db, kisi, { musteri_id: m.id, ad: metin(s.is, 'İş') || 'Eski borç', birim: 'm²', miktar: 0, m2: 0, net: borc, kdv: 0, toplam: borc, oran: 0, dahil: 0, fatura: 'yok', durum: 'Teslim edildi', baslangic: bugun(), teslim: null, notlar: '', plan: [{ tarih: t, tutar: borc }] }, true);
    } catch (e) { if (e instanceof Hata) dur(`${i + 1}. satır: ${e.message}`, e.kod); throw e; }
  });
  return { sayi: g.satirlar.length };
}

// ---- ortak: tarihi geçmiş kayıt, iptal
const gecmisTarih = (v, ad) => { const t = tarih(v, ad); if (t > bugun()) dur(`${ad} ileri bir gün olamaz.`); return t; };
const bul = (db, tablo, id, ad) => db.prepare(`SELECT * FROM ${tablo} WHERE id = ?`).get(Number(id) || 0) ?? dur(`${ad} bulunamadı.`, 404);
const ayAl = (v, ad) => ayGecerli(v) ? v : dur(`${ad} geçersiz.`);
const ekle = (db, tablo, kisi, v) => { const s = { ...v, giren: kisi.id, zaman: simdi() }, k = Object.keys(s); return Number(db.prepare(`INSERT INTO ${tablo} (${k}) VALUES (${k.map(() => '?')})`).run(...Object.values(s)).lastInsertRowid); };
function iptalEt(db, kisi, tablo, id, g, ad, denetle) {
  const k = bul(db, tablo, id, ad), neden = metin(g.neden, 'İptal nedeni', { zorunlu: true, en: 300 });
  if (k.iptal_zaman) dur('Bu kayıt zaten iptal edilmiş.', 409);
  denetle?.(k);
  db.prepare(`UPDATE ${tablo} SET iptal_eden=?, iptal_zaman=?, iptal_neden=? WHERE id=?`).run(kisi.id, simdi(), neden, id);
  yaz(db, kisi, k.is_id ? 'is' : tablo, k.is_id ?? id, `${ad} iptal edildi`, { tutar: k.tutar ?? k.maliyet ?? k.toplam, ad: k.ad, neden });
  return { id };
}
const maliyetliIs = (db, id) => { const is = isGetir(db, Number(id) || 0); if (!is.gecerli) dur(`${is.durum} durumundaki işe malzeme veya gider yazılamaz.`); if (is.devir) dur('Defterden aktarılan borca malzeme veya gider yazılamaz.'); return is; };

const kalemAl = v => ozelKalem(v) ? '*' + metin(v.slice(1), 'Kalem adı', { zorunlu: true, en: 30 }).replace(/\s+/g, ' ') : biri(v ?? 'diger', GIDER_KALEMLERI.map(k => k[0]), 'Gider kalemi');

// ---- sabit gider
export function sabitEkle(db, kisi, g) {
  const siklik = biri(g.siklik, ['aylik', 'yillik'], 'Sıklık'), v = { kalem: kalemAl(g.kalem), ad: metin(g.ad, 'Gider adı', { zorunlu: true }), siklik, gun: gunAl(g.gun), ay: siklik === 'yillik' ? ayNo(g.ay) : null, baslangic_ay: ayAl(g.baslangic_ay, 'Başlangıç ayı'), hatirlat: g.hatirlat === true ? 1 : 0 }, tutar = para(g.tutar, 'Tutar');
  const id = ekle(db, 'sabit_gider', kisi, v);
  db.prepare('INSERT INTO sabit_tutar VALUES (?,?,?)').run(id, v.baslangic_ay, tutar);
  yaz(db, kisi, 'sabit_gider', id, 'Eklendi', { ...v, tutar });
  return { id };
}
const gunAl = v => Number.isInteger(v) && v >= 1 && v <= 31 ? v : dur('Ödeme günü 1 ile 31 arasında olmalı.');
const ayNo = v => Number.isInteger(v) && v >= 1 && v <= 12 ? v : dur('Ödeme ayı seçilmedi.');
// Yeni tutar seçilen aydan başlar, önceki ayların gideri değişmez.
export function sabitGuncelle(db, kisi, id, g) {
  const eski = bul(db, 'sabit_gider', id, 'Gider'); surumBak(eski, g);
  const kalem = kalemAl(g.kalem ?? eski.kalem), ad = metin(g.ad, 'Gider adı', { zorunlu: true }), gun = gunAl(g.gun), ay = eski.siklik === 'yillik' ? ayNo(g.ay) : null, bitis = g.bitis_ay ? ayAl(g.bitis_ay, 'Bitiş ayı') : null, hatirlat = g.hatirlat == null ? eski.hatirlat : g.hatirlat === true ? 1 : 0;
  if (bitis && bitis < eski.baslangic_ay) dur('Bitiş ayı başlangıçtan önce olamaz.');
  if (bitis && db.prepare('SELECT 1 FROM gider_odeme WHERE gider_id = ? AND donem > ? AND iptal_zaman IS NULL').get(id, bitis)) dur('Bitiş ayından sonraya ait ödeme var. Önce onu iptal et.');
  if (g.tutar != null) {
    const t = para(g.tutar, 'Tutar'), basla = ayAl(g.tutar_ay, 'Yeni tutarın başladığı ay');
    if (basla < eski.baslangic_ay) dur('Yeni tutar giderin başladığı aydan önce başlayamaz.');
    db.prepare('DELETE FROM sabit_tutar WHERE gider_id = ? AND ay >= ?').run(id, basla);
    db.prepare('INSERT INTO sabit_tutar VALUES (?,?,?)').run(id, basla, t);
  }
  db.prepare('UPDATE sabit_gider SET kalem=?, ad=?, gun=?, ay=?, bitis_ay=?, hatirlat=?, surum=surum+1 WHERE id=?').run(kalem, ad, gun, ay, bitis, hatirlat, id);
  yaz(db, kisi, 'sabit_gider', id, 'Değiştirildi', { eski, yeni: { kalem, ad, gun, ay, bitis, tutar: g.tutar, tutar_ay: g.tutar_ay } });
  return { id };
}
export function sabitOde(db, kisi, id, g) {
  const s = bul(db, 'sabit_gider', id, 'Gider'); s.tutarlar = db.prepare('SELECT * FROM sabit_tutar WHERE gider_id = ? ORDER BY ay').all(id);
  const donem = ayAl(g.donem, 'Dönem'), tutar = para(g.tutar, 'Tutar'), t = gecmisTarih(g.tarih, 'Ödeme tarihi');
  if (!sabitAktif(s, donem) || (s.siklik === 'yillik' && Number(donem.slice(5)) !== s.ay)) dur('Bu gider o ay ödenmiyor.');
  if (s.siklik === 'yillik' && tutar !== sabitTutar(s, donem)) dur('Yıllık tutar değiştiyse önce gideri düzenle, sonra ödendi yap.');
  if (db.prepare('SELECT 1 FROM gider_odeme WHERE gider_id = ? AND donem = ? AND iptal_zaman IS NULL').get(id, donem)) dur('Bu ayın ödemesi zaten girilmiş.', 409);
  const oid = ekle(db, 'gider_odeme', kisi, { gider_id: id, donem, tarih: t, tutar });
  yaz(db, kisi, 'gider_odeme', oid, 'Ödendi', { ad: s.ad, donem, tutar });
  return { id: oid };
}
export const giderOdemeIptal = (db, kisi, id, g) => iptalEt(db, kisi, 'gider_odeme', id, g, 'Gider ödemesi');

// ---- ekstra gider ve işe özel gider
export function ekstraEkle(db, kisi, g) {
  const is = g.is_id ? maliyetliIs(db, g.is_id) : null, t = gecmisTarih(g.tarih, 'Gider tarihi');
  const v = { is_id: is?.id ?? null, kalem: kalemAl(g.kalem), ad: metin(g.ad, 'Gider adı', { zorunlu: true }), tutar: para(g.tutar, 'Tutar'), tarih: t, son_odeme: g.odendi ? null : tarih(g.son_odeme, 'Son ödeme günü'), odeme_tarihi: g.odendi ? t : null, hatirlat: !g.odendi && g.hatirlat === true ? 1 : 0 };
  const id = ekle(db, 'ekstra_gider', kisi, v);
  yaz(db, kisi, is ? 'is' : 'ekstra_gider', is?.id ?? id, is ? 'İşe gider yazıldı' : 'Eklendi', { ad: v.ad, tutar: v.tutar });
  return { id };
}
export function ekstraOde(db, kisi, id, g) {
  const e = bul(db, 'ekstra_gider', id, 'Gider'), t = gecmisTarih(g.tarih, 'Ödeme tarihi');
  if (e.iptal_zaman || e.odeme_tarihi) dur('Bu gider ödenmiş veya iptal edilmiş.', 409);
  db.prepare('UPDATE ekstra_gider SET odeme_tarihi = ? WHERE id = ?').run(t, id);
  yaz(db, kisi, 'ekstra_gider', id, 'Ödendi', { ad: e.ad, tutar: e.tutar, tarih: t });
  return { id };
}
export const ekstraIptal = (db, kisi, id, g) => iptalEt(db, kisi, 'ekstra_gider', id, g, 'Gider');

// Ödeme günü bildirimi sonradan açılıp kapatılabilir. Bütün kullanıcıların telefonuna gider.
const HATIRLAT = { sabit: 'sabit_gider', ekstra: 'ekstra_gider', usta: 'usta_isi' };
export function hatirlatYaz(db, kisi, g) {
  const tablo = Object.hasOwn(HATIRLAT, g.tur) ? HATIRLAT[g.tur] : dur('Kayıt türü geçersiz.'), k = bul(db, tablo, g.id, 'Kayıt'), acik = g.hatirlat === true;
  if (acik && tablo === 'usta_isi' && !k.son_odeme) dur('Bu işin son ödeme günü yok.');
  db.prepare(`UPDATE ${tablo} SET hatirlat = ? WHERE id = ?`).run(acik ? 1 : 0, k.id);
  yaz(db, kisi, tablo, k.id, acik ? 'Bildirim açıldı' : 'Bildirim kapatıldı', { ad: k.ad }); return { id: k.id };
}

// ---- malzeme ve tedarikçi
const adTek = (db, tablo, ad, id = 0) => { if (db.prepare(`SELECT 1 FROM ${tablo} WHERE anahtar = ? AND id <> ?`).get(anahtarYap(ad), id)) dur('Bu ad zaten kayıtlı.', 409); };
const malzemeAl = g => ({ ad: metin(g.ad, 'Malzeme adı', { zorunlu: true }).replace(/\s+/g, ' '), tur: metin(g.tur, 'Tür', { en: 60 }), birim: biri(g.birim, MALZEME_BIRIMLERI, 'Birim'), sinir: g.sinir ? olcu(g.sinir, 'Uyarı sınırı') : 0 });
// Silinen ad yeniden eklenirse eski kayıt geri gelir, geçmişi kaybolmaz.
function geriGetir(db, kisi, tablo, ad, guncelle, g) {
  const s = db.prepare(`SELECT id, surum FROM ${tablo} WHERE anahtar = ? AND silindi IS NOT NULL`).get(anahtarYap(ad));
  if (!s) return null;
  db.prepare(`UPDATE ${tablo} SET silindi = NULL WHERE id = ?`).run(s.id);
  return guncelle(db, kisi, s.id, { ...g, surum: s.surum });
}
function gizle(db, kisi, tablo, id, ad) {
  const k = bul(db, tablo, id, ad); if (k.silindi) dur('Bu kayıt zaten silinmiş.', 409);
  db.prepare(`UPDATE ${tablo} SET silindi = ?, surum = surum + 1 WHERE id = ?`).run(simdi(), id);
  yaz(db, kisi, tablo, id, 'Silindi', { ad: k.ad }); return { id };
}
const borcYok = (borc, ad) => { if (borc > 0) dur(`${ad} borcumuz ${paraYaz(borc)}. Önce borcu öde veya kaydını sil.`); };
export const malzemeSil = (db, kisi, id) => gizle(db, kisi, 'malzeme', id, 'Malzeme');
export const tedarikciSil = (db, kisi, id) => { borcYok(tedarikciBorc(db, id), 'Bu tedarikçiye'); return gizle(db, kisi, 'tedarikci', id, 'Tedarikçi'); };
export function malzemeEkle(db, kisi, g) {
  const m = malzemeAl(g), eski = geriGetir(db, kisi, 'malzeme', m.ad, malzemeGuncelle, g); if (eski) return eski;
  adTek(db, 'malzeme', m.ad);
  const id = ekle(db, 'malzeme', kisi, { ...m, anahtar: anahtarYap(m.ad) });
  yaz(db, kisi, 'malzeme', id, 'Eklendi', m); return { id };
}
export function malzemeGuncelle(db, kisi, id, g) {
  const eski = bul(db, 'malzeme', id, 'Malzeme'), m = malzemeAl(g); surumBak(eski, g); adTek(db, 'malzeme', m.ad, id);
  if (m.birim !== eski.birim && db.prepare('SELECT 1 FROM alis WHERE malzeme_id = ?').get(id)) dur('Alışı olan malzemenin birimi değiştirilemez.');
  db.prepare('UPDATE malzeme SET ad=?, anahtar=?, tur=?, birim=?, sinir=?, surum=surum+1 WHERE id=?').run(m.ad, anahtarYap(m.ad), m.tur, m.birim, m.sinir, id);
  yaz(db, kisi, 'malzeme', id, 'Değiştirildi', { eski, yeni: m }); return { id };
}
const tedarikciAl = g => ({ ad: metin(g.ad, 'Tedarikçi adı', { zorunlu: true }).replace(/\s+/g, ' '), telefon: metin(g.telefon, 'Telefon', { en: 40 }), notlar: metin(g.notlar, 'Not', { en: 1000 }) });
export function tedarikciEkle(db, kisi, g) {
  const t = tedarikciAl(g), eski = geriGetir(db, kisi, 'tedarikci', t.ad, tedarikciGuncelle, g); if (eski) return eski;
  adTek(db, 'tedarikci', t.ad);
  const id = ekle(db, 'tedarikci', kisi, { ...t, anahtar: anahtarYap(t.ad) });
  yaz(db, kisi, 'tedarikci', id, 'Eklendi', t); return { id };
}
export function tedarikciGuncelle(db, kisi, id, g) {
  const eski = bul(db, 'tedarikci', id, 'Tedarikçi'), t = tedarikciAl(g); surumBak(eski, g); adTek(db, 'tedarikci', t.ad, id);
  db.prepare('UPDATE tedarikci SET ad=?, anahtar=?, telefon=?, notlar=?, surum=surum+1 WHERE id=?').run(t.ad, anahtarYap(t.ad), t.telefon, t.notlar, id);
  yaz(db, kisi, 'tedarikci', id, 'Değiştirildi', { eski, yeni: t }); return { id };
}
const tedarikciBorc = (db, id) => { const t = s => db.prepare(s).get(id).t; return t('SELECT COALESCE(SUM(toplam),0) t FROM alis WHERE tedarikci_id = ? AND iptal_zaman IS NULL') - t('SELECT COALESCE(SUM(tutar),0) t FROM tedarikci_odeme WHERE tedarikci_id = ? AND iptal_zaman IS NULL'); };
const stok = (db, id) => stokHesapla(db.prepare('SELECT * FROM alis WHERE malzeme_id = ?').all(id), db.prepare('SELECT * FROM cikis WHERE malzeme_id = ?').all(id));

// acilis: uygulamaya başlarken elde olan stok. Tedarikçisi yazılmayan alış ödenmiş sayılır. İkisi de borç doğurmaz.
// yeni_malzeme verilirse ürün ile alışı birlikte kaydedilir.
export function alisEkle(db, kisi, g) {
  const m = bul(db, 'malzeme', g.yeni_malzeme ? malzemeEkle(db, kisi, g.yeni_malzeme).id : g.malzeme_id, 'Malzeme'), acilis = g.acilis === true, ted = !acilis && g.tedarikci_id ? bul(db, 'tedarikci', g.tedarikci_id, 'Tedarikçi') : null, miktar = olcu(g.miktar, 'Miktar'), fiyat = g.toplam_fiyat ? para(g.toplam_fiyat, 'Toplam tutar') : para(Math.round(miktar * para(g.birim_fiyat, 'Birim fiyat')), 'Alış tutarı'), oran = biri(g.kdv_orani, [0, ...KDV_ORANLARI], 'KDV oranı'), t = gecmisTarih(g.tarih, 'Alış tarihi');
  const h = kdvHesapla({ fiyat, oran, dahil: !!g.kdv_dahil, faturali: oran > 0 });
  const id = ekle(db, 'alis', kisi, { malzeme_id: m.id, tedarikci_id: ted?.id ?? null, tarih: t, miktar, net: h.net, kdv: h.kdv, toplam: h.toplam, kdv_orani: oran, acilis: acilis ? 1 : 0 });
  if (ted && g.odeme) ekle(db, 'tedarikci_odeme', kisi, { tedarikci_id: ted.id, alis_id: id, tarih: t, tutar: h.toplam, yontem: biri(g.odeme, YONTEMLER, 'Ödeme şekli') });
  yaz(db, kisi, 'alis', id, 'Eklendi', { malzeme: m.ad, miktar, toplam: h.toplam });
  return { id };
}
export function alisIptal(db, kisi, id, g) {
  return iptalEt(db, kisi, 'alis', id, g, 'Alış', a => {
    if (db.prepare('SELECT 1 FROM cikis WHERE malzeme_id = ? AND iptal_zaman IS NULL AND zaman >= ?').get(a.malzeme_id, a.zaman)) dur('Bu alıştan sonra malzeme çekilmiş. Önce o kullanımları iptal et.');
    db.prepare('UPDATE tedarikci_odeme SET iptal_eden=?, iptal_zaman=?, iptal_neden=? WHERE alis_id=? AND iptal_zaman IS NULL').run(kisi.id, simdi(), 'Alış iptal edildi', id);
    if (a.tedarikci_id && tedarikciBorc(db, a.tedarikci_id) < a.toplam) dur('Bu alışın parası tedarikçiye ödenmiş görünüyor. Önce o ödemeyi iptal et.');
  });
}
// Maliyet, o anki stokun ortalama alış fiyatından yazılır ve sonra değişmez. is_id yoksa fire kaydıdır.
export function cikisEkle(db, kisi, g) {
  const m = bul(db, 'malzeme', g.malzeme_id, 'Malzeme'), is = g.is_id ? maliyetliIs(db, g.is_id) : null, miktar = olcu(g.miktar, 'Miktar'), s = stok(db, m.id), aciklama = metin(g.aciklama, 'Açıklama', { zorunlu: !is, en: 300 });
  if (miktar > s.miktar) dur(`Elde ${sayiYaz(s.miktar)} ${m.birim} ${m.ad} var. Bundan fazlası çıkılamaz.`);
  const maliyet = miktar === s.miktar ? s.deger : Math.round(s.deger * miktar / s.miktar);
  const id = ekle(db, 'cikis', kisi, { malzeme_id: m.id, is_id: is?.id ?? null, tarih: gecmisTarih(g.tarih, 'Tarih'), miktar, maliyet, aciklama });
  yaz(db, kisi, is ? 'is' : 'cikis', is?.id ?? id, is ? 'Malzeme çekildi' : 'Fire yazıldı', { ad: `${sayiYaz(miktar)} ${m.birim} ${m.ad}`, tutar: maliyet });
  return { id };
}
export const cikisIptal = (db, kisi, id, g) => iptalEt(db, kisi, 'cikis', id, g, 'Malzeme çıkışı');
export function tedarikciOde(db, kisi, id, g) {
  const t = bul(db, 'tedarikci', id, 'Tedarikçi'), borc = tedarikciBorc(db, id), tutar = para(g.tutar, 'Tutar');
  if (tutar > borc) dur(`${t.ad} borcumuz ${paraYaz(borc)}. Bundan fazla ödeme girilemez.`);
  const oid = ekle(db, 'tedarikci_odeme', kisi, { tedarikci_id: id, tarih: gecmisTarih(g.tarih, 'Ödeme tarihi'), tutar, yontem: biri(g.yontem, YONTEMLER, 'Ödeme şekli') });
  yaz(db, kisi, 'tedarikci_odeme', oid, 'Ödendi', { ad: t.ad, tutar }); return { id: oid };
}
export const tedarikciOdemeIptal = (db, kisi, id, g) => iptalEt(db, kisi, 'tedarikci_odeme', id, g, 'Tedarikçi ödemesi', o => { if (o.alis_id && !db.prepare('SELECT 1 FROM alis WHERE id = ? AND iptal_zaman IS NULL').get(o.alis_id)) dur('Bu ödemenin alışı iptal edilmiş.'); });

// ---- dışarıya yaptırılan iş: usta, verilen iş ve ödemeler
const ustaAl = g => ({ ad: metin(g.ad, 'Usta adı', { zorunlu: true }).replace(/\s+/g, ' '), meslek: biri(g.meslek, MESLEKLER.map(m => m[0]), 'Mesleği'), telefon: metin(g.telefon, 'Telefon', { en: 40 }), notlar: metin(g.notlar, 'Not', { en: 1000 }) });
export function ustaEkle(db, kisi, g) {
  const u = ustaAl(g), eski = geriGetir(db, kisi, 'usta', u.ad, ustaGuncelle, g); if (eski) return eski;
  adTek(db, 'usta', u.ad);
  const id = ekle(db, 'usta', kisi, { ...u, anahtar: anahtarYap(u.ad) });
  yaz(db, kisi, 'usta', id, 'Eklendi', u); return { id };
}
export function ustaGuncelle(db, kisi, id, g) {
  const eski = bul(db, 'usta', id, 'Usta'), u = ustaAl(g); surumBak(eski, g); adTek(db, 'usta', u.ad, id);
  db.prepare('UPDATE usta SET ad=?, anahtar=?, meslek=?, telefon=?, notlar=?, surum=surum+1 WHERE id=?').run(u.ad, anahtarYap(u.ad), u.meslek, u.telefon, u.notlar, id);
  yaz(db, kisi, 'usta', id, 'Değiştirildi', { eski, yeni: u }); return { id };
}
const ustaBorc = (db, id) => { const t = x => db.prepare(`SELECT COALESCE(SUM(tutar),0) t FROM ${x} WHERE usta_id = ? AND iptal_zaman IS NULL`).get(id).t; return t('usta_isi') - t('usta_odeme'); };
export const ustaSil = (db, kisi, id) => { borcYok(ustaBorc(db, id), 'Bu ustaya'); return gizle(db, kisi, 'usta', id, 'Usta'); };
export function ustaIsiEkle(db, kisi, g) {
  const u = bul(db, 'usta', g.usta_id, 'Usta'), is = g.is_id ? maliyetliIs(db, g.is_id) : null, t = gecmisTarih(g.tarih, 'Tarih'), tutar = para(g.tutar, 'Tutar'), odenen = g.odenen ? para(g.odenen, 'Peşin verilen') : 0;
  const v = { usta_id: u.id, is_id: is?.id ?? null, ad: metin(g.ad, 'Yaptırılan iş', { zorunlu: true }), tutar, tarih: t, son_odeme: g.son_odeme ? tarih(g.son_odeme, 'Son ödeme günü') : null, hatirlat: g.son_odeme && g.hatirlat === true ? 1 : 0 };
  if (odenen > tutar) dur('Peşin verilen, işin tutarından fazla olamaz.');
  const id = ekle(db, 'usta_isi', kisi, v);
  if (odenen) ekle(db, 'usta_odeme', kisi, { usta_id: u.id, usta_isi_id: id, tarih: t, tutar: odenen, yontem: biri(g.yontem, YONTEMLER, 'Ödeme şekli') });
  yaz(db, kisi, is ? 'is' : 'usta_isi', is?.id ?? id, 'Dışarıya iş verildi', { ad: `${u.ad}, ${v.ad}`, tutar });
  return { id };
}
export const ustaIsiIptal = (db, kisi, id, g) => iptalEt(db, kisi, 'usta_isi', id, g, 'Dışarıya verilen iş', i => {
  db.prepare('UPDATE usta_odeme SET iptal_eden=?, iptal_zaman=?, iptal_neden=? WHERE usta_isi_id=? AND iptal_zaman IS NULL').run(kisi.id, simdi(), 'İş silindi', id);
  if (ustaBorc(db, i.usta_id) < i.tutar) dur('Bu işin parası ustaya ödenmiş görünüyor. Önce o ödemeyi sil.');
});
export function ustaOde(db, kisi, id, g) {
  const u = bul(db, 'usta', id, 'Usta'), borc = ustaBorc(db, id), tutar = para(g.tutar, 'Tutar');
  if (tutar > borc) dur(`${u.ad} borcumuz ${paraYaz(borc)}. Bundan fazla ödeme girilemez.`);
  const oid = ekle(db, 'usta_odeme', kisi, { usta_id: id, tarih: gecmisTarih(g.tarih, 'Ödeme tarihi'), tutar, yontem: biri(g.yontem, YONTEMLER, 'Ödeme şekli') });
  yaz(db, kisi, 'usta_odeme', oid, 'Ödendi', { ad: u.ad, tutar }); return { id: oid };
}
export const ustaOdemeIptal = (db, kisi, id, g) => iptalEt(db, kisi, 'usta_odeme', id, g, 'Usta ödemesi');

// ---- fiyat önerisinin girdileri. Boş bırakılan değer kayıtlardan hesaplanır.
export function ayarYaz(db, kisi, g) {
  const v = { kar: g.kar === 0 ? 0 : g.kar == null ? null : para(g.kar, 'Kâr hedefi'), gun: g.gun == null ? null : gunAl(g.gun), m2: g.m2 == null ? null : olcu(g.m2, 'Aylık m²'), maliyet: g.maliyet == null ? null : para(g.maliyet, 'm² başına gider') };
  for (const [k, x] of Object.entries(v)) x == null ? db.prepare('DELETE FROM ayar WHERE anahtar = ?').run(k) : db.prepare('INSERT INTO ayar VALUES (?,?) ON CONFLICT (anahtar) DO UPDATE SET deger = excluded.deger').run(k, x);
  yaz(db, kisi, 'ayar', 0, 'Değiştirildi', v); return { ok: true };
}
