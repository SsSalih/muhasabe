package com.atolye.muhasebe;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Build;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.Pattern;

/** Yeni sürümü GitHub'daki sürüm sayfasından bulur, indirir ve Android'in kurulum ekranını açar. */
final class Guncelleme {
    private static final String SAYFA = "https://github.com/SsSalih/muhasabe/releases/";
    private static final Pattern SURUM = Pattern.compile("\\d+\\.\\d+\\.\\d+"), OZET = Pattern.compile("[0-9a-f]{64}");

    interface Ilerleme { void yuzde(int y); }

    final String surum, adres, ozet;
    final long boyut;

    private Guncelleme(String surum, String adres, String ozet, long boyut) { this.surum = surum; this.adres = adres; this.ozet = ozet; this.boyut = boyut; }

    static PackageInfo kurulu(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0); }
        catch (PackageManager.NameNotFoundException e) { throw new IllegalStateException(e); }
    }

    /** Daha yeni sürüm yoksa null döner. Ağ çağrısıdır, ana iş parçacığında çalıştırılmaz. */
    static Guncelleme ara(Context c) throws Exception {
        // Sürüm bilgisi her yayına eklenen küçük dosyadan okunur. GitHub API'sinin saatlik sınırı burada yoktur.
        HttpURLConnection b = ac(SAYFA + "latest/download/surum.json");
        JSONObject j;
        try {
            b.setUseCaches(false);
            if (b.getResponseCode() != 200) throw new IOException("GitHub " + b.getResponseCode());
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] t = new byte[4096];
            int n;
            try (InputStream i = b.getInputStream()) { while ((n = i.read(t)) > 0) { o.write(t, 0, n); if (o.size() > 65536) throw new IOException("Yanıt çok büyük"); } }
            j = new JSONObject(o.toString("UTF-8"));
        } finally { b.disconnect(); }
        String surum = j.getString("surum"), ozet = j.getString("sha256");
        long boyut = j.getLong("boyut");
        if (!SURUM.matcher(surum).matches() || !OZET.matcher(ozet).matches() || boyut <= 0) throw new IOException("Sürüm bilgisi bozuk");
        if (j.getLong("no") <= kurulu(c).versionCode) return null;
        return new Guncelleme(surum, SAYFA + "download/v" + surum + "/atolye-muhasebe.apk", ozet, boyut);
    }

    private static HttpURLConnection ac(String url) throws IOException {
        HttpURLConnection b = (HttpURLConnection) new URL(url).openConnection();
        b.setConnectTimeout(10000); b.setReadTimeout(30000);
        return b;
    }

    /** İnen dosya GitHub'daki özetle birebir aynıysa kurulum ekranını açar. İmza farklıysa Android zaten kurmaz. */
    void indirKur(Context c, Ilerleme ilerleme) throws Exception {
        PackageInstaller p = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams s = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        s.setAppPackageName(c.getPackageName());
        s.setSize(boyut);
        int no = p.createSession(s);
        boolean tamam = false;
        try (PackageInstaller.Session oturum = p.openSession(no)) {
            HttpURLConnection b = ac(adres);
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            try {
                if (b.getResponseCode() != 200) throw new IOException("GitHub " + b.getResponseCode());
                try (InputStream i = b.getInputStream(); OutputStream o = oturum.openWrite("uygulama", 0, boyut)) {
                    byte[] t = new byte[16384];
                    long top = 0;
                    int n, son = -1;
                    while ((n = i.read(t)) > 0) {
                        top += n;
                        if (top > boyut) throw new IOException("Dosya beklenenden büyük");
                        o.write(t, 0, n); d.update(t, 0, n);
                        int y = (int) (top * 100 / boyut);
                        if (y != son) ilerleme.yuzde(son = y);
                    }
                    oturum.fsync(o);
                }
            } finally { b.disconnect(); }
            StringBuilder h = new StringBuilder();
            for (byte x : d.digest()) h.append(String.format(Locale.ROOT, "%02x", x));
            if (!h.toString().equals(ozet)) throw new IOException("İnen dosya bozuk");
            int bayrak = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            oturum.commit(PendingIntent.getBroadcast(c, no, new Intent(c, Sonuc.class), bayrak).getIntentSender());
            tamam = true;
        } finally { if (!tamam) p.abandonSession(no); }
    }

    /** Android'in kurulum yanıtı. Dışarıya kapalıdır, yalnızca sistemden gelir. */
    public static class Sonuc extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            int d = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (d == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent onay = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (onay != null) c.startActivity(onay.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if (d != PackageInstaller.STATUS_SUCCESS && d != PackageInstaller.STATUS_FAILURE_ABORTED) {
                Toast.makeText(c, d == PackageInstaller.STATUS_FAILURE_CONFLICT || d == PackageInstaller.STATUS_FAILURE_INCOMPATIBLE
                        ? "Bu telefondaki uygulama farklı imzalı. Kaldırıp GitHub sayfasından yeniden kur." : "Güncelleme kurulamadı. Yeniden dene.", Toast.LENGTH_LONG).show();
            }
        }
    }
}
