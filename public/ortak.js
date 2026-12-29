// Hem sunucunun hem tarayıcının kullandığı hesaplar. Bütün tutarlar kuruş ve tam sayıdır.
export const DURUMLAR = ['Teklif', 'Onaylandı', 'Üretimde', 'Montajda', 'Teslim edildi', 'İptal'];
export const BIRIMLER = ['m²', 'mtül', 'adet'];
export const YONTEMLER = ['Nakit', 'Havale', 'Kredi kartı'];
export const KDV_ORANLARI = [20, 10, 1];
export const MALZEME_BIRIMLERI = ['tabaka', 'adet', 'kutu', 'metre', 'takım', 'kg', 'litre'];
const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

// "10.000", "10.000,50" ve "10000,5" okunur. "10.5" gibi belirsiz yazım kabul edilmez (null).
function ondalik(yazi, basamak) {
  const s = String(yazi ?? '').trim().replace(/\s|TL|₺/g, '');
  if (!new RegExp(`^(\\d{1,3}(\\.\\d{3})+|\\d+)(,\\d{1,${basamak}})?$`).test(s)) return null;
  return s.replace(/\./g, '').split(',');
}
export function paraOku(yazi) {
  const p = ondalik(yazi, 2);
  if (!p) return null;
  const k = Number(p[0]) * 100 + Number((p[1] || '').padEnd(2, '0'));
  return Number.isSafeInteger(k) ? k : null;
}
export function sayiOku(yazi) {
  const p = ondalik(yazi, 3);
  return p ? Number(p.join('.')) : null;
}
export const paraYaz = k => (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: k % 100 ? 2 : 0, maximumFractionDigits: 2 }) + ' TL';
export const paraAlan = k => (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: k % 100 ? 2 : 0, maximumFractionDigits: 2 });
export const sayiYaz = n => n.toLocaleString('tr-TR', { maximumFractionDigits: 3 });

export function tarihGecerli(t) {
  if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(t + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === t && t >= '2000-01-01' && t <= '2100-12-31';
}
export function tarihYaz(t, bugun = '') {
  const [y, a, g] = t.split('-');
  return `${+g} ${AYLAR[a - 1]}${y === bugun.slice(0, 4) ? '' : ' ' + y}`;
}
// Ayın 31'i gibi günler kısa aylarda ayın son gününe çekilir.
export function ayEkle(t, ay, gun = +t.slice(8)) {
  const [y, a] = t.split('-').map(Number);
  const toplam = y * 12 + (a - 1) + ay, yy = Math.floor(toplam / 12), aa = toplam % 12;
  const son = new Date(Date.UTC(yy, aa + 1, 0)).getUTCDate();
  return `${yy}-${String(aa + 1).padStart(2, '0')}-${String(Math.min(gun, son)).padStart(2, '0')}`;
}

export function kdvHesapla({ fiyat, oran, dahil, faturali }) {
  if (!faturali) return { net: fiyat, kdv: 0, toplam: fiyat };
  if (dahil) {
    const net = Math.round(fiyat * 100 / (100 + oran));
    return { net, kdv: fiyat - net, toplam: fiyat };
  }
  const kdv = Math.round(fiyat * oran / 100);
  return { net: fiyat, kdv, toplam: fiyat + kdv };
}

// Kapora ilk satır olur, kalan tutar tam liralık eşit taksitlere bölünür, artan son taksite eklenir.
export function planUret({ toplam, kapora = 0, kaporaTarih, sayi = 1, ilkTarih }) {
  const plan = kapora > 0 ? [{ tarih: kaporaTarih, tutar: kapora }] : [];
  const kalan = toplam - kapora;
  if (kalan <= 0) return plan;
  const pay = kalan >= sayi * 100 ? Math.floor(kalan / sayi / 100) * 100 : Math.floor(kalan / sayi);
  for (let i = 0; i < sayi; i++) plan.push({ tarih: ayEkle(ilkTarih, i), tutar: i === sayi - 1 ? kalan - pay * (sayi - 1) : pay });
  return plan;
}

// Gider kalemleri: [anahtar, ad, işe özel giderde de seçilir mi]
export const GIDER_KALEMLERI = [['kira', 'Kira'], ['elektrik', 'Elektrik'], ['su', 'Su'], ['dogalgaz', 'Doğalgaz'], ['internet', 'İnternet, telefon'], ['fatura', 'Diğer fatura'], ['kredikarti', 'Kredi kartı'], ['kredi', 'Banka kredisi'], ['maas', 'Maaş'], ['sigorta', 'SGK, sigorta'], ['vergi', 'Vergi'], ['muhasebe', 'Muhasebeci'], ['yakit', 'Yakıt', true], ['nakliye', 'Nakliye', true], ['montaj', 'Montaj', true], ['yemek', 'Yemek', true], ['tamir', 'Tamir, bakım'], ['makine', 'Makine, el aleti'], ['arac', 'Araç bakım'], ['kargo', 'Kargo', true], ['temizlik', 'Temizlik'], ['kirtasiye', 'Kırtasiye'], ['diger', 'Diğer', true]];
// Malzeme türleri: [ad, simge, önerilen birim]. Meslekler: [ad, simge].
export const MALZEME_TURLERI = [['Kulp', 'kulp', 'adet'], ['Menteşe', 'mentese', 'adet'], ['Ray', 'ray', 'takım'], ['Vida', 'vida', 'kutu'], ['Tutkal', 'tutkal', 'kg'], ['Levha', 'levha', 'tabaka'], ['Kenar bandı', 'bant', 'metre'], ['Kapak', 'kapak', 'adet'], ['Ayak', 'ayak', 'adet'], ['Boya, vernik', 'boya', 'litre'], ['Cam, ayna', 'cam', 'adet'], ['Diğer', 'diger', 'adet']];
export const MESLEKLER = [['Boyacı', 'boya'], ['Kapakçı', 'kapak'], ['Döşemeci', 'koltuk'], ['Camcı', 'cam'], ['Mermerci', 'levha'], ['Demirci', 'tamir'], ['Montajcı', 'montaj'], ['Nakliyeci', 'nakliye'], ['Elektrikçi', 'elektrik'], ['Diğer', 'diger']];
export const simgeBul = (liste, ad) => liste.find(x => x[0] === ad)?.[1] ?? 'diger';
// Kullanıcının kendi eklediği kalem '*' ile başlar, ardından adı gelir.
export const ozelKalem = k => typeof k === 'string' && k[0] === '*';
// Ay içinde harcanan paranın formunda önce bunlar gösterilir.
const GUNLUK = ['yakit', 'yemek', 'nakliye', 'kargo', 'tamir', 'makine', 'arac', 'temizlik', 'kirtasiye', 'montaj'];
export const harcamaSirasi = l => [...l.filter(x => GUNLUK.includes(x[0])).sort((a, b) => GUNLUK.indexOf(a[0]) - GUNLUK.indexOf(b[0])), ...l.filter(x => !GUNLUK.includes(x[0]))];
export const kalemAdi = k => ozelKalem(k) ? k.slice(1) : GIDER_KALEMLERI.find(x => x[0] === k)?.[1] ?? 'Diğer';

export const isGecerli = is => is.durum !== 'Teklif' && is.durum !== 'İptal';

// Güncel iş: iş emri açık olan. Yapılan iş: iş emri kapatılmış olan. Defterden gelen eski borçlar ikisine de girmez.
export const isGuncel = is => isGecerli(is) && !is.devir && is.durum !== 'Teslim edildi';
export const isYapilan = is => !is.devir && is.durum === 'Teslim edildi';

// Bir işin alınanı, kalanı ve taksit durumları. Kalan borç hiçbir yerde ayrıca saklanmaz.
export function isHesapla(is, bugun) {
  const alinan = is.tahsilatlar.filter(t => !t.iptal_zaman).reduce((a, t) => a + t.tutar, 0);
  let dagit = alinan;
  const gecerli = isGecerli(is);
  const taksitler = [...is.taksitler].sort((a, b) => a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0).map(t => {
    const odenen = Math.min(dagit, t.tutar), kalan = t.tutar - odenen;
    dagit -= odenen;
    const durum = kalan === 0 ? 'Ödendi' : !gecerli ? is.durum : t.tarih < bugun ? 'Gecikti' : t.tarih === bugun ? 'Bugün' : odenen ? 'Kısmen ödendi' : 'Bekliyor';
    return { ...t, odenen, kalan, durum };
  });
  return { ...is, gecerli, alinan, komisyon: is.tahsilatlar.filter(t => !t.iptal_zaman).reduce((a, t) => a + (t.komisyon || 0), 0), kalan: gecerli ? is.toplam - alinan : 0, taksitler };
}

export function ozet(isler, bugun) {
  const g = isler.filter(i => i.gecerli), ay = bugun.slice(0, 7), t = (a, f) => a.reduce((x, y) => x + f(y), 0);
  const bekleyen = g.flatMap(i => i.taksitler.filter(x => x.kalan > 0).map(x => ({ ...x, is: i }))).sort((a, b) => a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0);
  const acik = g.filter(i => i.kalan > 0), buAy = g.filter(i => !i.devir && i.baslangic.startsWith(ay));
  const tahsil = isler.flatMap(i => i.tahsilatlar).filter(x => !x.iptal_zaman && x.tarih.startsWith(ay));
  return {
    alacak: t(acik, i => i.kalan), acikToplam: t(acik, i => i.toplam), acikAlinan: t(acik, i => i.alinan), acikSayi: acik.length,
    bekleyen, geciken: t(bekleyen.filter(x => x.tarih < bugun), x => x.kalan), gecikenSayi: bekleyen.filter(x => x.tarih < bugun).length,
    ayIs: t(buAy, i => i.net), ayIsSayi: buAy.length, ayTahsil: t(tahsil, x => x.tutar), ayTahsilSayi: tahsil.length,
    kesilecek: g.filter(i => i.fatura === 'kesilecek')
  };
}

// ---- aylar
const UZUN = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const AY_ADLARI = UZUN;
export const ayGecerli = a => typeof a === 'string' && /^\d{4}-\d{2}$/.test(a) && tarihGecerli(a + '-01');
export const ayKaydir = (a, n) => ayEkle(a + '-01', n).slice(0, 7);
export const ayYaz = a => `${UZUN[a.slice(5) - 1]} ${a.slice(0, 4)}`;
const topla = (a, f) => a.reduce((x, y) => x + f(y), 0), canli = x => !x.iptal_zaman;

// ---- ödeme hatırlatma
// WhatsApp'ın istediği biçim: ülke koduyla, yalnızca rakam. Anlaşılmayan numara için null.
export function waNumara(tel) {
  const s = String(tel ?? '').trim(); let r = s.replace(/\D/g, '');
  if (s.startsWith('+') || r.startsWith('00')) { r = r.replace(/^00/, '').replace(/^900/, '90'); return r.startsWith('90') ? /^90\d{10}$/.test(r) ? r : null : /^\d{8,15}$/.test(r) ? r : null; }
  r = r.replace(/^(90)?0?(?=\d{10}$)/, '');
  return /^[2-5]\d{9}$/.test(r) ? '90' + r : null;
}
// Günü gelmiş ödemeler varsa onları, yoksa sıradaki ödemeyi yazar. Hatırlatılacak bir şey yoksa null.
export function hatirlatma(musteri, isler, bugun) {
  const l = isler.filter(i => i.gecerli && i.musteri_id === musteri.id).flatMap(i => i.taksitler.filter(t => t.kalan > 0).map(t => ({ ...t, ad: i.ad }))).sort((a, b) => a.tarih < b.tarih ? -1 : 1);
  if (!l.length) return null;
  const uzun = t => `${+t.slice(8)} ${UZUN[t.slice(5, 7) - 1]}${t.slice(0, 4) === bugun.slice(0, 4) ? '' : ' ' + t.slice(0, 4)}`, geciken = l.filter(t => t.tarih < bugun), gelen = l.filter(t => t.tarih <= bugun), sec = gelen.length ? gelen : [l[0]], bas = `Merhaba ${musteri.ad},`;
  const son = geciken.length ? 'Müsait olduğunuzda ödemenizi rica ederiz. Ödediyseniz bu mesajı dikkate almayın. Teşekkür ederiz.' : 'Bilginize sunar, teşekkür ederiz.';
  if (sec.length > 1) return `${bas}\nGünü gelen ödemeleriniz:\n${sec.map(t => `- ${t.ad}: ${uzun(t.tarih)}, ${paraYaz(t.kalan)}`).join('\n')}\nToplam: ${paraYaz(topla(sec, t => t.kalan))}\n${son}`;
  const t = sec[0];
  return `${bas}\n"${t.ad}" işiniz için ${paraYaz(t.kalan)} ödemenizin ${t.tarih < bugun ? `günü ${uzun(t.tarih)} tarihinde geçti` : t.tarih === bugun ? 'günü bugün' : `günü ${uzun(t.tarih)}`}.\n${son}`;
}

// ---- sabit gider. Yıllık giderin on ikide biri her aya yazılır, ödemesi yılda birdir.
export const sabitAktif = (s, ay) => s.baslangic_ay <= ay && (!s.bitis_ay || ay <= s.bitis_ay);
export const sabitTutar = (s, ay) => s.tutarlar.filter(t => t.ay <= ay).at(-1)?.tutar ?? 0;
export function sabitAy(V, ay) {
  return V.sabitler.filter(s => sabitAktif(s, ay)).map(s => {
    const plan = sabitTutar(s, ay), yillik = s.siklik === 'yillik', odenir = !yillik || Number(ay.slice(5)) === s.ay;
    const odeme = V.giderOdemeleri.find(o => o.gider_id === s.id && o.donem === ay && canli(o));
    return { s, ay, plan, odenir, odeme, vade: ayEkle(ay + '-01', 0, s.gun), gider: yillik ? Math.round(plan / 12) : odeme ? odeme.tutar : plan };
  });
}
export function odenmemisSabit(V, sonAy) {
  const l = [];
  for (const s of V.sabitler) for (let ay = s.baslangic_ay; ay <= sonAy && sabitAktif(s, ay); ay = ayKaydir(ay, 1)) l.push(...sabitAy({ sabitler: [s], giderOdemeleri: V.giderOdemeleri }, ay).filter(x => x.odenir && !x.odeme));
  return l.sort((a, b) => a.vade < b.vade ? -1 : 1);
}

// ---- stok: eldeki miktar ve elde kalanın alış değeri
export function stokHesapla(alislar, cikislar) {
  const a = alislar.filter(canli), c = cikislar.filter(canli);
  return { miktar: Math.round((topla(a, x => x.miktar) - topla(c, x => x.miktar)) * 1000) / 1000, deger: topla(a, x => x.net) - topla(c, x => x.maliyet) };
}
export function malzemeOzet(V, m) {
  const a = V.alislar.filter(x => x.malzeme_id === m.id && canli(x)), son = a.at(-1), once = a.at(-2), f = x => x.net / x.miktar;
  const s = stokHesapla(a, V.cikislar.filter(x => x.malzeme_id === m.id));
  return { ...s, sonFiyat: son ? Math.round(f(son)) : null, sonOdenen: son ? Math.round(son.toplam / son.miktar) : null, degisim: once ? (f(son) / f(once) - 1) * 100 : null, azaldi: m.sinir > 0 && s.miktar <= m.sinir };
}
export const tedarikciBorc = (V, id) => topla(V.alislar.filter(a => a.tedarikci_id === id && canli(a)), a => a.toplam) - topla(V.tedarikciOdemeleri.filter(o => o.tedarikci_id === id && canli(o)), o => o.tutar);

export const ustaBorc = (V, id) => topla(V.ustaIsleri.filter(a => a.usta_id === id && canli(a)), a => a.tutar) - topla(V.ustaOdemeleri.filter(o => o.usta_id === id && canli(o)), o => o.tutar);
// Her borcun ne kadarı duruyor: { id: kalan }. Kendisi için yapılan ödeme önce ona, ötekiler en eski borca sayılır.
export function borcDagit(borclar, odemeler, tutar, bagli) {
  const kalan = {}, l = borclar.filter(canli); let havuz = 0;
  for (const b of l) kalan[b.id] = tutar(b);
  for (const o of odemeler.filter(canli)) { const id = o[bagli], x = id && kalan[id] ? Math.min(kalan[id], o.tutar) : 0; if (x) kalan[id] -= x; havuz += o.tutar - x; }
  for (const b of l) { const x = Math.min(kalan[b.id], havuz); kalan[b.id] -= x; havuz -= x; }
  return kalan;
}
export const alisKalan = V => Object.assign({}, ...V.tedarikciler.map(t => borcDagit(V.alislar.filter(a => a.tedarikci_id === t.id), V.tedarikciOdemeleri.filter(o => o.tedarikci_id === t.id), a => a.toplam, 'alis_id')));
// Bir ayda alınan malzeme. Başlangıç stoğu harcama sayılmaz.
export function alisAy(V, ay, kalan = alisKalan(V)) {
  const liste = V.alislar.filter(a => canli(a) && !a.acilis && a.tarih.startsWith(ay)), toplam = topla(liste, a => a.toplam);
  return { ay, liste, toplam, borc: topla(liste, a => kalan[a.id] || 0) };
}
export const ustaIsiKalan = V => Object.assign({}, ...V.ustalar.map(u => borcDagit(V.ustaIsleri.filter(a => a.usta_id === u.id), V.ustaOdemeleri.filter(o => o.usta_id === u.id), a => a.tutar, 'usta_isi_id')));

// ---- ödeme günü bildirimleri: hatırlatılması istenmiş, ödenmemiş ve günü 45 gün içinde gelecek ödemeler.
// no, tarihi de içerir: gün değişirse yeniden bildirilir.
export function hatirlatmalar(V) {
  const son = new Date(Date.parse(V.bugun) + 45 * 864e5).toISOString().slice(0, 10), kalan = ustaIsiKalan(V), l = [];
  for (const x of odenmemisSabit(V, son.slice(0, 7))) if (x.s.hatirlat) l.push([`s${x.s.id}`, x.vade, x.s.ad, x.plan]);
  for (const e of V.ekstralar) if (e.hatirlat && canli(e) && !e.odeme_tarihi) l.push([`e${e.id}`, e.son_odeme, e.ad, e.tutar]);
  for (const i of V.ustaIsleri) if (i.hatirlat && i.son_odeme && kalan[i.id] > 0) l.push([`u${i.id}`, i.son_odeme, `${V.ustalar.find(u => u.id === i.usta_id).ad}, ${i.ad}`, kalan[i.id]]);
  return l.filter(x => x[1] <= son).sort((a, b) => a[1] < b[1] ? -1 : 1).map(([no, tarih, ad, tutar]) => ({ no: `${no}-${tarih}`, tarih, ad, tutar: paraYaz(tutar) }));
}

// ---- iş maliyeti ve ayın sonucu. Bütün tutarlar KDV hariçtir. İş, başladığı ayın geliridir.
export function isMaliyet(V, is) {
  const malzeme = topla(V.cikislar.filter(c => c.is_id === is.id && canli(c)), c => c.maliyet), gider = topla(V.ekstralar.filter(e => e.is_id === is.id && canli(e)), e => e.tutar);
  const dis = topla(V.ustaIsleri.filter(e => e.is_id === is.id && canli(e)), e => e.tutar), toplam = malzeme + gider + dis + is.komisyon;
  return { malzeme, gider, dis, komisyon: is.komisyon, toplam, kalan: is.net - toplam };
}
export const ayIsleri = (V, ay) => V.isler.filter(i => i.gecerli && !i.devir && i.baslangic.startsWith(ay));
export function raporAy(V, ay) {
  const isler = ayIsleri(V, ay).map(is => ({ is, m: isMaliyet(V, is) }));
  const ciro = topla(isler, x => x.is.net), maliyet = topla(isler, x => x.m.toplam), sabit = topla(sabitAy(V, ay), x => x.gider), ekstra = topla(V.ekstralar.filter(e => !e.is_id && canli(e) && e.tarih.startsWith(ay)), e => e.tutar), fire = topla(V.cikislar.filter(c => !c.is_id && canli(c) && c.tarih.startsWith(ay)), c => c.maliyet), dis = topla(V.ustaIsleri.filter(e => !e.is_id && canli(e) && e.tarih.startsWith(ay)), e => e.tutar);
  return { ay, isler, ciro, maliyet, sabit, ekstra, fire, dis, kar: ciro - maliyet - sabit - ekstra - fire - dis, m2: topla(isler, x => x.is.m2), bitmeyen: isler.filter(x => x.is.durum !== 'Teslim edildi').length };
}
export function gelecekAy(V, ay = ayKaydir(V.bugun.slice(0, 7), 1)) {
  const t = V.isler.filter(i => i.gecerli).flatMap(i => i.taksitler), son = ay + '-31', bas = ay + '-01', e = V.ekstralar.filter(x => canli(x) && !x.odeme_tarihi && x.son_odeme <= son), s = odenmemisSabit(V, ay);
  const r = { ay, gelecek: topla(t.filter(x => x.tarih >= bas && x.tarih <= son), x => x.kalan), kalan: topla(t.filter(x => x.tarih < bas), x => x.kalan), sabit: topla(s, x => x.plan), ekstra: topla(e, x => x.tutar), malzeme: topla(V.tedarikciler, x => tedarikciBorc(V, x.id)), usta: topla(V.ustalar, x => ustaBorc(V, x.id)) };
  return { ...r, fark: r.gelecek + r.kalan - r.sabit - r.ekstra - r.malzeme - r.usta };
}

// ---- fiyat önerisi
// Aylık m² son 3 ayın ortalamasıdır. Geçmiş ay yoksa bu ay alınır. m² maliyeti yalnızca teslim edilmiş işlerden çıkar, çünkü ötekilere daha malzeme çekilebilir.
export function oneriVerisi(V) {
  const bu = V.bugun.slice(0, 7), isler = V.isler.filter(i => i.gecerli && !i.devir), ilk = isler.map(i => i.baslangic.slice(0, 7)).sort()[0];
  let aylar = [3, 2, 1].map(n => ayKaydir(bu, -n)).filter(a => ilk && a >= ilk);
  const gecmis = aylar.length > 0; if (!gecmis) aylar = [bu];
  const l = aylar.flatMap(a => ayIsleri(V, a)), biten = [...l, ...(gecmis ? ayIsleri(V, bu) : [])].filter(i => i.durum === 'Teslim edildi').map(i => ({ m2: i.m2, t: isMaliyet(V, i).toplam })).filter(x => x.t > 0), bm = topla(biten, x => x.m2);
  return { gecmis, aySayi: aylar.length, sabit: topla(sabitAy(V, bu), x => x.gider), m2: Math.round(topla(l, i => i.m2) / aylar.length * 10) / 10, maliyet: bm ? Math.round(topla(biten, x => x.t) / bm) : 0 };
}
export function fiyatOner({ sabit, kar, m2, maliyet, gun }) {
  const eksik = [[sabit > 0, 'Aylık sabit gider'], [kar != null, 'Aylık kâr hedefi'], [m2 > 0, 'Ayda yapılan iş (m²)'], [maliyet > 0, 'm² başına malzeme ve iş gideri'], [gun > 0, 'Ayda çalışılan gün']].filter(x => !x[0]).map(x => x[1]);
  const taban = sabit > 0 && m2 > 0 && maliyet > 0, enAz = taban ? maliyet * m2 + sabit : null, hedef = taban && kar != null ? enAz + kar : null;
  return { eksik, enAz, hedef, m2EnAz: taban ? enAz / m2 : null, m2Fiyat: hedef == null ? null : hedef / m2, gunEnAz: taban && gun > 0 ? enAz / gun : null, gunHedef: hedef != null && gun > 0 ? hedef / gun : null };
}
export const oneriGirdi = V => { const v = oneriVerisi(V), a = V.ayar; return { sabit: v.sabit, kar: a.kar ?? null, m2: a.m2 ?? v.m2, maliyet: a.maliyet ?? v.maliyet, gun: a.gun ?? null }; };
