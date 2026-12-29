import * as O from '/ortak.js';
import { isletmeKur } from '/isletme.js';
import { ikon } from '/ikon.js';

const kok = document.getElementById('kok');
let V = null, H = null, ara = '', suzgec = 'Güncel', defter = null, yedekListe = null;

// ---- küçük yardımcılar. Metinler hep düğüm olarak eklenir, HTML olarak yorumlanmaz.
function h(ad, oz, ...cocuk) {
  const e = document.createElement(ad);
  for (const [k, v] of Object.entries(oz || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'en') e.style.width = v; else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...cocuk.flat(9).filter(x => x != null && x !== false));
  return e;
}
const dugme = (yazi, fn, sinif = '') => h('button', { type: 'button', class: 'b ' + sinif, onclick: fn }, yazi);
const rozet = (yazi, tur = '') => h('span', { class: 'c ' + tur }, yazi);
const TUR = { Gecikti: 'bad', Bugün: 'w', 'Kısmen ödendi': 'w', Ödendi: 'ok', 'Teslim edildi': 'ok', Üretimde: 'w', Montajda: 'w', Onaylandı: 'w' };
const gun = t => O.tarihYaz(t, V.bugun);
const kisiAd = id => V.kullanicilar.find(k => k.id === id)?.ad ?? '';
const musteri = id => V.musteriler.find(m => m.id === id);
let bildirimSaati;
function bildir(m) { const b = document.getElementById('bildirim'); b.textContent = m; clearTimeout(bildirimSaati); bildirimSaati = setTimeout(() => { b.textContent = ''; }, 4000); }
// randomUUID yalnızca https'te var, bu yol düz http'de de çalışır.
const istekNo = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

async function api(yol, g, { y = g ? 'POST' : 'GET', no } = {}) {
  let r, v;
  try { r = await fetch('/api/' + yol, { method: y, headers: g ? { 'Content-Type': 'application/json', 'X-Istek-No': no || istekNo() } : {}, body: g && JSON.stringify(g) }); v = await r.json(); }
  catch { throw Object.assign(new Error('Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.'), { ag: true }); }
  if (!r.ok) throw Object.assign(new Error(v.hata || 'Beklenmeyen bir hata oldu.'), { kod: r.status });
  return v;
}
async function yenile() {
  V = await api('veri'); V.isler = V.isler.map(i => O.isHesapla(i, V.bugun));
  H = O.ozet(V.isler, V.bugun);
  window.AtolyeAndroid?.hatirlatmaYenile?.();
}
async function sonra(mesaj) { await yenile(); ciz(); if (mesaj) bildir(mesaj); }

// ---- form
const girdi = (ad, oz = {}) => oz.type === 'date' ? tarihGirdi(ad, oz) : h('input', { class: 'in', name: ad, autocomplete: 'off', ...oz });
const secim = (ad, liste, deger, oz = {}) => { const s = h('select', { class: 'in', name: ad, ...oz }, liste.map(l => { const [v, y] = Array.isArray(l) ? l : [l, l]; return h('option', { value: v }, y); })); if (deger != null) s.value = deger; return s; };
const alan = (etiket, e, ipucu, sinif = '') => h('label', { class: 'alan ' + sinif }, h('span', null, etiket), e, ipucu && h('span', { class: 'm' }, ipucu));

// Kendi takvimimiz. Dışarıdan normal bir girdi gibi davranır: .value okunur, yazılır ve 'input' olayı verir.
function tarihGirdi(ad, { type, value, max, bosalir, ...oz } = {}) {
  let v = value || '', pop = null, acikti = false;
  const yazi = h('span'), b = h('button', { class: 'in tarih', name: ad, 'aria-haspopup': 'dialog', ...oz, type: 'button' }, yazi, ikon('takvim'));
  const goster = () => { yazi.textContent = v ? O.tarihYaz(v) : 'Tarih seç'; b.classList.toggle('bos', !v); };
  Object.defineProperty(b, 'value', { get: () => v, set: x => { v = x || ''; goster(); } }); goster();
  const sec = t => { b.value = t; pop.hidePopover(); b.dispatchEvent(new Event('input', { bubbles: true })); };
  const kaydir = (t, n) => new Date(Date.parse(t) + n * 864e5).toISOString().slice(0, 10);
  const takvim = (gunu, odak) => {
    const ay = gunu.slice(0, 7), ilk = kaydir(ay + '-01', -((new Date(ay + '-01').getUTCDay() + 6) % 7)), git = n => { takvim(O.ayEkle(gunu, n)); pop.querySelector(n < 0 ? '.tkbas .b' : '.tkbas .b:last-child').focus(); };
    const gunler = Array.from({ length: 42 }, (_, i) => kaydir(ilk, i)).filter((t, i, a) => i < 35 || a[35].startsWith(ay));
    pop.replaceChildren(h('div', { class: 'tkbas' }, h('button', { type: 'button', class: 'b s', 'aria-label': 'Önceki ay', onclick: () => git(-1) }, '‹'), h('strong', { 'aria-live': 'polite' }, O.ayYaz(ay)), h('button', { type: 'button', class: 'b s', 'aria-label': 'Sonraki ay', onclick: () => git(1) }, '›')),
      h('div', { class: 'tkgun' }, ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(g => h('span', { 'aria-hidden': 'true' }, g)), gunler.map(t => h('button', { type: 'button', 'data-t': t, disabled: !!max && t > max, tabindex: t === gunu ? 0 : -1, 'aria-label': O.tarihYaz(t), 'aria-pressed': String(t === v), class: [t === v && 'secili', t === V.bugun && 'bugun', !t.startsWith(ay) && 'dis'].filter(Boolean).join(' '), onclick: () => sec(t) }, +t.slice(8)))),
      h('div', { class: 'tkbas' }, dugme('Bugün', () => sec(V.bugun), 's'), bosalir && v && dugme('Temizle', () => sec(''), 's')));
    if (odak) pop.querySelector(`[data-t="${gunu}"]`)?.focus();
  };
  const ac = () => {
    pop = h('div', { class: 'takvim', popover: 'auto', role: 'dialog', 'aria-label': 'Tarih seç', onkeydown: e => {
      const t = e.target.dataset.t, n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], a = { PageUp: -1, PageDown: 1 }[e.key];
      if (!t || !(n || a)) return;
      e.preventDefault(); const y = n ? kaydir(t, n) : O.ayEkle(t, a); takvim(max && y > max ? max : y, true);
    }, ontoggle: e => { if (e.newState === 'closed') { e.target.remove(); removeEventListener('resize', kapat); } } });
    const kapat = () => pop.hidePopover(); addEventListener('resize', kapat);
    (b.closest('dialog') || document.body).append(pop); takvim(v || (max && max < V.bugun ? max : V.bugun)); pop.showPopover();
    const r = b.getBoundingClientRect(), p = pop.getBoundingClientRect(), alt = r.bottom + 4 + p.height <= innerHeight;
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - p.width - 8)) + 'px'; pop.style.top = Math.max(8, alt ? r.bottom + 4 : r.top - p.height - 4) + 'px';
    pop.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  };
  b.addEventListener('pointerdown', () => { acikti = !!pop?.matches(':popover-open'); });
  b.addEventListener('click', () => { if (acikti) acikti = false; else ac(); });
  return b;
}
// Yazarken altında kayıtlı adları gösterir.
function oneriGirdi(liste, oz) {
  let l = [], n = -1;
  const kutu = h('div', { class: 'oneriler', popover: 'manual', role: 'listbox' }), e = h('input', { ...oz, role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false' });
  const kapat = () => { if (kutu.isConnected) kutu.remove(); e.setAttribute('aria-expanded', 'false'); n = -1; };
  const sec = x => { e.value = x; kapat(); e.dispatchEvent(new Event('input', { bubbles: true })); kapat(); };
  const ciz = () => kutu.replaceChildren(...l.map((x, i) => h('div', { role: 'option', 'aria-selected': String(i === n), onpointerdown: ev => { ev.preventDefault(); sec(x); } }, x)));
  e.addEventListener('input', () => {
    const q = O2(e.value); l = q ? liste().filter(x => O2(x).includes(q) && O2(x) !== q).slice(0, 6) : []; n = -1;
    if (!l.length) return kapat();
    ciz(); if (!kutu.isConnected) { document.body.append(kutu); kutu.showPopover(); e.setAttribute('aria-expanded', 'true'); }
    const r = e.getBoundingClientRect(); kutu.style.left = r.left + 'px'; kutu.style.top = r.bottom + 4 + 'px'; kutu.style.width = r.width + 'px';
  });
  e.addEventListener('keydown', ev => {
    if (!kutu.isConnected) return;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); n = (n + (ev.key === 'ArrowDown' ? 1 : l.length - (n < 0 ? 0 : 1))) % l.length; ciz(); }
    else if (ev.key === 'Enter' && n >= 0) { ev.preventDefault(); sec(l[n]); } else if (ev.key === 'Escape') kapat();
  });
  e.addEventListener('blur', kapat); addEventListener('scroll', kapat, { passive: true });
  return e;
}
const paraGir = (ad, k, oz = {}) => girdi(ad, { inputmode: 'decimal', placeholder: '0', value: k ? O.paraAlan(k) : '', ...oz });
const hataVer = m => { throw new Error(m); };
const paraAl = (e, ad) => O.paraOku(e.value) || hataVer(`${ad} okunamadı. Örnek yazım: 10.000 veya 10.000,50`);
const sayiAl = (e, ad) => O.sayiOku(e.value) || hataVer(`${ad} okunamadı. Örnek yazım: 4 veya 4,5`);

const izgara = (...x) => h('div', { class: 'izgara' }, x);
// Kredi kartında kesilen komisyon ve paranın hesaba geçeceği gün. Başka ödeme şeklinde gizlidir.
function kartAlani(yontem) {
  const k = paraGir('komisyon'), g = girdi('gecis', { type: 'date', bosalir: true }), a = [alan('Kesilen komisyon (TL)', k, 'Yoksa boş bırak'), alan('Hesaba geçeceği gün', g, 'Bilmiyorsan boş bırak')], goster = () => a.forEach(x => { x.hidden = yontem.value !== 'Kredi kartı'; });
  yontem.addEventListener('input', goster); goster();
  return { a, al: () => yontem.value !== 'Kredi kartı' ? {} : { komisyon: k.value.trim() && O.paraOku(k.value) !== 0 ? paraAl(k, 'Komisyon') : 0, hesaba_gecis: g.value || null } };
}

// Tarayıcının kendi onay kutusu yerine.
const onayla = (baslik, soz, evet, hayir = 'Vazgeç') => new Promise(bitti => {
  let y = false;
  const d = h('dialog', { class: 'onay', 'aria-label': baslik, onclose: () => { d.remove(); bitti(y); } }, h('h2', null, baslik), h('p', null, soz), h('div', { class: 'alt' }, dugme(hayir, () => d.close()), dugme(evet, () => { y = true; d.close(); }, 'tehlike')));
  document.body.append(d); d.showModal();
});
function pencere(baslik, icerik, kaydet, { dugmeYazi = 'Kaydet', sinif = 'y' } = {}) {
  const hata = h('p', { class: 'hata', role: 'alert' }), no = istekNo(), onay = h('button', { type: 'submit', class: 'b ' + sinif }, dugmeYazi);
  let kirli = false, mesgul = false;
  const kapat = async () => { if (!mesgul && (!kirli || await onayla('Pencere kapansın mı?', 'Yazdıkların kaydedilmedi, silinecek.', 'Kapat', 'Yazmaya dön'))) d.close(); };
  const form = h('form', { novalidate: true, oninput: () => { kirli = true; }, onsubmit: async ev => {
    ev.preventDefault(); ev.stopPropagation(); if (mesgul) return;
    mesgul = onay.disabled = true; hata.textContent = '';
    try { await kaydet(no); mesgul = false; d.close(); }
    catch (e) { hata.textContent = e.message; hata.scrollIntoView({ block: 'nearest' }); if (e.kod === 401) hata.append(' Bu pencereyi kapatınca giriş ekranı açılır.'); }
    finally { mesgul = onay.disabled = false; }
  } }, h('h2', { tabindex: -1 }, baslik), icerik, hata, h('div', { class: 'alt' }, dugme('Vazgeç', kapat), onay));
  const d = h('dialog', { 'aria-label': baslik, oncancel: e => { e.preventDefault(); kapat(); }, onclose: () => { d.remove(); if (hata.textContent.startsWith('Oturum kapalı')) basla(); } }, form);
  document.body.append(d); d.showModal(); // Telefonda klavye kendiliğinden açılıp formu kapatmasın.
  (matchMedia('(pointer:coarse)').matches ? form.querySelector('h2') : form.querySelector('input:not([type=hidden]):not([type=radio]),select'))?.focus();
  return d;
}

// ---- müşteri formu
function musteriFormu(m, bitince) {
  const a = { ad: girdi('ad', { value: m?.ad }), tel: girdi('tel', { type: 'tel', value: m?.telefon }), gun: girdi('gun', { inputmode: 'numeric', value: m?.odeme_gunu }), vergi: girdi('vergi', { value: m?.vergi }), adres: girdi('adres', { value: m?.adres }), not: h('textarea', { class: 'in', name: 'not', value: m?.notlar }) };
  pencere(m ? 'Müşteriyi düzenle' : 'Yeni müşteri', h('div', { class: 'izgara' }, alan('Müşteri adı', a.ad), alan('Telefon', a.tel), alan('Her ayın kaçında öder', a.gun, 'Bilmiyorsan boş bırak'), alan('Vergi dairesi ve numarası', a.vergi, 'Fatura için'), alan('Adres', a.adres, null, 'tam'), alan('Not', a.not, null, 'tam')), async no => {
    const g = a.gun.value.trim();
    if (g && !(/^\d{1,2}$/.test(g) && +g >= 1 && +g <= 31)) hataVer('Ödeme günü 1 ile 31 arasında olmalı.');
    const y = await api(m ? 'musteri/' + m.id : 'musteri', { ad: a.ad.value, telefon: a.tel.value, adres: a.adres.value, vergi: a.vergi.value, notlar: a.not.value, odeme_gunu: g ? +g : null, surum: m?.surum }, { y: m ? 'PUT' : 'POST', no });
    if (bitince) { await yenile(); bitince(y.id); } else { if (!m) location.hash = 'cari/' + y.id; await sonra('Müşteri kaydedildi.'); }
  });
}

// ---- iş formu
function ilkOdeme(m) {
  if (!m?.odeme_gunu) return O.ayEkle(V.bugun, 1);
  const bu = O.ayEkle(V.bugun, 0, m.odeme_gunu);
  return bu > V.bugun ? bu : O.ayEkle(V.bugun, 1, m.odeme_gunu);
}
const musteriSecenek = () => [['', 'Müşteri seç'], ...V.musteriler.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map(m => [m.id, m.ad])];
function isFormu(is, musteriId) {
  const devir = !!is?.devir, kesildi = is?.fatura === 'kesildi', yeni = !is;
  const a = {
    musteri: secim('musteri', [...musteriSecenek(), ['yeni', '+ Yeni müşteri ekle']], is?.musteri_id ?? musteriId ?? ''), ad: girdi('ad', { value: is?.ad, placeholder: 'Örnek: Mutfak dolabı' }),
    birim: secim('birim', O.BIRIMLER.map(b => [b, b === 'mtül' ? 'Metretül' : b === 'adet' ? 'Adet' : 'm²']), is?.birim ?? 'm²'), miktar: girdi('miktar', { inputmode: 'decimal', value: is ? O.sayiYaz(is.miktar).replace(/\./g, '') : '' }), m2: girdi('m2', { inputmode: 'decimal', value: is ? O.sayiYaz(is.m2).replace(/\./g, '') : '' }),
    fiyat: paraGir('fiyat', is && (is.kdv_dahil ? is.toplam : is.net)), fatura: kesildi ? secim('fatura', [['kesildi', 'Kesildi']], 'kesildi', { disabled: true }) : secim('fatura', [['kesilecek', 'Kesilecek'], ['yok', 'Faturasız']], is?.fatura ?? 'kesilecek'),
    kdv: secim('kdv', [['0', 'Hariç, üstüne eklenir'], ['1', 'Dahil, müşteri bu tutarı öder']], String(is?.kdv_dahil ?? 0)), oran: secim('oran', O.KDV_ORANLARI.map(o => [o, '%' + o]), is?.kdv_orani || 20),
    durum: secim('durum', O.DURUMLAR.filter(d => !yeni || d !== 'İptal'), is?.durum ?? 'Onaylandı'), bas: girdi('baslangic', { type: 'date', value: is?.baslangic ?? V.bugun }), teslim: girdi('teslim', { type: 'date', value: is?.teslim, bosalir: true }), kapanis: girdi('kapanis', { type: 'date', value: is?.kapanis ?? V.bugun, max: V.bugun }), not: h('textarea', { class: 'in', name: 'not', value: is?.notlar }),
    kapora: paraGir('kapora'), yontem: secim('yontem', O.YONTEMLER), sayi: secim('sayi', Array.from({ length: 24 }, (_, i) => [i + 1, i ? `${i + 1} taksit` : 'Tek seferde'])), ilk: girdi('ilk', { type: 'date', value: ilkOdeme(musteri(musteriId)) })
  };
  const bilgi = h('div', { class: 'bilgi' }), planKutu = h('div', { class: 'tam' }), planSoz = h('p', { class: 'm' }), m2Alan = alan('Yaklaşık m²', a.m2, 'Fiyat önerisi için'), kdvAlan = [alan('Söylediğin fiyata KDV', a.kdv), alan('KDV oranı', a.oran)];
  const kart = kartAlani(a.yontem), kapanisAlan = alan('İş emri kapanış tarihi', a.kapanis, 'Yapılan işlere bu tarihle yazılır'), kapanisBak = () => { kapanisAlan.hidden = a.durum.value !== 'Teslim edildi'; };
  a.durum.addEventListener('input', kapanisBak); kapanisBak();
  let plan = (is?.taksitler ?? []).map(t => ({ tarih: t.tarih, tutar: t.tutar })), elle = !yeni, ilkElle = false;
  const faturali = () => !devir && a.fatura.value !== 'yok';
  const hesap = () => { const fiyat = O.paraOku(a.fiyat.value); return fiyat ? O.kdvHesapla({ fiyat, oran: +a.oran.value, dahil: a.kdv.value === '1', faturali: faturali() }) : null; };
  const kaporaTarih = () => a.bas.value && a.bas.value < V.bugun ? a.bas.value : V.bugun;
  const planDenge = () => { const t = hesap()?.toplam ?? 0, p = plan.reduce((x, y) => x + (y.tutar || 0), 0), fark = t - p; planSoz.replaceChildren(...(!t ? ['Fiyatı yazınca plan burada çıkar.'] : fark ? [`Plan toplamı ${O.paraYaz(p)}, işin tutarı ${O.paraYaz(t)}. `, dugme('Farkı son satıra ekle', () => { const s = plan.at(-1); if (s && (s.tutar || 0) + fark > 0) s.tutar = (s.tutar || 0) + fark; else if (fark > 0) plan.push({ tarih: a.ilk.value || V.bugun, tutar: fark }); else return bildir('Son satır bu farkı karşılamıyor. Tutarları elle düzelt.'); planCiz(); }, 's')] : [`Plan toplamı ${O.paraYaz(p)}. İşin tutarıyla aynı.`])); };
  const planCiz = () => {
    planKutu.replaceChildren(h('h2', null, 'Ödeme planı'), ...plan.map((t, i) => h('div', { class: 'plan' },
      tarihGirdi('plan', { 'aria-label': `${i + 1}. ödeme tarihi`, value: t.tarih, oninput: e => { t.tarih = e.target.value; elle = true; } }),
      h('input', { class: 'in', inputmode: 'decimal', 'aria-label': `${i + 1}. ödeme tutarı`, value: t.tutar ? O.paraAlan(t.tutar) : '', oninput: e => { t.tutar = O.paraOku(e.target.value); elle = true; planDenge(); } }),
      dugme('Sil', () => { plan.splice(i, 1); elle = true; planCiz(); }, 's'))), planSoz, h('div', { class: 'dugmeler' }, dugme('Satır ekle', () => { plan.push({ tarih: plan.at(-1)?.tarih ? O.ayEkle(plan.at(-1).tarih, 1) : V.bugun, tutar: null }); elle = true; planCiz(); }, 's'), yeni && elle && dugme('Planı yeniden hesapla', () => { elle = false; guncelle(); }, 's')));
    planDenge();
  };
  const guncelle = () => {
    const x = hesap(), f = faturali(); kdvAlan.forEach(k => { k.hidden = !f; }); m2Alan.hidden = a.birim.value === 'm²';
    bilgi.textContent = !x ? 'Fiyatı yazınca müşterinin ödeyeceği toplam burada çıkar.' : f ? `KDV hariç ${O.paraYaz(x.net)}, KDV ${O.paraYaz(x.kdv)}. Müşteri toplam ${O.paraYaz(x.toplam)} öder.` : `Müşteri toplam ${O.paraYaz(x.toplam)} öder.`;
    if (!elle) { const kap = O.paraOku(a.kapora.value) || 0; plan = x && O.tarihGecerli(a.ilk.value) && kap <= x.toplam ? O.planUret({ toplam: x.toplam, kapora: kap, kaporaTarih: kaporaTarih(), sayi: +a.sayi.value, ilkTarih: a.ilk.value }) : []; planCiz(); } else planDenge();
  };
  a.ilk.addEventListener('input', () => { ilkElle = true; });
  let sonMusteri = a.musteri.value;
  a.musteri.addEventListener('change', () => {
    const sec = id => { sonMusteri = String(id); if (yeni && !ilkElle) { a.ilk.value = ilkOdeme(musteri(+id)); guncelle(); } };
    if (a.musteri.value !== 'yeni') return sec(a.musteri.value);
    a.musteri.value = sonMusteri;
    musteriFormu(null, id => { a.musteri.replaceChildren(...secim('x', [...musteriSecenek(), ['yeni', '+ Yeni müşteri ekle']]).children); a.musteri.value = id; sec(id); });
  });
  for (const e of [a.fiyat, a.fatura, a.kdv, a.oran, a.birim, a.kapora, a.sayi, a.ilk, a.bas]) e.addEventListener('input', guncelle);
  if (!yeni) planCiz();
  guncelle();
  pencere(yeni ? 'Yeni iş' : 'İşi düzenle', h('div', { class: 'izgara' }, alan('Müşteri', a.musteri), alan('İşin adı', a.ad),
    !devir && [alan('Ölçü birimi', a.birim), alan('Miktar', a.miktar), m2Alan], alan(devir ? 'Toplam borç (TL)' : 'Anlaşılan toplam fiyat (TL)', a.fiyat), !devir && [alan('Fatura', a.fatura), kdvAlan, h('div', { class: 'tam' }, bilgi), alan('Durum', a.durum), alan('Başlangıç', a.bas), alan('Teslim tarihi', a.teslim, 'Belli değilse boş bırak'), kapanisAlan],
    yeni && [alan('Alınan kapora (TL)', a.kapora, 'Almadıysan boş bırak'), alan('Kapora nasıl alındı', a.yontem), kart.a, alan('Kalan nasıl ödenecek', a.sayi), alan('İlk ödeme tarihi', a.ilk)], planKutu, alan('Not', a.not, null, 'tam')), async no => {
    if (!a.musteri.value) hataVer('Müşteri seç.');
    if (!a.ad.value.trim()) hataVer('İşin adını yaz.');
    const g = { musteri_id: +a.musteri.value, ad: a.ad.value, fiyat: paraAl(a.fiyat, 'Fiyat'), baslangic: a.bas.value, teslim: a.teslim.value || null, notlar: a.not.value, surum: is?.surum };
    if (!devir) { g.birim = a.birim.value; g.miktar = sayiAl(a.miktar, 'Miktar'); g.m2 = g.birim === 'm²' ? g.miktar : sayiAl(a.m2, 'Yaklaşık m²'); g.fatura = a.fatura.value; g.kdv_orani = +a.oran.value; g.kdv_dahil = a.kdv.value === '1'; g.durum = a.durum.value; if (g.durum === 'Teslim edildi') g.kapanis = a.kapanis.value; }
    if (yeni && a.kapora.value.trim() && O.paraOku(a.kapora.value) !== 0) {
      g.kapora = { tutar: paraAl(a.kapora, 'Kapora'), tarih: kaporaTarih(), yontem: a.yontem.value, ...kart.al() };
      if (g.kapora.tutar > hesap().toplam) hataVer('Kapora işin tutarından fazla olamaz.');
      if (g.durum === 'Teklif') hataVer('Teklif durumundaki işe kapora girilmez. Durumu Onaylandı yap.');
    }
    if (plan.some(t => !t.tarih || !t.tutar)) hataVer('Ödeme planında boş veya okunamayan satır var.');
    g.taksitler = plan;
    const y = await api(is ? 'is/' + is.id : 'is', g, { y: is ? 'PUT' : 'POST', no });
    location.hash = 'is/' + y.id; await sonra('İş kaydedildi.');
  });
}

// ---- tahsilat, fatura, iptal
function tahsilatFormu({ musteriId, isId } = {}) {
  const acik = V.isler.filter(i => i.kalan > 0);
  if (!acik.length) return bildir('Kalan borcu olan iş yok.');
  const tek = !!isId;
  if (isId) musteriId = acik.find(i => i.id === isId)?.musteri_id;
  const ms = [...new Set(acik.map(i => i.musteri_id))].map(musteri).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  if (!ms.some(m => m.id === musteriId)) musteriId = H.bekleyen[0].is.musteri_id;
  const m = secim('musteri', ms.map(x => [x.id, x.ad]), musteriId), is = secim('is', []), tutar = paraGir('tutar'), tarih = girdi('tarih', { type: 'date', value: V.bugun, max: V.bugun }), yontem = secim('yontem', O.YONTEMLER), kart = kartAlani(yontem), bilgi = h('div', { class: 'bilgi' }), sonuc = h('p', { class: 'm', 'aria-live': 'polite' }), hazir = h('div', { class: 'dugmeler hazir' });
  const seciliIs = () => acik.find(x => x.id === +is.value);
  const kalanYaz = () => { const i = seciliIs(), k = O.paraOku(tutar.value); sonuc.textContent = !k ? '' : k > i.kalan ? `Kalan borçtan ${O.paraYaz(k - i.kalan)} fazla.` : k === i.kalan ? 'Bu ödemeyle borç biter.' : `Ödemeden sonra ${O.paraYaz(i.kalan - k)} kalır.`; for (const b of hazir.children) b.setAttribute('aria-pressed', String(+b.dataset.k === k)); };
  tutar.addEventListener('input', kalanYaz);
  const isSec = () => { const i = seciliIs(), t = i.taksitler.find(x => x.kalan > 0); tutar.value = O.paraAlan(t?.kalan ?? i.kalan); const yari = Math.round(i.kalan / 200) * 100, sec = [t && t.kalan < i.kalan && ['Sıradaki', t.kalan], yari > 0 && yari < i.kalan && yari !== t?.kalan && ['Yarısı', yari], ['Tamamı', i.kalan]].filter(Boolean); hazir.replaceChildren(...sec.map(([l, k]) => { const b = dugme(`${l} ${O.paraYaz(k)}`, () => { tutar.value = O.paraAlan(k); kalanYaz(); }, 's'); b.dataset.k = k; return b; })); kalanYaz(); bilgi.textContent = (tek ? `${musteri(i.musteri_id).ad}, ${i.ad}. ` : '') + `Bu işin kalan borcu ${O.paraYaz(i.kalan)}.` + (t ? ` Sıradaki ödeme ${O.paraYaz(t.kalan)}, ${gun(t.tarih)}.` : ''); };
  const mSec = () => { is.replaceChildren(...acik.filter(i => i.musteri_id === +m.value).map(i => h('option', { value: i.id }, `${i.ad} (${O.paraYaz(i.kalan)})`))); if (isId && acik.find(i => i.id === isId).musteri_id === +m.value) is.value = isId; else is.value = H.bekleyen.find(b => b.is.musteri_id === +m.value)?.is.id ?? is.value; isSec(); };
  m.addEventListener('input', mSec); is.addEventListener('input', isSec); mSec();
  pencere('Ödeme al', [!tek && izgara(alan('Müşteri', m), alan('Hangi iş', is)), bilgi, alan('Alınan tutar (TL)', tutar), hazir, sonuc, izgara(alan('Tarih', tarih), alan('Nasıl ödendi', yontem), kart.a)], async no => { await api(`is/${is.value}/tahsilat`, { tutar: paraAl(tutar, 'Tutar'), tarih: tarih.value, yontem: yontem.value, ...kart.al() }, { no }); await sonra('Ödeme kaydedildi.'); }, { dugmeYazi: 'Ödemeyi kaydet' });
}
function nedenSor(baslik, aciklama, yol, mesaj, dugmeYazi) {
  const n = girdi('neden');
  pencere(baslik, [h('p', { class: 'bilgi' }, aciklama), alan('Neden', n)], async no => { await api(yol, { neden: n.value }, { no }); await sonra(mesaj); }, { dugmeYazi });
}
const tahsilatIptal = t => nedenSor('Tahsilatı iptal et', `${gun(t.tarih)} tarihli ${O.paraYaz(t.tutar)} tahsilat iptal edilir, borç geri artar. Kayıt silinmez, üstü çizili görünür.`, `tahsilat/${t.id}/iptal`, 'Tahsilat iptal edildi.', 'Tahsilatı iptal et');
function faturaFormu(is) {
  const fno = girdi('no'), t = girdi('tarih', { type: 'date', value: V.bugun, max: V.bugun });
  pencere('Fatura kesildi', [h('p', { class: 'bilgi' }, `${musteri(is.musteri_id).ad}, ${is.ad}: ${O.paraYaz(is.toplam)}. Faturayı kendi programında kestikten sonra numarasını buraya yaz.`), h('div', { class: 'izgara' }, alan('Fatura numarası', fno), alan('Fatura tarihi', t))], async no => { await api(`is/${is.id}/fatura`, { no: fno.value, tarih: t.value }, { no }); await sonra('Fatura işaretlendi.'); });
}
function kapatFormu(is) {
  const t = girdi('kapanis', { type: 'date', value: V.bugun, max: V.bugun });
  pencere('İş emrini kapat', [h('p', { class: 'bilgi' }, `${musteri(is.musteri_id).ad}, ${is.ad}. İş ana ekrandan çıkar, yapılan işlere bu tarihle yazılır.` + (is.kalan ? ` Kalan ${O.paraYaz(is.kalan)} borç, alacaklarında durmaya devam eder.` : '')), alan('Kapanış tarihi', t)], async no => { await api(`is/${is.id}/durum`, { durum: 'Teslim edildi', kapanis: t.value, surum: is.surum }, { no }); await sonra('İş emri kapandı, yapılan işlere yazıldı.'); }, { dugmeYazi: 'İş emrini kapat' });
}
async function durumYaz(is, durum) {
  if (durum === 'Teslim edildi') { ciz(); return kapatFormu(is); }
  if (durum !== 'İptal' || await onayla('İş iptal edilsin mi?', 'Borç listesinden çıkar, kaydı durur.', 'İşi iptal et')) try { await api(`is/${is.id}/durum`, { durum, surum: is.surum }); return await sonra('Durum değişti.'); } catch (e) { bildir(e.message); }
  await yenile().catch(() => {}); ciz();
}

// ---- ekranlar
const satir = (baslik, alt, ...sag) => h('div', { class: 'satir kir' }, h('div', { class: 'gen' }, baslik, h('div', { class: 'm' }, alt)), sag);
const serit = (oran, ince) => h('div', { class: 'serit' + (ince ? ' ince' : ''), 'aria-hidden': 'true' }, h('i', { en: Math.max(0, Math.min(100, oran * 100)) + '%' }));
const bag = (yol, yazi) => h('a', { class: 'lk', href: '#' + yol }, yazi);

function ana() {
  if (!V.isler.length) return h('section', { class: 'p' }, h('h2', { class: 'buyuk' }, 'Kayıtlar henüz boş'), h('p', { class: 'bilgi' }, 'Önce defterdeki açık borçları aktar, sabit giderlerini ve elindeki malzemeyi yaz. Sonra yeni işleri tek tek ekle.'), h('div', { class: 'dugmeler' }, h('a', { class: 'b y', href: '#defter' }, 'Defterden aktar'), h('a', { class: 'b', href: '#gider' }, 'Giderleri yaz'), h('a', { class: 'b', href: '#malzeme' }, 'Malzemeyi yaz'), dugme('Yeni iş', () => isFormu())));
  const sinir = O.tarihGecerli(V.bugun) ? new Date(Date.parse(V.bugun) + 7 * 864e5).toISOString().slice(0, 10) : V.bugun;
  const teslim = V.isler.filter(i => i.gecerli && i.durum !== 'Teslim edildi' && i.teslim && i.teslim <= sinir).sort((a, b) => a.teslim < b.teslim ? -1 : 1);
  const oteki = I.yapilacak(sinir);
  return h('div', { class: 'dizi' }, guncelKart(), I.hedefKart(),
    h('section', { class: 'ozet' }, [['Toplam alacak', H.alacak, H.geciken ? `${O.paraYaz(H.geciken)} gecikti` : 'Geciken yok'], ['Bu ay tahsil edilen', H.ayTahsil, `${H.ayTahsilSayi} tahsilat`], ...I.ozetSayilar()].map(([l, v, s]) => h('div', null, h('span', { class: 'm' }, l), h('strong', null, O.paraYaz(v)), h('span', { class: 'm' }, s)))),
    h('div', { class: 'yanyana' }, h('section', { class: 'p genis' }, h('h2', null, 'Beklenen ödemeler'), H.bekleyen.length ? H.bekleyen.slice(0, 12).map(t => satir(bag('cari/' + t.is.musteri_id, musteri(t.is.musteri_id).ad), `${t.is.ad} · ${gun(t.tarih)}`, rozet(t.durum, TUR[t.durum]), h('span', { class: 'para' }, O.paraYaz(t.kalan)), t.tarih <= V.bugun && hatirlatBag(musteri(t.is.musteri_id), 's'), dugme('Ödeme al', () => tahsilatFormu({ isId: t.is.id }), 's'))) : h('p', { class: 'm' }, 'Beklenen ödeme yok.'), H.bekleyen.length > 12 && h('p', { class: 'm' }, `Toplam ${H.bekleyen.length} ödeme bekleniyor. En yakın 12 tanesi gösteriliyor.`)),
      h('section', { class: 'p dar' }, h('h2', null, 'Yapılacaklar'), H.kesilecek.map(i => satir(h('strong', null, 'Fatura kes: ' + musteri(i.musteri_id).ad), `${i.ad}, ${O.paraYaz(i.toplam)}`, h('a', { class: 'b s', href: '#fatura' }, 'Aç'))), teslim.map(i => satir(h('strong', null, 'Teslim et: ' + i.ad), `${musteri(i.musteri_id).ad}, ${gun(i.teslim)}`, i.teslim < V.bugun && rozet('Gecikti', 'bad'), h('a', { class: 'b s', href: '#is/' + i.id }, 'Aç'))), oteki, !H.kesilecek.length && !teslim.length && !oteki.length && h('p', { class: 'm' }, 'Bekleyen iş yok.'))));
}
const suzgecAc = k => { suzgec = k; if (location.hash === '#is') ciz(); else location.hash = 'is'; };
function guncelKart() {
  const l = V.isler.filter(O.isGuncel).sort((a, b) => (a.teslim || '9') < (b.teslim || '9') ? -1 : (a.teslim || '9') > (b.teslim || '9') ? 1 : a.baslangic < b.baslangic ? -1 : 1), biten = V.isler.filter(O.isYapilan).length;
  return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('h2', null, `Güncel işler (${l.length})`), biten > 0 && dugme(`Yapılan işler (${biten})`, () => suzgecAc('Yapılan'), 's')),
    l.length ? l.map(i => h('div', { class: 'gis' }, h('div', { class: 'gis-ad' }, bag('is/' + i.id, i.ad), ' ', rozet(i.durum, TUR[i.durum]), h('div', { class: 'm' }, bag('cari/' + i.musteri_id, musteri(i.musteri_id).ad), ` · ${O.sayiYaz(i.miktar)} ${i.birim} · `, i.teslim ? [`Teslim ${gun(i.teslim)} `, i.teslim < V.bugun && rozet('Gecikti', 'bad')] : 'Teslim tarihi yok')),
      h('div', { class: 'gis-para' }, h('div', { class: 'uclar' }, h('span', null, `Alınan ${O.paraYaz(i.alinan)}`), h('strong', null, i.kalan ? `Kalan ${O.paraYaz(i.kalan)}` : 'Ödendi')), serit(i.alinan / i.toplam, true)),
      h('div', { class: 'dugmeler' }, i.kalan > 0 && dugme('Ödeme al', () => tahsilatFormu({ isId: i.id }), 's y'), dugme('İş emrini kapat', () => kapatFormu(i), 's')))) : h('p', { class: 'm' }, 'Açık iş emri yok.'));
}
function cariler(id) {
  const m = musteri(id), liste = h('div');
  const bakiye = x => V.isler.filter(i => i.musteri_id === x.id).reduce((a, i) => a + i.kalan, 0);
  const listeCiz = () => { const q = O2(ara), l = V.musteriler.filter(x => O2(x.ad).includes(q) || x.telefon.replace(/\s/g, '').includes(ara.replace(/\s/g, '') || ' ')).map(x => ({ x, b: bakiye(x), g: H.bekleyen.some(t => t.is.musteri_id === x.id && t.tarih < V.bugun) })).sort((a, b) => b.g - a.g || a.x.ad.localeCompare(b.x.ad, 'tr'));
    liste.replaceChildren(...(l.length ? l.map(({ x, b, g }) => h('a', { class: 'cari' + (x.id === m?.id ? ' secili' : ''), href: '#cari/' + x.id }, h('span', null, h('strong', null, x.ad), h('br'), h('span', { class: 'm' }, x.odeme_gunu ? `Her ayın ${x.odeme_gunu}. günü` : 'Ödeme günü yok')), h('span', null, h('strong', null, O.paraYaz(b)), h('br'), g ? rozet('Gecikti', 'bad') : b ? rozet('Borcu var', 'w') : rozet('Borcu yok', 'ok')))) : [h('p', { class: 'm' }, V.musteriler.length ? 'Bu adla müşteri yok.' : 'Henüz müşteri yok.')])); };
  listeCiz();
  return h('div', { class: 'yanyana cariler' }, h('section', { class: 'p dar' }, alan('Müşteri ara', h('input', { class: 'in', type: 'search', value: ara, oninput: e => { ara = e.target.value; listeCiz(); } })), h('div', { class: 'dugmeler' }, dugme('Yeni müşteri', () => musteriFormu()), h('a', { class: 'b', href: '#defter' }, 'Defterden aktar')), liste), m ? cariKart(m) : V.musteriler.length > 0 && h('section', { class: 'p genis' }, h('p', { class: 'm' }, 'Ayrıntıları görmek için bir müşteri seç.')));
}
const O2 = s => s.trim().toLocaleLowerCase('tr');
// 5321234567 → 0532 123 45 67. Başka biçimler yazıldığı gibi kalır.
const telYaz = t => { const r = /^0?(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(t.replace(/[\s()-]/g, '')); return r ? `0${r[1]} ${r[2]} ${r[3]} ${r[4]}` : t; };
const telBag = t => h('a', { class: 'tel', href: 'tel:' + t.replace(/[^\d+]/g, ''), title: 'Ara' }, ikon('telefon'), telYaz(t));
// WhatsApp'ı hazır mesajla açar. Göndermeyi kişi kendisi yapar.
function hatirlatBag(m, sinif = '') {
  const soz = O.hatirlatma(m, V.isler, V.bugun), no = O.waNumara(m.telefon); if (!soz) return null;
  const ic = [ikon('mesaj'), 'Hatırlat'];
  return no ? h('a', { class: 'b ' + sinif, href: `https://wa.me/${no}?text=${encodeURIComponent(soz)}`, target: '_blank', rel: 'noopener noreferrer', title: "WhatsApp'ta hazır mesajla açar" }, ic)
    : h('button', { type: 'button', class: 'b ' + sinif, onclick: () => { bildir(m.telefon ? 'Bu numara okunamadı. Örnek yazım: 0532 123 45 67' : 'Önce müşterinin telefonunu yaz.'); musteriFormu(m); } }, ic);
}
function cariKart(m) {
  const isler = V.isler.filter(i => i.musteri_id === m.id), g = isler.filter(i => i.gecerli), t = f => g.reduce((a, i) => a + f(i), 0), top = t(i => i.toplam), al = t(i => i.alinan);
  const plan = g.flatMap(i => i.taksitler.map(x => ({ ...x, is: i }))).sort((a, b) => a.tarih < b.tarih ? -1 : 1), od = isler.flatMap(i => i.tahsilatlar.map(x => ({ ...x, is: i }))).sort((a, b) => a.tarih < b.tarih ? 1 : -1);
  return h('section', { class: 'p genis' }, h('div', { class: 'bas' }, h('div', null, h('h2', { class: 'buyuk' }, m.ad), h('div', { class: 'm' }, m.telefon && telBag(m.telefon), m.odeme_gunu ? `Her ayın ${m.odeme_gunu}. günü öder` : 'Ödeme günü yok'), [m.adres, m.vergi, m.notlar].filter(Boolean).map(x => h('div', { class: 'm' }, x))), h('div', { class: 'dugmeler' }, dugme('Düzenle', () => musteriFormu(m)), dugme('Yeni iş', () => isFormu(null, m.id)), top > al && hatirlatBag(m), top > al && dugme('Ödeme al', () => tahsilatFormu({ musteriId: m.id }), 'y'))),
    h('div', { class: 'sayilar' }, [['Toplam iş', top], ['Alınan', al], ['Kalan borç', top - al]].map(([l, v]) => h('div', null, h('span', { class: 'm' }, l), h('strong', null, O.paraYaz(v))))), serit(top ? al / top : 0, true),
    h('h2', null, 'İşleri'), isler.length ? isler.map(i => satir(bag('is/' + i.id, i.ad), `${gun(i.baslangic)}${i.devir ? ' · Defterden aktarıldı' : ''}`, rozet(i.durum, TUR[i.durum]), h('span', { class: 'para' }, O.paraYaz(i.toplam)))) : h('p', { class: 'm' }, 'Henüz iş yok.'),
    plan.length > 0 && [h('h2', { class: 'ara' }, 'Ödeme planı'), planListe(plan)], od.length > 0 && [h('h2', { class: 'ara' }, 'Alınan ödemeler'), odemeListe(od)]);
}
const planListe = (p, ad = true) => p.map(t => satir(h('strong', null, gun(t.tarih)), [ad && t.is.ad, t.odenen && t.kalan ? `Kalan ${O.paraYaz(t.kalan)}` : ''].filter(Boolean).join(' · '), rozet(t.durum, TUR[t.durum]), h('span', { class: 'para' }, O.paraYaz(t.tutar))));
const odemeListe = (p, ad = true) => p.map(t => { const s = satir(h('strong', null, gun(t.tarih)), [ad && t.is.ad, t.yontem, t.komisyon && `Komisyon ${O.paraYaz(t.komisyon)}`, t.hesaba_gecis && `Hesaba geçiş ${gun(t.hesaba_gecis)}`, kisiAd(t.giren) + ' girdi', t.iptal_zaman && `${kisiAd(t.iptal_eden)} iptal etti: ${t.iptal_neden}`].filter(Boolean).join(' · '), h('span', { class: 'para' }, O.paraYaz(t.tutar)), t.iptal_zaman ? rozet('İptal') : dugme('İptal et', () => tahsilatIptal(t), 's')); if (t.iptal_zaman) s.classList.add('iptal'); return s; });

function isler(id) {
  const is = V.isler.find(i => i.id === id), S = { Güncel: O.isGuncel, Yapılan: O.isYapilan, 'Borcu kalan': i => i.kalan > 0, Teklif: i => i.durum === 'Teklif', Hepsi: () => true }, l = V.isler.filter(S[suzgec]), yap = suzgec === 'Yapılan';
  if (yap) l.sort((a, b) => a.kapanis < b.kapanis ? 1 : a.kapanis > b.kapanis ? -1 : b.id - a.id);
  const ayBasi = (i, n) => yap && i.kapanis.slice(0, 7) !== l[n - 1]?.kapanis.slice(0, 7) && h('tr', { class: 'ayb' }, h('td', { colspan: 6 }, `${O.ayYaz(i.kapanis.slice(0, 7))} · ${l.filter(x => x.kapanis.startsWith(i.kapanis.slice(0, 7))).length} iş`));
  return h('div', { class: 'dizi' }, is && isKart(is), is && !is.devir && I.isMaliyetKart(is), h('section', { class: 'p' }, h('div', { class: 'bas' }, h('h2', null, 'İş listesi'), h('div', { class: 'dugmeler' }, Object.keys(S).map(k => h('button', { type: 'button', class: 'b s' + (k === suzgec ? ' y' : ''), 'aria-pressed': String(k === suzgec), onclick: () => { suzgec = k; ciz(); } }, `${k} (${V.isler.filter(S[k]).length})`)))),
    l.length ? h('table', { class: 't liste' }, h('thead', null, h('tr', null, ['İş', 'Müşteri', yap ? 'Kapanış tarihi' : 'Durum', 'Ölçü', 'Tutar', 'Kalan borç'].map((x, i) => h('th', { scope: 'col', class: i > 2 && 'r' }, x)))), h('tbody', null, l.map((i, n) => [ayBasi(i, n), h('tr', null, h('th', { scope: 'row' }, bag('is/' + i.id, i.ad)), h('td', null, musteri(i.musteri_id).ad), h('td', { 'data-ad': yap && 'Kapandı' }, yap ? gun(i.kapanis) : rozet(i.durum, TUR[i.durum])), h('td', { class: 'r' }, i.devir ? 'Eski borç' : `${O.sayiYaz(i.miktar)} ${i.birim}`), h('td', { class: 'r', 'data-ad': 'Tutar' }, O.paraYaz(i.toplam)), h('td', { class: 'r', 'data-ad': 'Kalan' }, O.paraYaz(i.kalan)))]))) : h('p', { class: 'm' }, 'Bu listede iş yok.')));
}
function isKart(is) {
  const gecmis = h('div'), sec = secim('durum', is.devir ? ['Teslim edildi', 'İptal'] : O.DURUMLAR, is.durum, { 'aria-label': 'Durum', onchange: e => durumYaz(is, e.target.value) }); sec.style.width = 'auto';
  const olcu = is.devir ? 'Defterden aktarılan borç' : `${O.sayiYaz(is.miktar)} ${is.birim}${is.birim === 'm²' ? '' : `, yaklaşık ${O.sayiYaz(is.m2)} m²`}`;
  return h('section', { class: 'p' }, h('div', { class: 'bas' }, h('div', null, h('h2', { class: 'buyuk' }, is.ad), h('div', { class: 'm' }, bag('cari/' + is.musteri_id, musteri(is.musteri_id).ad), ` · ${olcu} · ${kisiAd(is.giren)} girdi`), h('div', { class: 'm' }, `Başlangıç ${gun(is.baslangic)}${is.teslim ? `, teslim ${gun(is.teslim)}` : ''}${is.kapanis ? `, iş emri ${gun(is.kapanis)} tarihinde kapandı` : ''}`), is.fatura !== 'yok' && h('div', { class: 'm' }, `KDV hariç ${O.paraYaz(is.net)}, KDV %${is.kdv_orani} ${O.paraYaz(is.kdv)}`), h('div', { class: 'm' }, is.fatura === 'kesildi' ? `Fatura ${is.fatura_no}, ${gun(is.fatura_tarihi)}` : is.fatura === 'yok' ? 'Faturasız' : 'Fatura kesilecek'), is.notlar && h('div', { class: 'm' }, 'Not: ' + is.notlar)),
    h('div', { class: 'dugmeler' }, sec, dugme('Düzenle', () => isFormu(is)), is.gecerli && is.fatura === 'kesilecek' && dugme('Fatura kesildi', () => faturaFormu(is)), O.isGuncel(is) && dugme('İş emrini kapat', () => kapatFormu(is)), is.kalan > 0 && dugme('Ödeme al', () => tahsilatFormu({ isId: is.id }), 'y'))),
    h('div', { class: 'sayilar' }, [['Tutar', is.toplam], ['Alınan', is.alinan], ['Kalan borç', is.kalan]].map(([l, v]) => h('div', null, h('span', { class: 'm' }, l), h('strong', null, O.paraYaz(v))))), serit(is.alinan / is.toplam, true),
    h('div', { class: 'yanyana' }, h('div', { class: 'dar' }, h('h2', null, 'Ödeme planı'), planListe(is.taksitler, false)), h('div', { class: 'dar' }, h('h2', null, 'Alınan ödemeler'), is.tahsilatlar.length ? odemeListe(is.tahsilatlar, false) : h('p', { class: 'm' }, 'Henüz ödeme alınmadı.'))),
    h('div', { class: 'dugmeler' }, dugme('Kayıt geçmişi', async e => { e.target.disabled = true; try { const g = await api(`is/${is.id}/gecmis`); gecmis.replaceChildren(...g.map(x => satir(h('strong', null, x.islem), `${new Date(x.zaman).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })} · ${x.kim}`, h('span', { class: 'm' }, gecmisSoz(x.ayrinti))))); } catch (x) { bildir(x.message); e.target.disabled = false; } }, 's')), gecmis);
}
const gecmisSoz = a => a.ad ? `${a.ad}, ${O.paraYaz(a.tutar)}` : a.durum ? `${a.eskiDurum} → ${a.durum}${a.kapanis ? `, ${gun(a.kapanis)}` : ''}` : a.no ? a.no : a.tutar ? O.paraYaz(a.tutar) : a.eskiToplam && a.eskiToplam !== a.toplam ? `${O.paraYaz(a.eskiToplam)} → ${O.paraYaz(a.toplam)}` : a.toplam ? O.paraYaz(a.toplam) : '';

function faturalar() {
  const k = V.isler.filter(i => i.fatura === 'kesildi').sort((a, b) => a.fatura_tarihi < b.fatura_tarihi ? 1 : -1);
  return h('div', { class: 'dizi' }, h('section', { class: 'p' }, h('h2', null, 'Kesilecek faturalar'), H.kesilecek.length ? H.kesilecek.map(i => satir(bag('is/' + i.id, musteri(i.musteri_id).ad), `${i.ad} · ${i.durum} · ${O.paraYaz(i.net)} + ${O.paraYaz(i.kdv)} KDV`, h('span', { class: 'para' }, O.paraYaz(i.toplam)), dugme('Kesildi olarak işaretle', () => faturaFormu(i), 'y'))) : h('p', { class: 'm' }, 'Kesilecek fatura yok.')),
    h('section', { class: 'p' }, h('h2', null, 'Kesilen faturalar'), k.length ? k.map(i => satir(bag('is/' + i.id, i.fatura_no), `${gun(i.fatura_tarihi)} · ${musteri(i.musteri_id).ad} · ${O.paraYaz(i.net)} + ${O.paraYaz(i.kdv)} KDV`, h('span', { class: 'para' }, O.paraYaz(i.toplam)), dugme('Geri al', () => nedenSor('Faturayı geri al', `${i.fatura_no} numaralı fatura burada yeniden "kesilecek" olur. Bu işlem gerçek faturayı iptal etmez.`, `is/${i.id}/fatura-geri`, 'Fatura geri alındı.', 'Geri al'), 's'))) : h('p', { class: 'm' }, 'Henüz kesilen fatura yok.')));
}
const bosSatir = () => ({ musteri: '', is: '', borc: '', tarih: '' });
function defterEkrani() {
  defter ??= { no: istekNo(), satirlar: Array.from({ length: 5 }, bosSatir) };
  const dolu = () => defter.satirlar.filter(s => s.musteri.trim() || s.is.trim() || s.borc.trim() || s.tarih), govde = h('tbody'), toplam = h('span'), hata = h('p', { class: 'hata', role: 'alert' });
  const say = () => { const d = dolu(); toplam.replaceChildren(`${d.length} satır, toplam `, h('strong', null, O.paraYaz(d.reduce((a, s) => a + (O.paraOku(s.borc) || 0), 0)))); };
  const g = (s, k, ad, oz) => { const p = { class: 'in', 'aria-label': ad, placeholder: ad, autocomplete: 'off', value: s[k], oninput: e => { s[k] = e.target.value; say(); }, ...oz }; return h('td', null, k === 'tarih' ? tarihGirdi(k, { 'aria-label': ad, value: s[k], oninput: p.oninput, bosalir: true }) : k === 'musteri' ? oneriGirdi(() => V.musteriler.map(m => m.ad), p) : h('input', p)); };
  const rows = () => { govde.replaceChildren(...defter.satirlar.map((s, i) => h('tr', null, g(s, 'musteri', 'Müşteri'), g(s, 'is', 'Hangi iş'), g(s, 'borc', 'Kalan borç', { inputmode: 'decimal' }), g(s, 'tarih', 'Ödeme tarihi'), h('td', null, dugme('Sil', () => { defter.satirlar.splice(i, 1); if (!defter.satirlar.length) defter.satirlar.push(bosSatir()); rows(); }, 's'))))); say(); };
  rows();
  const kaydet = async e => {
    hata.textContent = '';
    try {
      const d = defter.satirlar.map((s, i) => ({ s, i })).filter(x => dolu().includes(x.s));
      if (!d.length) hataVer('En az bir satır doldur.');
      const satirlar = d.map(({ s, i }) => { const y = `${i + 1}. satır: `; if (!s.musteri.trim()) hataVer(y + 'müşteri adını yaz.'); if (!s.tarih) hataVer(y + 'ödeme tarihini seç.'); return { musteri: s.musteri, is: s.is, borc: O.paraOku(s.borc) || hataVer(y + 'borç okunamadı. Örnek yazım: 10.000'), tarih: s.tarih }; });
      e.target.disabled = true;
      const { sayi } = await api('defter', { satirlar }, { no: defter.no });
      defter = null; location.hash = 'cari'; await sonra(`${sayi} borç aktarıldı.`);
    } catch (x) { hata.textContent = x.message; } finally { e.target.disabled = false; }
  };
  return h('section', { class: 'p' }, h('p', { class: 'bilgi' }, 'Defterdeki açık borçları buraya yaz. Her satır bir borç. Bunlar alacağına eklenir ama bu ayın işi sayılmaz. Adı kayıtlı müşteriler kendiliğinden eşleşir.'),
    h('table', { class: 't defter' }, h('thead', null, h('tr', null, ['Müşteri', 'Hangi iş', 'Kalan borç (TL)', 'Ödeme tarihi', ''].map(x => h('th', { scope: 'col' }, x)))), govde), h('div', { class: 'bas' }, dugme('Satır ekle', () => { defter.satirlar.push(bosSatir()); rows(); }), h('div', { class: 'dugmeler' }, toplam, dugme('Hepsini kaydet', kaydet, 'y'))), hata);
}
function ayarlar() {
  const kisiler = V.kullanicilar.map(k => satir(h('strong', null, k.ad), k.aktif ? 'Girebilir' : 'Girişi kapalı', k.id === V.kisi.id ? rozet('Sen', 'ok') : dugme(k.aktif ? 'Girişini kapat' : 'Girişini aç', async () => { if (k.aktif && !await onayla('Girişi kapatılsın mı?', `${k.ad} artık giremez. Girdiği kayıtlar durur.`, 'Girişini kapat')) return; try { await api(`kullanici/${k.id}/aktif`, { aktif: !k.aktif }); await sonra('Kaydedildi.'); } catch (e) { bildir(e.message); } }, 's')));
  const liste = h('div'), yedekCiz = () => liste.replaceChildren(...(yedekListe?.length ? yedekListe.slice(0, 10).map(y => satir(h('strong', null, new Date(y.zaman).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })), `${Math.ceil(y.boyut / 1024)} KB`, h('a', { class: 'b s', href: '/api/yedek/' + y.ad, download: y.ad }, 'İndir'))) : [h('p', { class: 'm' }, 'Henüz yedek yok.')]));
  const yedekGetir = () => api('yedek').then(y => { yedekListe = y; yedekCiz(); }).catch(e => bildir(e.message));
  yedekCiz(); yedekGetir();
  const yeniKisi = () => { const ad = girdi('ad'), s = girdi('sifre', { type: 'password', autocomplete: 'new-password' }); pencere('Kullanıcı ekle', [alan('Kullanıcı adı', ad), alan('Geçici şifre', s, 'En az 8 karakter. Kişi girdikten sonra kendi şifresini yazar.')], async no => { await api('kullanici', { ad: ad.value, sifre: s.value }, { no }); await sonra('Kullanıcı eklendi.'); }); };
  const sifre = () => { const e = girdi('eski', { type: 'password', autocomplete: 'current-password' }), y = girdi('yeni', { type: 'password', autocomplete: 'new-password' }), t = girdi('tekrar', { type: 'password', autocomplete: 'new-password' }); pencere('Şifremi değiştir', [alan('Şu anki şifren', e), alan('Yeni şifre', y, 'En az 8 karakter'), alan('Yeni şifre, bir daha', t)], async () => { if (y.value !== t.value) hataVer('Yeni şifreler aynı değil.'); await api('sifre', { eski: e.value, yeni: y.value }); bildir('Şifre değişti. Diğer cihazlardaki oturumların kapandı.'); }); };
  return h('div', { class: 'yanyana' }, h('section', { class: 'p dar' }, h('div', { class: 'bas' }, h('h2', null, 'Kullanıcılar'), h('div', { class: 'dugmeler' }, window.AtolyeAndroid?.bildirimDene && dugme('Bildirimi dene', () => window.AtolyeAndroid.bildirimDene(), 's'), window.AtolyeAndroid?.guncellemeBak && dugme('Güncelleme denetle', () => window.AtolyeAndroid.guncellemeBak(), 's'), window.AtolyeAndroid && dugme('Sunucu adresi', () => window.AtolyeAndroid.adresDegistir(), 's'), dugme('Şifremi değiştir', sifre, 's'), dugme('Kullanıcı ekle', yeniKisi, 's'))), kisiler),
    h('section', { class: 'p dar' }, h('div', { class: 'bas' }, h('h2', null, 'Yedekler'), dugme('Şimdi yedek al', async e => { e.target.disabled = true; try { await api('yedek', {}); V.yedekHatasi = null; bildir('Yedek alındı.'); await yedekGetir(); } catch (x) { bildir(x.message); } finally { e.target.disabled = false; } }, 's')), h('p', { class: 'bilgi' }, 'Uygulama açıkken her gün bir yedek alınır. Yedekler bu bilgisayarda durur. Arada bir indirip başka bir yere de koy.'), liste));
}

const I = isletmeKur({ get V() { return V; }, ciz: () => ciz(), h, dugme, rozet, gun, kisiAd, musteri, bildir, api, sonra, yenile, girdi, secim, alan, paraGir, paraAl, sayiAl, hataVer, pencere, nedenSor, satir, bag, izgara, ikon, telBag });
const EKRAN = { alis: ['Alışlar', I.alislar], dis: ['Dış işler', I.disIsler], malzeme: ['Malzeme', I.malzeme], gider: ['Giderler', I.giderler], fiyat: ['Fiyat önerisi', I.fiyat], rapor: ['Raporlar', I.rapor], ana: ['Ana ekran', ana], cari: ['Cariler', cariler], is: ['İşler', isler], fatura: ['Faturalar', faturalar], ayar: ['Ayarlar', ayarlar], defter: ['Defterden aktar', defterEkrani] };
const SIMGE = { ana: 'ev', cari: 'kisiler', is: 'is', alis: 'sepet', dis: 'usta', malzeme: 'kutu', gider: 'cuzdan', fatura: 'fatura', fiyat: 'cetvel', rapor: 'rapor', ayar: 'ayar' };
const cikis = async () => { try { await api('cikis', {}); defter = null; basla(); } catch (e) { bildir(e.message); } };
// Telefonda alttan açılan liste. Seçilince önce kapanır, sonra işi yapar.
function altPencere(baslik, liste, alt) {
  const kapat = () => { if (d.open) d.close(); d.remove(); };
  const d = h('dialog', { class: 'altpencere', 'aria-label': baslik, onclose: kapat, onclick: e => { if (e.target === d) kapat(); } }, h('div', null, h('h2', { tabindex: -1 }, baslik), h('div', { class: 'kutular' }, liste.map(([yazi, simge, yap, oz = {}]) => h('button', { type: 'button', class: oz.sinif, 'aria-current': oz.secili && 'page', onclick: () => { kapat(); yap(); } }, ikon(simge), h('span', null, yazi), oz.rozet > 0 && h('b', null, oz.rozet)))), alt?.(kapat)));
  document.body.append(d); d.showModal(); d.querySelector('h2').focus();
}
const ekleMenu = () => altPencere('Ne ekleyeceksin?', [['Ödeme al', 'para', () => tahsilatFormu()], ['Yeni iş', 'is', () => isFormu()], ['Harcama', 'cuzdan', () => I.ekstraFormu()], ['Malzeme', 'kutu', () => I.urunEkle()], ['Müşteri', 'kisiler', () => musteriFormu()], ['Dışarıya iş', 'usta', () => I.ustaIsiFormu()]]);
const ALTTA = ['ana', 'is', 'cari'];
function altMenu(sec, rz) {
  const diger = Object.keys(SIMGE).filter(k => !ALTTA.includes(k)), sayi = diger.reduce((t, k) => t + (rz[k] > 0 ? rz[k] : 0), 0);
  const bag = k => h('a', { href: '#' + k, class: k === sec && 'secili', 'aria-current': k === sec && 'page' }, ikon(SIMGE[k]), h('span', null, EKRAN[k][0]), rz[k] > 0 && h('b', null, rz[k]));
  const menu = () => altPencere('Menü', diger.map(k => [EKRAN[k][0], SIMGE[k], () => { location.hash = k; }, { rozet: rz[k], secili: k === sec, sinif: k === sec && 'secili' }]), kapat => h('div', { class: 'altkim' }, h('span', null, V.kisi.ad), dugme('Çıkış', () => { kapat(); cikis(); }, 's')));
  return h('nav', { class: 'altmenu', 'aria-label': 'Alt menü' }, bag('ana'), bag('is'), h('button', { type: 'button', class: 'ekle', 'aria-label': 'Ekle', onclick: ekleMenu }, ikon('arti')), bag('cari'), h('button', { type: 'button', class: !ALTTA.includes(sec) && 'secili', onclick: menu }, ikon('menu'), h('span', null, 'Menü'), sayi > 0 && h('b', null, sayi)));
}
function ciz() {
  if (!V) return;
  const [y, id] = location.hash.slice(1).split('/'), ad = EKRAN[y] ? y : 'ana', [baslik, fn] = EKRAN[ad];
  document.title = `${baslik} · Atölye muhasebe`;
  const rz = { ...I.rozetler(), cari: new Set(H.bekleyen.filter(t => t.tarih < V.bugun).map(t => t.is.musteri_id)).size, fatura: H.kesilecek.length }, sec = ad === 'defter' ? 'cari' : ad, menuKay = kok.querySelector('.menu')?.scrollLeft || 0;
  kok.replaceChildren(h('div', { class: 'duzen' }, h('aside', { class: 'yan' }, h('div', { class: 'logo' }, 'Atölye', h('br'), ' muhasebe'), h('nav', { class: 'menu', 'aria-label': 'Bölümler' }, ['ana', 'cari', 'is', 'alis', 'dis', 'malzeme', 'gider', 'fatura', 'fiyat', 'rapor', 'ayar'].map(k => h('a', { href: '#' + k, class: k === sec && 'secili', 'aria-current': k === sec && 'page' }, EKRAN[k][0], rz[k] > 0 && h('span', null, rz[k])))), h('div', { class: 'kim' }, V.kisi.ad, dugme('Çıkış', cikis, 's'))),
    h('main', null, V.yedekHatasi && h('div', { class: 'uyari', role: 'alert' }, 'Bugünün yedeği alınamadı. Ayarlar bölümünden yeniden dene.'), h('header', { class: 'ust' }, h('div', null, h('h1', null, baslik), h('div', { class: 'm' }, new Date(V.bugun + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }))), ['ana', 'is'].includes(ad) && h('div', { class: 'dugmeler' }, dugme('Yeni iş', () => isFormu()), dugme('Ödeme al', () => tahsilatFormu(), 'y'))), fn(+id)), altMenu(sec, rz)));
  kok.querySelector('.menu').scrollLeft = menuKay;
}

function girisEkrani(kurulum) {
  V = null; document.title = 'Giriş · Atölye muhasebe'; window.AtolyeAndroid?.hatirlatmaYenile?.();
  const kod = girdi('kod'), ad = girdi('ad', { autocomplete: 'username' }), s = girdi('sifre', { type: 'password', autocomplete: kurulum ? 'new-password' : 'current-password' }), t = girdi('tekrar', { type: 'password', autocomplete: 'new-password' }), hata = h('p', { class: 'hata', role: 'alert' }), b = h('button', { type: 'submit', class: 'b y' }, kurulum ? 'Hesabı oluştur' : 'Giriş yap');
  kok.replaceChildren(h('div', { class: 'giris' }, h('div', null, h('h1', null, 'Atölye', h('br'), 'muhasebe'), serit(1), h('p', { class: 'tanit' }, 'Cariler, işler, malzeme ve giderler tek yerde.')), h('form', { class: 'p', onsubmit: async e => {
    e.preventDefault(); b.disabled = true; hata.textContent = '';
    try { if (kurulum && s.value !== t.value) hataVer('Şifreler aynı değil.'); await api(kurulum ? 'kurulum' : 'giris', { kod: kod.value, ad: ad.value, sifre: s.value }); await yenile(); ciz(); } catch (x) { hata.textContent = x.message; b.disabled = false; }
  } }, h('h2', null, kurulum ? 'İlk hesabı oluştur' : 'Giriş yap'), kurulum && alan('Kurulum kodu', kod, 'Uygulamayı başlattığın pencerede yazıyor'), alan('Kullanıcı adı', ad), alan('Şifre', s, kurulum && 'En az 8 karakter'), kurulum && alan('Şifre, bir daha', t), hata, b)));
  (kurulum ? kod : ad).focus();
}
async function basla() {
  try { const d = await api('durum'); if (!d.kisi) return girisEkrani(d.kurulum); await yenile(); ciz(); }
  catch (e) { kok.replaceChildren(h('div', { class: 'giris' }, h('form', { class: 'p', onsubmit: x => { x.preventDefault(); basla(); } }, h('p', { class: 'hata' }, e.message), h('button', { class: 'b y' }, 'Yeniden dene')))); }
}
// Telefon uygulamasının geri tuşu: açık takvim veya pencere varsa kapatır ve true döner.
window.geriTusu = () => {
  const t = document.querySelector('.takvim'); if (t) { t.hidePopover(); return true; }
  const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (!d) return false;
  if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
  return true;
};
window.addEventListener('hashchange', () => { ciz(); scrollTo(0, 0); });
window.addEventListener('beforeunload', e => { if (defter?.satirlar.some(s => s.musteri || s.borc)) e.preventDefault(); });
// Sayfaya dönünce diğer kişilerin girdikleri gelir. Açık form veya defter varken dokunulmaz.
document.addEventListener('visibilitychange', async () => { if (document.hidden || !V || document.querySelector('dialog') || location.hash.startsWith('#defter')) return; try { await yenile(); ciz(); } catch (e) { if (e.kod === 401) basla(); } });
basla();
