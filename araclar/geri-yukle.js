// Kullanım: npm run geri-yukle -- veri/yedek/muhasebe-2026-12-29.db   (önce uygulamayı kapat)
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veritabaniAc } from '../src/db.js';
import { bugun } from '../src/depo.js';
import { saglam, yedekAl } from '../src/yedek.js';
const bitir = m => { console.error(m); process.exit(1); };
const veri = resolve(process.env.VERI_KLASORU || join(fileURLToPath(new URL('..', import.meta.url)), 'veri')), asil = join(veri, 'muhasebe.db'), kilit = join(veri, 'calisiyor.pid'), kaynak = resolve(process.argv[2] || '');
if (!process.argv[2] || !existsSync(kaynak)) bitir('Yedek dosyası bulunamadı.');
if (existsSync(kilit)) { let acik = false; try { process.kill(Number(readFileSync(kilit, 'utf8')), 0); acik = true; } catch { /* kapalı */ } if (acik) bitir('Uygulama açık. Önce kapat, sonra yeniden dene.'); }
if (!saglam(kaynak)) bitir('Bu dosya sağlam bir muhasebe yedeği değil. Hiçbir şey değiştirilmedi.');
const gecici = asil + '.yeni'; copyFileSync(kaynak, gecici);
if (existsSync(asil)) { const db = veritabaniAc(asil); console.log('Şu anki kayıtlar önce yedeklendi: ' + yedekAl(db, join(veri, 'yedek'), bugun(), { elle: true }).ad); db.close(); }
for (const ek of ['-wal', '-shm']) rmSync(asil + ek, { force: true });
renameSync(gecici, asil);
veritabaniAc(asil).close();
console.log('Yedek geri yüklendi.');
