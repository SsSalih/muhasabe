import http from 'node:http';
import { createReadStream, existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { islem, veritabaniAc } from './db.js';
import { hatirlatmalar } from '../public/ortak.js';
import * as D from './depo.js';
import * as H from './hesap.js';
import { yedekAdi, yedekAl, yedekler } from './yedek.js';

const KOK = fileURLToPath(new URL('..', import.meta.url));
const DOSYA = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/isletme.js': ['isletme.js', 'text/javascript'], '/ikon.js': ['ikon.js', 'text/javascript'], '/ok.svg': ['ok.svg', 'image/svg+xml'], '/ortak.js': ['ortak.js', 'text/javascript'], '/stil.css': ['stil.css', 'text/css'], '/simge.svg': ['simge.svg', 'image/svg+xml'] };
const { Hata } = D;

export function sunucuKur({ db, yedekKlasoru, yedekKopya, kurulumKodu, guvenliCerez = false }) {
  const giris = H.girisYapici(), durum = { yedekHatasi: null };
  const cerez = (j, sn) => `oturum=${j}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sn}${guvenliCerez ? '; Secure' : ''}`;
  const yedekle = elle => { try { const y = yedekAl(db, yedekKlasoru, D.bugun(), { elle, kopya: yedekKopya }); durum.yedekHatasi = null; return y; } catch (e) { durum.yedekHatasi = e.message; throw e; } };

  // Kayıt değiştiren yollar: [yöntem, desen, işlev(kisi, gövde, id)]
  const YAZ = [
    ['POST', /^\/api\/musteri$/, (k, g) => D.musteriEkle(db, k, g)],
    ['PUT', /^\/api\/musteri\/(\d+)$/, (k, g, id) => D.musteriGuncelle(db, k, id, g)],
    ['POST', /^\/api\/is$/, (k, g) => D.isEkle(db, k, g)],
    ['PUT', /^\/api\/is\/(\d+)$/, (k, g, id) => D.isGuncelle(db, k, id, g)],
    ['POST', /^\/api\/is\/(\d+)\/durum$/, (k, g, id) => D.durumDegistir(db, k, id, g)],
    ['POST', /^\/api\/is\/(\d+)\/tahsilat$/, (k, g, id) => D.tahsilatEkle(db, k, id, g)],
    ['POST', /^\/api\/is\/(\d+)\/fatura$/, (k, g, id) => D.faturaKes(db, k, id, g)],
    ['POST', /^\/api\/is\/(\d+)\/fatura-geri$/, (k, g, id) => D.faturaGeri(db, k, id, g)],
    ['POST', /^\/api\/tahsilat\/(\d+)\/iptal$/, (k, g, id) => D.tahsilatIptal(db, k, id, g)],
    ['POST', /^\/api\/defter$/, (k, g) => D.defterdenAktar(db, k, g)],
    ['POST', /^\/api\/sabit$/, (k, g) => D.sabitEkle(db, k, g)],
    ['PUT', /^\/api\/sabit\/(\d+)$/, (k, g, id) => D.sabitGuncelle(db, k, id, g)],
    ['POST', /^\/api\/sabit\/(\d+)\/ode$/, (k, g, id) => D.sabitOde(db, k, id, g)],
    ['POST', /^\/api\/gider-odeme\/(\d+)\/iptal$/, (k, g, id) => D.giderOdemeIptal(db, k, id, g)],
    ['POST', /^\/api\/ekstra$/, (k, g) => D.ekstraEkle(db, k, g)],
    ['POST', /^\/api\/ekstra\/(\d+)\/ode$/, (k, g, id) => D.ekstraOde(db, k, id, g)],
    ['POST', /^\/api\/ekstra\/(\d+)\/iptal$/, (k, g, id) => D.ekstraIptal(db, k, id, g)],
    ['POST', /^\/api\/hatirlat$/, (k, g) => D.hatirlatYaz(db, k, g)],
    ['POST', /^\/api\/malzeme$/, (k, g) => D.malzemeEkle(db, k, g)],
    ['PUT', /^\/api\/malzeme\/(\d+)$/, (k, g, id) => D.malzemeGuncelle(db, k, id, g)],
    ['POST', /^\/api\/tedarikci$/, (k, g) => D.tedarikciEkle(db, k, g)],
    ['PUT', /^\/api\/tedarikci\/(\d+)$/, (k, g, id) => D.tedarikciGuncelle(db, k, id, g)],
    ['POST', /^\/api\/tedarikci\/(\d+)\/ode$/, (k, g, id) => D.tedarikciOde(db, k, id, g)],
    ['POST', /^\/api\/tedarikci-odeme\/(\d+)\/iptal$/, (k, g, id) => D.tedarikciOdemeIptal(db, k, id, g)],
    ['POST', /^\/api\/malzeme\/(\d+)\/sil$/, (k, g, id) => D.malzemeSil(db, k, id)],
    ['POST', /^\/api\/tedarikci\/(\d+)\/sil$/, (k, g, id) => D.tedarikciSil(db, k, id)],
    ['POST', /^\/api\/usta$/, (k, g) => D.ustaEkle(db, k, g)],
    ['PUT', /^\/api\/usta\/(\d+)$/, (k, g, id) => D.ustaGuncelle(db, k, id, g)],
    ['POST', /^\/api\/usta\/(\d+)\/sil$/, (k, g, id) => D.ustaSil(db, k, id)],
    ['POST', /^\/api\/usta\/(\d+)\/ode$/, (k, g, id) => D.ustaOde(db, k, id, g)],
    ['POST', /^\/api\/usta-isi$/, (k, g) => D.ustaIsiEkle(db, k, g)],
    ['POST', /^\/api\/usta-isi\/(\d+)\/iptal$/, (k, g, id) => D.ustaIsiIptal(db, k, id, g)],
    ['POST', /^\/api\/usta-odeme\/(\d+)\/iptal$/, (k, g, id) => D.ustaOdemeIptal(db, k, id, g)],
    ['POST', /^\/api\/alis$/, (k, g) => D.alisEkle(db, k, g)],
    ['POST', /^\/api\/alis\/(\d+)\/iptal$/, (k, g, id) => D.alisIptal(db, k, id, g)],
    ['POST', /^\/api\/stok-cikis$/, (k, g) => D.cikisEkle(db, k, g)],
    ['POST', /^\/api\/stok-cikis\/(\d+)\/iptal$/, (k, g, id) => D.cikisIptal(db, k, id, g)],
    ['POST', /^\/api\/ayar$/, (k, g) => D.ayarYaz(db, k, g)],
    ['POST', /^\/api\/kullanici$/, (k, g) => H.kullaniciEkle(db, g)],
    ['POST', /^\/api\/kullanici\/(\d+)\/aktif$/, (k, g, id) => H.aktiflik(db, k, id, g)]
  ];

  // Aynı istek numarası ikinci kez gelirse (çift tıklama, kopan bağlantı) kayıt tekrarlanmaz, ilk yanıt döner.
  function birKez(no, kisi, yol, { sifre, ...g }, fn) {
    const ozet = createHash('sha256').update(yol + JSON.stringify(g)).digest('hex');
    if (typeof no !== 'string' || !/^[\w-]{16,64}$/.test(no)) throw new Hata('İstek numarası eksik.');
    return islem(db, () => {
      const eski = db.prepare('SELECT kullanici_id, ozet, yanit FROM istek WHERE no = ?').get(no);
      if (eski) { if (eski.kullanici_id !== kisi.id) throw new Hata('İstek numarası geçersiz.'); if (eski.ozet !== ozet) throw new Hata('Bu form daha önce kaydedilmiş. Pencereyi kapatıp kaydı kontrol et.', 409); return JSON.parse(eski.yanit); }
      const y = fn();
      db.prepare('DELETE FROM istek WHERE zaman < ?').run(Date.now() - 7 * 864e5);
      db.prepare('INSERT INTO istek VALUES (?,?,?,?,?)').run(no, kisi.id, ozet, JSON.stringify(y), Date.now());
      return y;
    });
  }

  async function govde(req) {
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new Hata('İstek biçimi geçersiz.', 415);
    const p = []; let n = 0;
    for await (const c of req) { if ((n += c.length) > 300_000) throw new Hata('İstek çok büyük.', 413); p.push(c); }
    try { const g = JSON.parse(Buffer.concat(p).toString('utf8')); if (g && typeof g === 'object' && !Array.isArray(g)) return g; } catch { /* aşağıda */ }
    throw new Hata('İstek okunamadı.');
  }

  async function isle(req, res) {
    const yol = new URL(req.url, 'http://x').pathname, json = (v, kod = 200, ek = {}) => { res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...ek }); res.end(JSON.stringify(v)); };
    if (!yol.startsWith('/api/')) {
      const d = DOSYA[yol];
      if (!d || req.method !== 'GET') { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': `${d[1]}; charset=utf-8`, 'Cache-Control': 'no-cache' }); res.end(readFileSync(join(KOK, 'public', d[0]))); return;
    }
    const jeton = /(?:^|;\s*)oturum=([\w-]+)/.exec(req.headers.cookie || '')?.[1], kisi = H.oturumBul(db, jeton), okuma = req.method === 'GET';
    if (!okuma && req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') throw new Hata('İstek başka bir siteden geldi.', 403);
    if (yol === '/api/durum' && okuma) return json({ kurulum: !H.kullaniciVar(db), kisi: kisi ?? null });
    if (yol === '/api/kurulum' && req.method === 'POST') {
      const g = await govde(req);
      if (H.kullaniciVar(db)) throw new Hata('Kurulum zaten yapılmış.', 409);
      if (!kurulumKodu || String(g.kod ?? '').trim().toUpperCase() !== kurulumKodu) throw new Hata('Kurulum kodu yanlış.', 403);
      const { id } = H.kullaniciEkle(db, g);
      return json({ ok: true }, 200, { 'Set-Cookie': cerez(H.oturumAc(db, id), 2592000) });
    }
    if (yol === '/api/giris' && req.method === 'POST') { const k = giris(db, await govde(req)); return json({ kisi: k }, 200, { 'Set-Cookie': cerez(H.oturumAc(db, k.id), 2592000) }); }
    if (!kisi) throw new Hata('Oturum kapalı. Yeniden giriş yap.', 401);
    if (okuma) {
      if (yol === '/api/veri') return json({ kisi, ...D.hepsi(db), yedekHatasi: durum.yedekHatasi });
      if (yol === '/api/hatirlatma') return json({ liste: hatirlatmalar(D.hepsi(db)) }); // telefon uygulaması okur
      let m = /^\/api\/is\/(\d+)\/gecmis$/.exec(yol);
      if (m) return json(D.gecmisGetir(db, Number(m[1])));
      if (yol === '/api/yedek') return json(yedekler(yedekKlasoru));
      m = /^\/api\/yedek\/([\w.-]+)$/.exec(yol);
      if (m && yedekAdi(m[1]) && existsSync(join(yedekKlasoru, m[1]))) {
        const f = join(yedekKlasoru, m[1]);
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': statSync(f).size, 'Content-Disposition': `attachment; filename="${m[1]}"`, 'Cache-Control': 'no-store' });
        createReadStream(f).on('error', () => res.destroy()).pipe(res); return;
      }
      throw new Hata('Bulunamadı.', 404);
    }
    const g = await govde(req);
    if (yol === '/api/cikis') { H.oturumKapat(db, jeton); return json({ ok: true }, 200, { 'Set-Cookie': cerez('', 0) }); }
    if (yol === '/api/sifre') { islem(db, () => H.sifreDegistir(db, kisi, g)); return json({ ok: true }, 200, { 'Set-Cookie': cerez(H.oturumAc(db, kisi.id), 2592000) }); }
    if (yol === '/api/yedek') return json(yedekle(true));
    for (const [y, desen, fn] of YAZ) { const m = y === req.method && desen.exec(yol); if (m) return json(birKez(req.headers['x-istek-no'], kisi, req.method + yol, g, () => fn(kisi, g, Number(m[1])))); }
    throw new Hata('Bulunamadı.', 404);
  }

  const sunucu = http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    isle(req, res).catch(e => {
      const bilinen = e instanceof Hata;
      if (!bilinen) console.error(new Date().toISOString(), req.method, req.url, e);
      if (res.headersSent) return res.destroy();
      res.writeHead(bilinen ? e.kod : 500, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ hata: bilinen ? e.message : 'Beklenmeyen bir hata oldu. Kayıt yapılmadı.' }));
    });
  });
  // Günün yedeği yoksa alır. Saatte bir bakılır.
  const gunlukYedek = () => { if (existsSync(join(yedekKlasoru, `muhasebe-${D.bugun()}.db`)) && !durum.yedekHatasi) return; try { yedekle(false); } catch (e) { console.error('Yedek alınamadı:', e.message); } };
  return { sunucu, gunlukYedek };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const veri = resolve(process.env.VERI_KLASORU || join(KOK, 'veri')), port = Number(process.env.PORT || 4100), adres = process.env.HOST || '127.0.0.1';
  const db = veritabaniAc(join(veri, 'muhasebe.db')), kurulumKodu = H.kullaniciVar(db) ? null : randomBytes(4).toString('hex').toUpperCase(), kilit = join(veri, 'calisiyor.pid');
  const { sunucu, gunlukYedek } = sunucuKur({ db, yedekKlasoru: join(veri, 'yedek'), yedekKopya: process.env.YEDEK_KOPYA, kurulumKodu, guvenliCerez: process.env.GUVENLI_CEREZ === '1' });
  sunucu.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${port} numaralı kapı dolu. Uygulama zaten açık olabilir.` : e.message); process.exit(1); });
  sunucu.listen(port, adres, () => {
    writeFileSync(kilit, String(process.pid)); gunlukYedek(); setInterval(gunlukYedek, 36e5);
    console.log(`Atölye muhasebe çalışıyor: http://localhost:${port}`);
    if (kurulumKodu) console.log(`İlk kurulum kodu: ${kurulumKodu}`);
  });
  const kapat = () => { rmSync(kilit, { force: true }); sunucu.close(); sunucu.closeAllConnections(); db.close(); process.exit(0); };
  process.on('SIGINT', kapat); process.on('SIGTERM', kapat);
}
