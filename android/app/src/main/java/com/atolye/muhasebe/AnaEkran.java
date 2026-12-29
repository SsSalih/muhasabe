package com.atolye.muhasebe;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.InputType;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Atölye sunucusundaki siteyi açar. Kayıtlar telefonda değil, sunucuda durur. */
public class AnaEkran extends Activity {
    private static final int DOSYA_YAZ = 1, KURMA_IZNI = 2, BILDIRIM_IZNI = 3;
    private static final long DENETIM_ARASI = 60 * 60 * 1000;

    private interface Kaynak { InputStream ac() throws IOException; }

    private SharedPreferences ayar;
    private FrameLayout kok;
    private WebView web;
    private Kaynak bekleyen;
    private boolean hataVar, iniyor;
    private LinearLayout serit;
    private Guncelleme yeni;
    private int kalanDeneme;
    private long sonDenetim = -DENETIM_ARASI;

    @Override
    protected void onCreate(Bundle durum) {
        super.onCreate(durum);
        ayar = getSharedPreferences("ayar", MODE_PRIVATE);
        kok = new FrameLayout(this);
        serit = new LinearLayout(this);
        serit.setGravity(Gravity.CENTER_VERTICAL);
        serit.setBackgroundColor(0xFFFFF1C4);
        serit.setPadding(dp(14), dp(6), dp(8), dp(6));
        serit.setVisibility(View.GONE);
        LinearLayout dis = new LinearLayout(this);
        dis.setOrientation(LinearLayout.VERTICAL);
        dis.setBackgroundColor(getColor(R.color.koyu));
        dis.addView(serit, new LinearLayout.LayoutParams(-1, -2));
        dis.addView(kok, new LinearLayout.LayoutParams(-1, 0, 1));
        // Sayfa durum çubuğunun, alt tuşların ve klavyenin altında kalmasın.
        dis.setOnApplyWindowInsetsListener((v, i) -> {
            v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        setContentView(dis);
        Hatirlatma.kur(this);
        if (adres() == null) adresSor(null); else siteyiAc();
    }

    // Bildirime dokununca ana ekrandaki yapılacaklar görünür. Açık bir form varsa sayfa değişmez.
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (web != null && i.getBooleanExtra("yapilacak", false)) web.evaluateJavascript("document.querySelector('dialog[open]') || (location.hash = 'ana')", null);
    }

    private String adres() { return ayar.getString("adres", null); }

    // ---- sunucu adresi
    /** "sunucu:4100" gibi yazımı da kabul eder. Geçersizse null döner. */
    static String adresDuzelt(String yazi) {
        String s = yazi.trim();
        if (s.isEmpty()) return null;
        if (!s.contains("://")) s = "http://" + s;
        Uri u = Uri.parse(s);
        String sema = u.getScheme() == null ? "" : u.getScheme().toLowerCase(java.util.Locale.ROOT), ad = u.getHost();
        if (!(sema.equals("http") || sema.equals("https")) || ad == null || ad.isEmpty() || u.getUserInfo() != null) return null;
        return sema + "://" + ad.toLowerCase(java.util.Locale.ROOT) + (u.getPort() > 0 ? ":" + u.getPort() : "");
    }

    private int dp(int x) { return Math.round(x * getResources().getDisplayMetrics().density); }

    private TextView yazi(String s, int boy, int renk) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(boy); t.setTextColor(renk); t.setPadding(0, 0, 0, dp(14));
        return t;
    }

    private Button dugme(String s, boolean sari, Runnable is) {
        Button b = new Button(this);
        b.setText(s); b.setAllCaps(false); b.setTextSize(16);
        b.setTextColor(sari ? 0xFF14211F : Color.WHITE);
        b.getBackground().setTint(sari ? 0xFFFFC928 : 0xFF2F5F66);
        b.setOnClickListener(v -> is.run());
        return b;
    }

    private LinearLayout sutun() {
        webKapat();
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        l.setPadding(dp(28), dp(28), dp(28), dp(28));
        kok.removeAllViews();
        kok.addView(l);
        return l;
    }

    private void adresSor(String hata) {
        LinearLayout l = sutun();
        l.addView(yazi("Atölye Muhasebe", 30, Color.WHITE));
        l.addView(yazi("Muhasebe sunucusunun adresini yaz. Bunu bir kez yaparsın.", 16, 0xFFD3E2E1));
        EditText e = new EditText(this);
        e.setHint("Örnek: sunucu-adi:4100"); e.setHintTextColor(0xFF9DB9BC); e.setTextColor(Color.WHITE);
        e.setSingleLine(true); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        if (adres() != null) e.setText(adres());
        l.addView(e);
        TextView h = yazi(hata == null ? "" : hata, 15, 0xFFFFD9A0);
        l.addView(h);
        Button[] b = new Button[1];
        b[0] = dugme("Bağlan", true, () -> {
            String a = adresDuzelt(e.getText().toString());
            if (a == null) { h.setText("Adres okunamadı. Örnek yazım: sunucu-adi:4100"); return; }
            b[0].setEnabled(false); h.setText("Bağlanıyor…");
            new Thread(() -> {
                boolean oldu = sunucuMu(a);
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    if (oldu) { ayar.edit().putString("adres", a).apply(); siteyiAc(); }
                    else { b[0].setEnabled(true); h.setText("Bu adreste muhasebe sunucusu bulunamadı. Tailscale'in açık olduğunu ve adresi kontrol et."); }
                });
            }).start();
        });
        l.addView(b[0]);
        if (adres() != null) l.addView(dugme("Vazgeç", false, this::siteyiAc));
    }

    private static boolean sunucuMu(String a) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(a + "/api/durum").openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(8000); c.setInstanceFollowRedirects(false);
            if (c.getResponseCode() != 200) return false;
            byte[] b = new byte[4096];
            int n = 0, k;
            try (InputStream i = c.getInputStream()) { while (n < b.length && (k = i.read(b, n, b.length - n)) > 0) n += k; }
            return new String(b, 0, n, StandardCharsets.UTF_8).contains("\"kurulum\"");
        } catch (Exception e) { return false; }
        finally { if (c != null) c.disconnect(); }
    }

    private void baglantiHatasi() {
        LinearLayout l = sutun();
        l.addView(yazi("Sunucuya ulaşılamadı", 26, Color.WHITE));
        l.addView(yazi("İnternetin ve Tailscale'in açık olduğunu kontrol et. Sunucu kapalı da olabilir.\n\n" + adres(), 16, 0xFFD3E2E1));
        l.addView(dugme("Yeniden dene", true, this::siteyiAc));
        l.addView(dugme("Adresi değiştir", false, () -> adresSor(null)));
    }

    // ---- site
    private boolean bizim(Uri u) {
        String a = u.toString();
        return a.equals(adres()) || a.startsWith(adres() + "/");
    }

    private void webKapat() {
        if (web == null) return;
        kok.removeView(web); web.destroy(); web = null;
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private void siteyiAc() {
        webKapat();
        kok.removeAllViews();
        hataVar = false;
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.koyu));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Kopru(), "AtolyeAndroid");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            // Yalnızca kendi sitemiz içeride açılır. WhatsApp ve telefon bağlantıları kendi uygulamasına gider.
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (bizim(u)) return false;
                disariAc(u);
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame() || hataVar) return;
                hataVar = true;
                kok.post(AnaEkran.this::baglantiHatasi);
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                kok.post(AnaEkran.this::siteyiAc);
                return true;
            }
        });
        web.setDownloadListener((url, ajan, baslik, tur, boy) -> {
            Uri u = Uri.parse(url);
            if (bizim(u)) kaydet(URLUtil.guessFileName(url, baslik, tur), () -> indir(url));
        });
        kok.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(adres() + "/");
    }

    private void disariAc(Uri u) {
        String s = u.getScheme() == null ? "" : u.getScheme();
        if (!(s.equals("https") || s.equals("http") || s.equals("tel") || s.equals("whatsapp"))) return;
        try { startActivity(new Intent(s.equals("tel") ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u)); }
        catch (Exception e) { bildir("Bunu açacak uygulama bulunamadı."); }
    }

    private void bildir(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    /** Sitenin çağırabildiği işler. Bu sınıf yalnızca kendi sitemize açıktır. */
    private class Kopru {
        @JavascriptInterface public void dosyaKaydet(String ad, String icerik) {
            byte[] b = icerik.getBytes(StandardCharsets.UTF_8);
            runOnUiThread(() -> kaydet(ad, () -> new ByteArrayInputStream(b)));
        }
        @JavascriptInterface public void adresDegistir() { runOnUiThread(() -> adresSor(null)); }
        /** Site kayıtları her yüklediğinde çağrılır, böylece yeni girilen ödeme hemen listeye girer. */
        @JavascriptInterface public void hatirlatmaYenile() { runOnUiThread(() -> Hatirlatma.yenile(AnaEkran.this, () -> runOnUiThread(AnaEkran.this::izinSor))); }
        @JavascriptInterface public void bildirimDene() { runOnUiThread(AnaEkran.this::bildirimDene); }
        @JavascriptInterface public void guncellemeBak() { runOnUiThread(() -> AnaEkran.this.guncellemeBak(true)); }
    }

    // ---- dosya kaydetme: yeri kişi seçer, depolama izni gerekmez
    private void kaydet(String ad, Kaynak k) {
        bekleyen = k;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(ad.endsWith(".csv") ? "text/csv" : "application/octet-stream").putExtra(Intent.EXTRA_TITLE, ad);
        try { startActivityForResult(i, DOSYA_YAZ); } catch (Exception e) { bekleyen = null; bildir("Dosya kaydedilemedi."); }
    }

    private InputStream indir(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(10000); c.setReadTimeout(60000); c.setInstanceFollowRedirects(false);
            String cerez = CookieManager.getInstance().getCookie(url);
            if (cerez != null) c.setRequestProperty("Cookie", cerez);
            if (c.getResponseCode() != 200) throw new IOException("Sunucu " + c.getResponseCode());
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            try (InputStream i = c.getInputStream()) { kopyala(i, o); }
            return new ByteArrayInputStream(o.toByteArray());
        } finally { c.disconnect(); }
    }

    private static void kopyala(InputStream i, OutputStream o) throws IOException {
        byte[] b = new byte[16384];
        int n;
        while ((n = i.read(b)) > 0) o.write(b, 0, n);
    }

    @Override
    protected void onActivityResult(int istek, int sonuc, Intent veri) {
        super.onActivityResult(istek, sonuc, veri);
        if (istek == KURMA_IZNI) { if (getPackageManager().canRequestPackageInstalls()) guncelle(); return; }
        Kaynak k = bekleyen;
        bekleyen = null;
        if (istek != DOSYA_YAZ || sonuc != RESULT_OK || veri == null || veri.getData() == null || k == null) return;
        Uri hedef = veri.getData();
        new Thread(() -> {
            String m;
            try (InputStream i = k.ac(); OutputStream o = getContentResolver().openOutputStream(hedef)) {
                if (o == null) throw new IOException();
                kopyala(i, o);
                m = "Dosya kaydedildi.";
            } catch (Exception e) { m = "Dosya kaydedilemedi. Yeniden dene."; }
            String soz = m;
            runOnUiThread(() -> bildir(soz));
        }).start();
    }

    // ---- güncelleme
    @Override protected void onResume() {
        super.onResume();
        if (SystemClock.elapsedRealtime() - sonDenetim >= DENETIM_ARASI) { kalanDeneme = 5; guncellemeBak(false); }
    }

    private void guncellemeBak(boolean elle) {
        if (iniyor) return;
        sonDenetim = SystemClock.elapsedRealtime();
        new Thread(() -> {
            Guncelleme g = null;
            boolean hata = false;
            try { g = Guncelleme.ara(this); } catch (Exception e) { hata = true; Log.w("Atolye", "Güncelleme denetlenemedi", e); }
            Guncelleme bulunan = g;
            boolean olmadi = hata;
            runOnUiThread(() -> {
                if (isDestroyed() || iniyor) return;
                // İnternet henüz bağlanmamış olabilir, yarım dakika sonra yeniden bakılır.
                if (olmadi && !elle && kalanDeneme-- > 0) kok.postDelayed(() -> { if (!isDestroyed()) guncellemeBak(false); }, 30000);
                if (bulunan != null) { yeni = bulunan; seritYaz("Güncelleme mevcut: " + yeni.surum, "Güncelle"); }
                else if (elle) bildir(olmadi ? "Güncelleme denetlenemedi. İnternetini kontrol et." : "Uygulama güncel: " + Guncelleme.kurulu(this).versionName);
            });
        }).start();
    }

    private void seritYaz(String soz, String dugme) {
        serit.removeAllViews();
        TextView t = yazi(soz, 16, 0xFF14211F);
        t.setPadding(0, dp(8), dp(8), dp(8));
        serit.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
        if (dugme != null) {
            serit.addView(dugme(dugme, true, this::guncelle));
            Button k = dugme("Sonra", false, () -> serit.setVisibility(View.GONE));
            serit.addView(k);
        }
        serit.setVisibility(View.VISIBLE);
    }

    private void guncelle() {
        if (yeni == null || iniyor) return;
        if (!getPackageManager().canRequestPackageInstalls()) {
            bildir("Bir kez izin ver, sonra geri dön: bu kaynaktan yüklemeye izin ver.");
            try { startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())), KURMA_IZNI); }
            catch (Exception e) { bildir("İzin ekranı açılamadı. Telefon ayarlarından bilinmeyen uygulama yüklemeye izin ver."); }
            return;
        }
        iniyor = true;
        Guncelleme g = yeni;
        seritYaz("İndiriliyor…", null);
        new Thread(() -> {
            boolean oldu = false;
            try { g.indirKur(getApplicationContext(), y -> runOnUiThread(() -> { if (iniyor) seritYaz("İndiriliyor… %" + y, null); })); oldu = true; } catch (Exception e) { Log.w("Atolye", "Güncelleme indirilemedi", e); }
            boolean tamam = oldu;
            runOnUiThread(() -> {
                iniyor = false;
                // Kurulum ekranında vazgeçilirse düğme yerinde kalsın.
                seritYaz(tamam ? "Güncelleme indi: " + g.surum : "İndirilemedi. İnternetini kontrol et.", tamam ? "Kur" : "Yeniden dene");
            });
        }).start();
    }

    // ---- ödeme bildirimleri
    /** İzin, ilk hatırlatmalı ödeme girilince bir kez istenir. */
    private void izinSor() {
        if (Build.VERSION.SDK_INT < 33 || isDestroyed() || Hatirlatma.izinVar(this) || !Hatirlatma.bekleyenVar(this) || ayar.getBoolean("izinSoruldu", false)) return;
        ayar.edit().putBoolean("izinSoruldu", true).apply();
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, BILDIRIM_IZNI);
    }

    private void bildirimDene() {
        if (Hatirlatma.izinVar(this)) { Hatirlatma.goster(this, "deneme", "Bildirimler açık", "Ödemelerin günü gelince buradan haber verilecek."); return; }
        bildir("Bildirimlere izin ver, sonra yeniden dene.");
        startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    @Override public void onRequestPermissionsResult(int istek, String[] izinler, int[] sonuclar) {
        super.onRequestPermissionsResult(istek, izinler, sonuclar);
        if (istek != BILDIRIM_IZNI) return;
        if (Hatirlatma.izinVar(this)) Hatirlatma.yenile(this, null); else bildir("Ödeme bildirimi gelmeyecek. Ayarlar'daki Bildirimi dene ile açabilirsin.");
    }

    // ---- telefon davranışı
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        // Açık pencere varsa önce onu site kapatır.
        web.evaluateJavascript("!!(window.geriTusu && window.geriTusu())", y -> {
            if ("true".equals(y)) return;
            if (web != null && web.canGoBack()) web.goBack(); else moveTaskToBack(true);
        });
    }

    @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }

    @Override protected void onDestroy() { webKapat(); super.onDestroy(); }
}
