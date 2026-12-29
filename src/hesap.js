import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Hata, anahtarYap } from './depo.js';

const AYAR = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, SURE = 30 * 864e5;
const ozetle = s => createHash('sha256').update(s).digest('hex');
export function sifrele(sifre) { const tuz = randomBytes(16); return `${tuz.toString('hex')}:${scryptSync(sifre, tuz, 32, AYAR).toString('hex')}`; }
function dogru(sifre, kayit) { const [tuz, oz] = kayit.split(':'); return timingSafeEqual(scryptSync(sifre, Buffer.from(tuz, 'hex'), 32, AYAR), Buffer.from(oz, 'hex')); }
const SAHTE = sifrele(randomBytes(16).toString('hex'));
const sifreAl = s => typeof s === 'string' && s.length >= 8 && s.length <= 200 ? s : (() => { throw new Hata('Şifre en az 8 karakter olmalı.'); })();

export const kullaniciVar = db => !!db.prepare('SELECT 1 FROM kullanici').get();
export function kullaniciEkle(db, g) {
  const ad = typeof g.ad === 'string' ? g.ad.trim().replace(/\s+/g, ' ') : '';
  if (ad.length < 2 || ad.length > 40) throw new Hata('Kullanıcı adı 2 ile 40 karakter arasında olmalı.');
  if (db.prepare('SELECT 1 FROM kullanici WHERE anahtar = ?').get(anahtarYap(ad))) throw new Hata('Bu kullanıcı adı zaten var.', 409);
  return { id: Number(db.prepare('INSERT INTO kullanici (ad, anahtar, sifre, zaman) VALUES (?,?,?,?)').run(ad, anahtarYap(ad), sifrele(sifreAl(g.sifre)), new Date().toISOString()).lastInsertRowid) };
}
export function sifreYaz(db, id, sifre) {
  db.prepare('UPDATE kullanici SET sifre = ? WHERE id = ?').run(sifrele(sifreAl(sifre)), id);
  db.prepare('DELETE FROM oturum WHERE kullanici_id = ?').run(id);
}
export function sifreDegistir(db, kisi, g) {
  if (typeof g.eski !== 'string' || !dogru(g.eski, db.prepare('SELECT sifre FROM kullanici WHERE id = ?').get(kisi.id).sifre)) throw new Hata('Şu anki şifren yanlış.');
  sifreYaz(db, kisi.id, g.yeni);
}
export function aktiflik(db, kisi, id, g) {
  if (id === kisi.id) throw new Hata('Kendi hesabını kapatamazsın.');
  if (!db.prepare('UPDATE kullanici SET aktif = ? WHERE id = ?').run(g.aktif ? 1 : 0, id).changes) throw new Hata('Kullanıcı bulunamadı.', 404);
  if (!g.aktif) db.prepare('DELETE FROM oturum WHERE kullanici_id = ?').run(id);
  return { id };
}

export function oturumAc(db, id) {
  const jeton = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM oturum WHERE bitis < ?').run(Date.now());
  db.prepare('INSERT INTO oturum VALUES (?,?,?)').run(ozetle(jeton), id, Date.now() + SURE);
  return jeton;
}
export const oturumBul = (db, jeton) => jeton ? db.prepare('SELECT k.id, k.ad FROM oturum o JOIN kullanici k ON k.id = o.kullanici_id WHERE o.ozet = ? AND o.bitis > ? AND k.aktif = 1').get(ozetle(jeton), Date.now()) : undefined;
export const oturumKapat = (db, jeton) => { if (jeton) db.prepare('DELETE FROM oturum WHERE ozet = ?').run(ozetle(jeton)); };

// Aynı ada 15 dakikada en çok 8 yanlış deneme.
export function girisYapici() {
  const deneme = new Map();
  return (db, g) => {
    const ad = anahtarYap(String(g.ad ?? '').slice(0, 100)), an = Date.now();
    if (deneme.size > 1000) for (const [k, v] of deneme) if (v.bitis < an) deneme.delete(k);
    let d = deneme.get(ad);
    if (!d || d.bitis < an) d = { sayi: 0, bitis: an + 15 * 60e3 };
    if (d.sayi >= 8) throw new Hata('Çok fazla yanlış deneme yapıldı. 15 dakika sonra yeniden dene.', 429);
    const k = db.prepare('SELECT id, ad, sifre, aktif FROM kullanici WHERE anahtar = ?').get(ad);
    const tamam = dogru(String(g.sifre ?? '').slice(0, 200), k?.sifre ?? SAHTE);
    if (!k || !tamam || !k.aktif) { d.sayi++; deneme.set(ad, d); throw new Hata('Kullanıcı adı veya şifre yanlış.', 401); }
    deneme.delete(ad);
    return { id: k.id, ad: k.ad };
  };
}
