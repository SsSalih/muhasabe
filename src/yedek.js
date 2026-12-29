import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const AD = /^muhasebe-\d{4}-\d{2}-\d{2}(-\d{6})?\.db$/;
export const yedekAdi = ad => AD.test(ad);
export function saglam(yol) {
  let db;
  try { db = new DatabaseSync(yol, { readOnly: true }); return db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok' && !!db.prepare(`SELECT 1 FROM sqlite_master WHERE name = 'is_kaydi'`).get(); }
  catch { return false; } finally { db?.close(); }
}
export function yedekler(klasor) {
  if (!existsSync(klasor)) return [];
  return readdirSync(klasor).filter(yedekAdi).map(ad => { const s = statSync(join(klasor, ad)); return { ad, boyut: s.size, zaman: s.mtime.toISOString() }; }).sort((a, b) => a.zaman < b.zaman ? 1 : -1);
}
// Yedek önce geçici ada yazılır ve denetlenir, sağlamsa asıl adını alır. Günlük yedeklerin son 60'ı tutulur.
export function yedekAl(db, klasor, gun, { elle = false, kopya } = {}) {
  mkdirSync(klasor, { recursive: true });
  const saat = new Date().toISOString().slice(11, 19).replaceAll(':', ''), ad = `muhasebe-${gun}${elle ? '-' + saat : ''}.db`, yol = join(klasor, ad), gecici = yol + '.gecici';
  rmSync(gecici, { force: true });
  db.prepare('VACUUM INTO ?').run(gecici);
  if (!saglam(gecici)) { rmSync(gecici, { force: true }); throw new Error('Yedek denetimden geçmedi.'); }
  renameSync(gecici, yol);
  if (kopya) { mkdirSync(kopya, { recursive: true }); copyFileSync(yol, join(kopya, ad)); if (!saglam(join(kopya, ad))) throw new Error('İkinci yedek kopyası bozuk.'); }
  for (const y of yedekler(klasor).filter(y => /^muhasebe-\d{4}-\d{2}-\d{2}\.db$/.test(y.ad)).slice(60)) rmSync(join(klasor, y.ad));
  return { ad };
}
