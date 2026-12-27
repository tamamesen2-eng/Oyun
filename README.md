# The Weeping House: Android

## 1. Sunucu (önce bunu yap)
WebSocket destekleyen bir Node 22 hosting'e (Render, Railway, Fly.io, kendi VPS'in) projeyi yükle.
- Build: `npm install`
- Start: `npm start`
- Tek instance çalıştır (odalar bellekte tutuluyor). `https://ADRES/health` "ok" dönmeli.

## 2. APK (Capacitor)
Gerekenler: Node 22+, Android Studio 2025.2.1+, Android SDK 36.

    npm install
    # macOS/Linux
    SERVER_URL=https://ADRES npm run android:add
    # Windows PowerShell
    $env:SERVER_URL="https://ADRES"; npm run android:add
    npx cap open android

`android:add` yalnızca ilk sefer. Sonraki değişikliklerde aynı SERVER_URL ile `npm run build:app`.
`capacitor.config.json` içindeki `appId` değerini ilk `android:add` öncesi kendine özgü yap.

İmzalı APK: Android Studio > Build > Generate Signed App Bundle or APK > APK > Create new keystore > release.
Çıktı genelde `android/app/release/app-release.apk`. Keystore'u ve şifresini yedekle; kaybedersen güncelleme yayınlayamazsın.
Deneme için: `cd android && ./gradlew assembleDebug` (Windows: `gradlew.bat`).
Google Play APK değil AAB ister (aynı menüden seç).

## 3. Alternatif: PWA / TWA
PWA: telefonda Chrome ile `https://ADRES` aç > menü > Ana ekrana ekle. APK gerekmez.
TWA:

    npm i -g @bubblewrap/cli
    bubblewrap init --manifest=https://ADRES/manifest.webmanifest
    bubblewrap build

Sonra `public/.well-known/assetlinks.json` içine paket adın ve keystore SHA-256 parmak izinle
(`keytool -list -v -keystore android.keystore`) Digital Asset Links kaydını yaz, sunucuyu yeniden yayınla.
Aksi halde uygulamada adres çubuğu görünür.

## Sorun giderme
Hata ayıklama: debug APK'yı USB ile çalıştır, bilgisayarda Chrome `chrome://inspect`.

| Belirti | Çözüm |
|---|---|
| `xhr poll error` / `websocket error` | SERVER_URL doğru ve https mi? `/health` açılıyor mu? Değiştirdiysen `build:app` ve APK'yı yeniden üret. |
| CORS hatası | Sunucuda yeni `server.js` yayında mı? `cors.origin` açık olmalı. |
| `http://192.168...` çalışmıyor | APK https kullanır; test için de HTTPS adres veya tünel (cloudflared) kullan. |
| `io is not defined` / `Failed to resolve module "three"` | `npm install` sonrası `npm run build:app`; `www/vendor` ve `www/three` dolu olmalı. |
| Siyah ekran, `Error creating WebGL context` | Android System WebView ve Chrome'u güncelle, telefonu yeniden başlat. |
| `Context Lost` / düşük FPS | `client.js` içinde pixelRatio 1.25 değerini 1 yap, `Reflector` aynasını kaldır. |
| Ses yok | Oda kur/katıl düğmesine dokun; medya sesini aç. |
| Arka plana alınca oyundan düşme | Odaya yeniden katıl; süren maça geri dönüş henüz yok. |
| İlk bağlantı çok yavaş | Ücretsiz hosting uykuya geçmiş olabilir. |
| Gradle/JDK hatası | Android Studio'nun kendi JDK'sını seç (Settings > Gradle > Gradle JDK). |
