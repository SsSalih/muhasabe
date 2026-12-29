// Kullanım: npm run sifre-sifirla -- "Kullanıcı adı"   (yeni geçici şifreyi ekrana yazar)
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veritabaniAc } from '../src/db.js';
import { anahtarYap } from '../src/depo.js';
import { sifreYaz } from '../src/hesap.js';
const veri = resolve(process.env.VERI_KLASORU || join(fileURLToPath(new URL('..', import.meta.url)), 'veri')), db = veritabaniAc(join(veri, 'muhasebe.db'));
const k = db.prepare('SELECT id, ad FROM kullanici WHERE anahtar = ?').get(anahtarYap(process.argv[2] || ''));
if (!k) { console.error('Kullanıcı bulunamadı. Kayıtlı adlar: ' + db.prepare('SELECT ad FROM kullanici').all().map(x => x.ad).join(', ')); process.exit(1); }
const sifre = randomBytes(6).toString('hex');
sifreYaz(db, k.id, sifre);
console.log(`${k.ad} için geçici şifre: ${sifre}\nGirdikten sonra Ayarlar bölümünden değiştir.`);
