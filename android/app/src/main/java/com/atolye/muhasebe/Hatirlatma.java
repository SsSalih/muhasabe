package com.atolye.muhasebe;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import android.webkit.CookieManager;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.HashSet;
import java.util.Set;

/**
 * Ödeme günü bildirimleri. Liste sunucudan alınıp telefonda saklanır, böylece sunucuya o an ulaşılamasa da bildirim çıkar.
 * Her ödeme bir kez, gününde saat 09.00'da bildirilir. Ödenen kayıt listeden düşer ve bildirimi silinir.
 */
final class Hatirlatma {
    private static final String KANAL = "odeme";
    private static final LocalTime SAAT = LocalTime.of(9, 0);
    private static final int IS = 1, GECIKME_GUNU = 3;

    private Hatirlatma() { }

    private static SharedPreferences kutu(Context c) { return c.getSharedPreferences("hatirlatma", Context.MODE_PRIVATE); }

    static boolean izinVar(Context c) {
        return (Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
                && c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    static boolean bekleyenVar(Context c) { return !"[]".equals(kutu(c).getString("liste", "[]")); }

    /** Birkaç saatte bir listeyi tazeleyen işi ve sıradaki 09.00 alarmını kurar. Tekrar çağrılması zararsızdır. */
    static void kur(Context c) {
        NotificationChannel k = new NotificationChannel(KANAL, "Ödeme günü", NotificationManager.IMPORTANCE_HIGH);
        k.setDescription("Kredi kartı, kira ve diğer ödemelerin günü gelince");
        c.getSystemService(NotificationManager.class).createNotificationChannel(k);
        JobScheduler s = c.getSystemService(JobScheduler.class);
        if (s.getPendingJob(IS) == null)
            s.schedule(new JobInfo.Builder(IS, new ComponentName(c, Yenile.class)).setPeriodic(3 * 60 * 60 * 1000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
        ZonedDateTime simdi = ZonedDateTime.now(), hedef = simdi.with(SAAT);
        if (!hedef.isAfter(simdi)) hedef = simdi.plusDays(1).with(SAAT);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Alarm.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, hedef.toInstant().toEpochMilli(), p);
    }

    /** Listeyi tazeler, sonra günü gelenleri bildirir. Ana iş parçacığında çağrılır, ağ işi arkada yapılır. */
    static void yenile(Context baglam, Runnable bitince) {
        Context c = baglam.getApplicationContext();
        String adres = c.getSharedPreferences("ayar", Context.MODE_PRIVATE).getString("adres", null), cerez = null;
        if (adres != null) try { cerez = CookieManager.getInstance().getCookie(adres); } catch (RuntimeException e) { Log.w("Atolye", "Çerez okunamadı", e); }
        String oturum = cerez;
        new Thread(() -> {
            try {
                if (adres != null) try {
                    String l = oturum == null ? "[]" : getir(adres, oturum);
                    kutu(c).edit().putString("liste", l).apply();
                } catch (IOException | JSONException e) { Log.w("Atolye", "Ödeme listesi alınamadı, son liste kullanılıyor", e); }
                bildir(c);
            } catch (JSONException e) { Log.w("Atolye", "Ödeme listesi okunamadı", e); }
            finally { if (bitince != null) bitince.run(); }
        }).start();
    }

    private static String getir(String adres, String cerez) throws IOException, JSONException {
        HttpURLConnection b = (HttpURLConnection) new URL(adres + "/api/hatirlatma").openConnection();
        try {
            b.setConnectTimeout(4000); b.setReadTimeout(4000); b.setInstanceFollowRedirects(false);
            b.setRequestProperty("Cookie", cerez);
            int kod = b.getResponseCode();
            if (kod == 401) return "[]"; // çıkış yapılmış, bu telefona bildirim gitmez
            if (kod != 200) throw new IOException("Sunucu " + kod);
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] t = new byte[8192];
            int n;
            try (InputStream i = b.getInputStream()) { while ((n = i.read(t)) > 0) { o.write(t, 0, n); if (o.size() > 1 << 20) throw new IOException("Yanıt çok büyük"); } }
            return new JSONObject(o.toString("UTF-8")).getJSONArray("liste").toString();
        } finally { b.disconnect(); }
    }

    private static synchronized void bildir(Context c) throws JSONException {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        JSONArray l = new JSONArray(kutu(c).getString("liste", "[]"));
        Set<String> eski = kutu(c).getStringSet("gosterilen", new HashSet<>()), yeni = new HashSet<>();
        boolean izin = izinVar(c), saatGeldi = !LocalTime.now().isBefore(SAAT);
        LocalDate bugun = LocalDate.now();
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.getJSONObject(i);
            String no = x.getString("no");
            if (eski.contains(no)) { yeni.add(no); continue; }
            LocalDate gun = LocalDate.parse(x.getString("tarih"));
            boolean bugunMu = gun.equals(bugun);
            if (!izin || gun.isAfter(bugun) || gun.isBefore(bugun.minusDays(GECIKME_GUNU)) || (bugunMu && !saatGeldi)) continue;
            goster(c, no, (bugunMu ? "Bugün ödenecek: " : "Ödeme günü geçti: ") + x.getString("ad"), x.getString("tutar") + (bugunMu ? ", son gün bugün" : ", son günü " + gun.getDayOfMonth() + "." + gun.getMonthValue() + "." + gun.getYear()));
            yeni.add(no);
        }
        for (String no : eski) if (!yeni.contains(no)) m.cancel(no, 1);
        kutu(c).edit().putStringSet("gosterilen", yeni).apply();
    }

    static void goster(Context c, String no, String baslik, String yazi) {
        Intent ac = new Intent(c, AnaEkran.class).putExtra("yapilacak", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        c.getSystemService(NotificationManager.class).notify(no, 1, new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.bildirim).setColor(c.getColor(R.color.koyu))
                .setContentTitle(baslik).setContentText(yazi).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(PendingIntent.getActivity(c, 0, ac, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    }

    /** Sabah alarmı. Telefon yeniden başlayınca ve uygulama güncellenince de çalışır. */
    public static class Alarm extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            PendingResult s = goAsync();
            kur(c);
            yenile(c, s::finish);
        }
    }

    public static class Yenile extends JobService {
        @Override public boolean onStartJob(JobParameters p) { yenile(this, () -> jobFinished(p, false)); return true; }
        @Override public boolean onStopJob(JobParameters p) { return false; }
    }
}
