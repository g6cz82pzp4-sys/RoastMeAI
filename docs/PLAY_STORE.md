# Veröffentlichung im Google Play Store (Trusted Web Activity)

Die App ist eine PWA mit Manifest, Service Worker, Maskable-Icon und `/.well-known/assetlinks.json` und lässt sich so als Trusted Web Activity (TWA) verpacken.

## Schritte
1. App unter HTTPS deployen (`BASE_URL` setzen) und mit Lighthouse prüfen („Installable“).
2. Bubblewrap installieren und Projekt erzeugen:
   ```bash
   npm i -g @bubblewrap/cli
   bubblewrap init --manifest https://DEINE-DOMAIN/manifest.webmanifest
   bubblewrap build
   ```
   Paketname z. B. `ai.roastme.app`.
3. SHA-256-Fingerabdruck des Signaturschlüssels (Play App Signing → „App-Signaturschlüssel-Zertifikat“) in `.env` eintragen:
   ```
   ANDROID_PACKAGE_NAME=ai.roastme.app
   ANDROID_SHA256_FINGERPRINTS=AB:CD:...
   ```
   Prüfen: `https://DEINE-DOMAIN/.well-known/assetlinks.json`.
4. `app-release-bundle.aab` in der Play Console hochladen.

## ⚠️ Zahlungen in der Play-Version
Google Play verlangt für digitale Güter in Apps grundsätzlich **Google Play Billing**. Stripe-Zahlungen innerhalb der TWA sind nur zulässig, wenn ihr am Programm „Alternative Abrechnung / User Choice Billing“ (z. B. im EWR) teilnehmt. Optionen:
- Für den EWR: Programm für alternative Abrechnung beantragen und Stripe beibehalten.
- Oder Play Billing über die **Digital Goods API** + Payment Request API in der TWA anbinden und die Käufe serverseitig über die Google Play Developer API verifizieren (Erweiterung von `server/routes/payments.js`).
- Die Web-Version (Browser/PWA) darf Stripe uneingeschränkt nutzen.

## Store-Eintrag
- Altersfreigabe: Fragebogen ehrlich ausfüllen (Humor/derbe Sprache, nutzergenerierte Inhalte mit Moderation, 18+).
- Datensicherheitsformular: Fotos werden verarbeitet, aber nicht gespeichert; Konto-, Zahlungs- und Nutzungsdaten; Löschung in der App möglich (Profil → Konto löschen) – Play verlangt zusätzlich eine Lösch-URL im Web (`https://DEINE-DOMAIN/#/profile`).
- Kennzeichnung KI-generierter Inhalte und Meldefunktion sind in der App vorhanden (Play-Richtlinie für KI-Apps).
- Grafiken: `public/icons/icon-512.png`, `public/icons/og.png` (Feature-Grafik auf 1024×500 zuschneiden), Screenshots aus der App.
