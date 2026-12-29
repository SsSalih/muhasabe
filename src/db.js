import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Her öğe bir sürüm yükseltmesidir. Yayınlanmış bir öğe değiştirilmez, sona yenisi eklenir.
const SURUMLER = [`
CREATE TABLE kullanici (id INTEGER PRIMARY KEY, ad TEXT NOT NULL, anahtar TEXT NOT NULL UNIQUE, sifre TEXT NOT NULL, aktif INTEGER NOT NULL DEFAULT 1, zaman TEXT NOT NULL) STRICT;
CREATE TABLE oturum (ozet TEXT PRIMARY KEY, kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), bitis INTEGER NOT NULL) STRICT;
CREATE TABLE musteri (id INTEGER PRIMARY KEY, ad TEXT NOT NULL, anahtar TEXT NOT NULL UNIQUE, telefon TEXT NOT NULL DEFAULT '', adres TEXT NOT NULL DEFAULT '', vergi TEXT NOT NULL DEFAULT '', odeme_gunu INTEGER CHECK (odeme_gunu BETWEEN 1 AND 31), notlar TEXT NOT NULL DEFAULT '', surum INTEGER NOT NULL DEFAULT 1, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL) STRICT;
CREATE TABLE is_kaydi (id INTEGER PRIMARY KEY, musteri_id INTEGER NOT NULL REFERENCES musteri(id), ad TEXT NOT NULL,
  birim TEXT NOT NULL, miktar REAL NOT NULL, m2 REAL NOT NULL,
  net INTEGER NOT NULL CHECK (net > 0), kdv INTEGER NOT NULL CHECK (kdv >= 0), toplam INTEGER NOT NULL, kdv_orani INTEGER NOT NULL, kdv_dahil INTEGER NOT NULL,
  fatura TEXT NOT NULL CHECK (fatura IN ('yok','kesilecek','kesildi')), fatura_no TEXT UNIQUE, fatura_tarihi TEXT,
  durum TEXT NOT NULL, baslangic TEXT NOT NULL, teslim TEXT, notlar TEXT NOT NULL DEFAULT '', devir INTEGER NOT NULL DEFAULT 0,
  surum INTEGER NOT NULL DEFAULT 1, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, CHECK (toplam = net + kdv)) STRICT;
CREATE TABLE taksit (id INTEGER PRIMARY KEY, is_id INTEGER NOT NULL REFERENCES is_kaydi(id), tarih TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0)) STRICT;
CREATE TABLE tahsilat (id INTEGER PRIMARY KEY, is_id INTEGER NOT NULL REFERENCES is_kaydi(id), tarih TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0), yontem TEXT NOT NULL,
  giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT) STRICT;
CREATE TABLE gecmis (id INTEGER PRIMARY KEY, zaman TEXT NOT NULL, kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), tur TEXT NOT NULL, kayit_id INTEGER NOT NULL, islem TEXT NOT NULL, ayrinti TEXT NOT NULL) STRICT;
CREATE TABLE istek (no TEXT PRIMARY KEY, kullanici_id INTEGER NOT NULL, ozet TEXT NOT NULL, yanit TEXT NOT NULL, zaman INTEGER NOT NULL) STRICT;
CREATE INDEX ix_is_musteri ON is_kaydi(musteri_id);
CREATE INDEX ix_taksit_is ON taksit(is_id);
CREATE INDEX ix_tahsilat_is ON tahsilat(is_id);
CREATE INDEX ix_gecmis_kayit ON gecmis(tur, kayit_id);
CREATE TRIGGER tahsilat_silinmez BEFORE DELETE ON tahsilat BEGIN SELECT RAISE(ABORT, 'Tahsilat silinemez'); END;
CREATE TRIGGER tahsilat_degismez BEFORE UPDATE OF is_id, tarih, tutar, yontem, giren, zaman ON tahsilat BEGIN SELECT RAISE(ABORT, 'Tahsilat degistirilemez'); END;
CREATE TRIGGER gecmis_silinmez BEFORE DELETE ON gecmis BEGIN SELECT RAISE(ABORT, 'Gecmis silinemez'); END;
`, `
ALTER TABLE tahsilat ADD COLUMN komisyon INTEGER NOT NULL DEFAULT 0 CHECK (komisyon >= 0);
ALTER TABLE tahsilat ADD COLUMN hesaba_gecis TEXT;
CREATE TRIGGER tahsilat_kart_degismez BEFORE UPDATE OF komisyon, hesaba_gecis ON tahsilat BEGIN SELECT RAISE(ABORT, 'Tahsilat degistirilemez'); END;
CREATE TABLE sabit_gider (id INTEGER PRIMARY KEY, ad TEXT NOT NULL, siklik TEXT NOT NULL CHECK (siklik IN ('aylik','yillik')), gun INTEGER NOT NULL CHECK (gun BETWEEN 1 AND 31), ay INTEGER CHECK (ay BETWEEN 1 AND 12), baslangic_ay TEXT NOT NULL, bitis_ay TEXT, surum INTEGER NOT NULL DEFAULT 1, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, CHECK ((siklik = 'yillik') = (ay IS NOT NULL))) STRICT;
CREATE TABLE sabit_tutar (gider_id INTEGER NOT NULL REFERENCES sabit_gider(id), ay TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0), PRIMARY KEY (gider_id, ay)) STRICT;
CREATE TABLE gider_odeme (id INTEGER PRIMARY KEY, gider_id INTEGER NOT NULL REFERENCES sabit_gider(id), donem TEXT NOT NULL, tarih TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0), giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT) STRICT;
CREATE UNIQUE INDEX ix_gider_odeme ON gider_odeme(gider_id, donem) WHERE iptal_zaman IS NULL;
CREATE TABLE ekstra_gider (id INTEGER PRIMARY KEY, is_id INTEGER REFERENCES is_kaydi(id), ad TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0), tarih TEXT NOT NULL, son_odeme TEXT, odeme_tarihi TEXT, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT) STRICT;
CREATE TABLE malzeme (id INTEGER PRIMARY KEY, ad TEXT NOT NULL, anahtar TEXT NOT NULL UNIQUE, tur TEXT NOT NULL DEFAULT '', birim TEXT NOT NULL, sinir REAL NOT NULL DEFAULT 0, surum INTEGER NOT NULL DEFAULT 1, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL) STRICT;
CREATE TABLE tedarikci (id INTEGER PRIMARY KEY, ad TEXT NOT NULL, anahtar TEXT NOT NULL UNIQUE, telefon TEXT NOT NULL DEFAULT '', notlar TEXT NOT NULL DEFAULT '', surum INTEGER NOT NULL DEFAULT 1, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL) STRICT;
CREATE TABLE alis (id INTEGER PRIMARY KEY, malzeme_id INTEGER NOT NULL REFERENCES malzeme(id), tedarikci_id INTEGER REFERENCES tedarikci(id), tarih TEXT NOT NULL, miktar REAL NOT NULL CHECK (miktar > 0), net INTEGER NOT NULL CHECK (net > 0), kdv INTEGER NOT NULL, toplam INTEGER NOT NULL, kdv_orani INTEGER NOT NULL, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT, CHECK (toplam = net + kdv)) STRICT;
CREATE TABLE cikis (id INTEGER PRIMARY KEY, malzeme_id INTEGER NOT NULL REFERENCES malzeme(id), is_id INTEGER REFERENCES is_kaydi(id), tarih TEXT NOT NULL, miktar REAL NOT NULL CHECK (miktar > 0), maliyet INTEGER NOT NULL CHECK (maliyet >= 0), aciklama TEXT NOT NULL DEFAULT '', giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT) STRICT;
CREATE TABLE tedarikci_odeme (id INTEGER PRIMARY KEY, tedarikci_id INTEGER NOT NULL REFERENCES tedarikci(id), alis_id INTEGER REFERENCES alis(id), tarih TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0), yontem TEXT NOT NULL, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT) STRICT;
CREATE TABLE ayar (anahtar TEXT PRIMARY KEY, deger REAL NOT NULL) STRICT;
${['gider_odeme', 'ekstra_gider', 'alis', 'cikis', 'tedarikci_odeme'].map(t => `CREATE TRIGGER ${t}_silinmez BEFORE DELETE ON ${t} BEGIN SELECT RAISE(ABORT, 'Kayit silinemez'); END;`).join('\n')}
CREATE INDEX ix_cikis ON cikis(malzeme_id);
CREATE INDEX ix_alis ON alis(malzeme_id);
`, `
ALTER TABLE is_kaydi ADD COLUMN kapanis TEXT;
UPDATE is_kaydi SET kapanis = COALESCE((SELECT date(MAX(g.zaman), '+3 hours') FROM gecmis g WHERE g.tur = 'is' AND g.kayit_id = is_kaydi.id AND g.islem = 'Durum değişti' AND json_extract(g.ayrinti, '$.durum') = 'Teslim edildi'), date(zaman, '+3 hours')) WHERE durum = 'Teslim edildi' AND devir = 0;
ALTER TABLE sabit_gider ADD COLUMN kalem TEXT NOT NULL DEFAULT 'diger';
ALTER TABLE ekstra_gider ADD COLUMN kalem TEXT NOT NULL DEFAULT 'diger';
`, `
ALTER TABLE malzeme ADD COLUMN silindi TEXT;
ALTER TABLE tedarikci ADD COLUMN silindi TEXT;
CREATE TABLE usta (id INTEGER PRIMARY KEY, ad TEXT NOT NULL, anahtar TEXT NOT NULL UNIQUE, meslek TEXT NOT NULL, telefon TEXT NOT NULL DEFAULT '', notlar TEXT NOT NULL DEFAULT '', silindi TEXT, surum INTEGER NOT NULL DEFAULT 1, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL) STRICT;
CREATE TABLE usta_isi (id INTEGER PRIMARY KEY, usta_id INTEGER NOT NULL REFERENCES usta(id), is_id INTEGER REFERENCES is_kaydi(id), ad TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0), tarih TEXT NOT NULL, son_odeme TEXT, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT) STRICT;
CREATE TABLE usta_odeme (id INTEGER PRIMARY KEY, usta_id INTEGER NOT NULL REFERENCES usta(id), usta_isi_id INTEGER REFERENCES usta_isi(id), tarih TEXT NOT NULL, tutar INTEGER NOT NULL CHECK (tutar > 0), yontem TEXT NOT NULL, giren INTEGER NOT NULL REFERENCES kullanici(id), zaman TEXT NOT NULL, iptal_eden INTEGER REFERENCES kullanici(id), iptal_zaman TEXT, iptal_neden TEXT) STRICT;
CREATE TRIGGER usta_isi_silinmez BEFORE DELETE ON usta_isi BEGIN SELECT RAISE(ABORT, 'Kayit silinemez'); END;
CREATE TRIGGER usta_odeme_silinmez BEFORE DELETE ON usta_odeme BEGIN SELECT RAISE(ABORT, 'Kayit silinemez'); END;
CREATE INDEX ix_usta_isi ON usta_isi(usta_id);
CREATE INDEX ix_usta_isi_is ON usta_isi(is_id);
CREATE INDEX ix_usta_odeme ON usta_odeme(usta_id);
`, `
ALTER TABLE alis ADD COLUMN acilis INTEGER NOT NULL DEFAULT 0;
UPDATE alis SET acilis = 1 WHERE tedarikci_id IS NULL;
`, `
ALTER TABLE sabit_gider ADD COLUMN hatirlat INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ekstra_gider ADD COLUMN hatirlat INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usta_isi ADD COLUMN hatirlat INTEGER NOT NULL DEFAULT 0;
`];

export function veritabaniAc(yol) {
  if (yol !== ':memory:') mkdirSync(dirname(yol), { recursive: true });
  const db = new DatabaseSync(yol);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');
  const v = db.prepare('PRAGMA user_version').get().user_version;
  if (v > SURUMLER.length) throw new Error('Bu veritabanı daha yeni bir uygulama sürümüne ait.');
  // Var olan kayıtlar yükseltilmeden önce ayrı bir dosyaya kopyalanır.
  if (v > 0 && v < SURUMLER.length && yol !== ':memory:') {
    const k = join(dirname(yol), 'yedek'); mkdirSync(k, { recursive: true });
    let f = join(k, `surum-${v}-oncesi.db`); if (existsSync(f)) f = join(k, `surum-${v}-oncesi-${Date.now()}.db`);
    db.prepare('VACUUM INTO ?').run(f);
  }
  for (let i = v; i < SURUMLER.length; i++) islem(db, () => db.exec(SURUMLER[i] + `PRAGMA user_version = ${i + 1};`));
  return db;
}

export function islem(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const y = fn(); db.exec('COMMIT'); return y; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
