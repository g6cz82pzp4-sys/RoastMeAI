# 💀 ROAST ME AI

**Dein Selfie. Deine Entscheidung. Dein Untergang.**

Installierbare Comedy-PWA (Mobile-First, optimiert für Android/Samsung Galaxy, DE/EN): Selfie hochladen → eine multimodale KI (Claude) analysiert Pose, Outfit, Mimik und Szene → individueller Roast in vier Härtestufen. Dazu KI-Stimmen, animierte 9:16-Videos, Roast-Karten, Battles, Challenges, Empfehlungssystem und Stripe-Zahlungen.

## Deployment

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/g6cz82pzp4-sys/RoastMeAI)

Schritt-für-Schritt-Anleitung: [docs/DEPLOY.md](docs/DEPLOY.md)

## Schnellstart

```bash
npm install
cp .env.example .env      # Schlüssel eintragen (mind. ANTHROPIC_API_KEY)
npm start                 # http://localhost:3000
npm test                  # End-to-End-Tests der API
```

Voraussetzung: Node.js ≥ 22.13 (nutzt das eingebaute `node:sqlite`, keine nativen Abhängigkeiten). Alternativ: `docker build -t roastme . && docker run -p 3000:3000 --env-file .env -v roastme-data:/app/data roastme`.

## Was ist echt angebunden?

| Funktion | Umsetzung | Benötigt |
|---|---|---|
| Roast-KI (multimodal) | Claude Opus 5.5 über das offizielle Anthropic SDK, strukturierte JSON-Ausgabe, serverseitige Fallbacks bei Ablehnungen | `ANTHROPIC_API_KEY` |
| KI-Sprachausgabe | ElevenLabs TTS (4 Stimmen) + 3 Effektstimmen (Chipmunk, Dämon, Roboter) per Web Audio; ohne Schlüssel: Gerätestimme | `ELEVENLABS_API_KEY` |
| Zahlungen | Stripe Checkout + Kundenportal; Gutschrift **nur** über signierte Webhooks (idempotent) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
| Login | E-Mail/Passwort (bcrypt) + Google Identity Services (ID-Token serverseitig geprüft) | `GOOGLE_CLIENT_ID`, SMTP |
| Videos 9:16 | Im Browser gerendert (Canvas + MediaRecorder, MP4 wo möglich): animierte Karaoke-Untertitel, prozedurale Musik & SFX, KI-Stimme | – |
| Roast-Karten | PNG 1080×1920 im Browser | – |
| Werbung | Google AdSense, nur Gratisnutzer, nur nach Einwilligung | `ADSENSE_*` |

Fehlt ein Schlüssel, ist die Funktion sichtbar deaktiviert – nichts wird simuliert.

### Stripe einrichten
1. Webhook-Endpunkt `https://DEINE-DOMAIN/api/payments/webhook` anlegen mit den Events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`.
2. Signing-Secret als `STRIPE_WEBHOOK_SECRET` setzen. Lokal: `stripe listen --forward-to localhost:3000/api/payments/webhook`.
3. Kundenportal im Stripe-Dashboard aktivieren (für „Abo verwalten“). Zahlarten (Karte, Google Pay, PayPal, Klarna …) im Dashboard freischalten.

Preise sind serverseitig in `server/config.js` festgelegt (0,99 € / 1,99 € / 4,99 € / 6,99 € mtl.).

## Monetarisierung & Guthaben
- 3 Gratis-Text-Roasts pro Tag (Stufen Sanft/Brutal/Endgegner).
- **Premium-Roast** (1 Guthaben): Apokalypse-Stufe, längere Roasts, KI-Stimme.
- **Video-Guthaben**: schaltet das 9:16-Video eines Roasts frei.
- **VIP**: Premium mit Fair Use (50/Tag), 20 Videos/30 Tage, keine Werbung.
- Abgebucht wird erst **nach** erfolgreicher KI-Antwort – abgelehnte/fehlgeschlagene Roasts kosten nichts.

## Datenschutz & Sicherheit (DSGVO)
- Fotos werden nur im Arbeitsspeicher verarbeitet (multer memoryStorage), an die KI geschickt, danach überschrieben und verworfen – nie auf Platte oder in die DB. Ein Test prüft das.
- Karten und Videos entstehen lokal im Browser; das Foto wird dafür nicht erneut hochgeladen.
- Altersprüfung bei Registrierung (Standard 18+), Einwilligung zur KI-Verarbeitung inkl. Drittlandübermittlung, Selbstbestätigung bei jedem Roast.
- Anti-Mobbing: KI lehnt Minderjährige, mehrere Personen, Fremdfotos, NSFW und Notlagen ab; keine Witze über geschützte Merkmale; Battles nur mit Zustimmung beider Seiten; veröffentlicht wird nur Text; Melde-Funktion mit automatischem Ausblenden; Moderationsqueue im Admin.
- Datenexport (Art. 15/20) und vollständige Kontolöschung (Art. 17) im Profil; Zahlungsbelege bleiben anonymisiert (Aufbewahrungspflicht).
- API-Schlüssel nur serverseitig, httpOnly-Session-Cookies (gehasht in der DB), CSRF-Header-Prüfung, Helmet/CSP, Rate-Limits, Widerrufsverzicht bei digitalen Inhalten (§ 356 Abs. 5 BGB) wird erfasst.

⚠️ Die Rechtstexte (`public/js/views/legal.js`) sind **Vorlagen** und müssen vor dem Livegang anwaltlich geprüft und mit euren Daten befüllt werden. Für Anthropic, ElevenLabs, Stripe und den Hoster müssen Auftragsverarbeitungsverträge abgeschlossen werden.

## Adminbereich
Konten aus `ADMIN_EMAILS` werden bei der Registrierung Admin. Unter Profil → Admin: KPIs, Umsatz/KI-Kosten/Roasts/Registrierungen pro Tag, Marge, Token-Verbrauch, Nutzer (Guthaben buchen, sperren, Rollen), Meldungen, Zahlungen, Challenges überschreiben, Audit-Log.

## Struktur
```
server/            Express-API
  config.js        Konfiguration, Produkte & Preise
  db.js            SQLite-Schema & Migrationen
  auth.js          Sessions, CSRF, Rollen
  services/        ai.js (Claude), tts.js, credits.js, challenges.js, mailer.js
  routes/          auth, roasts, battles, payments, community, account, admin
public/            PWA (Vanilla-JS-Module, kein Build-Schritt)
  js/views/        Seiten
  js/video.js      9:16-Video-Generator · js/card.js Roast-Karte · js/sound.js Musik/SFX
  sw.js, manifest.webmanifest, icons/
test/              End-to-End-Tests (KI-API dort per Mock ersetzt)
docs/              Play-Store- und Skalierungs-Leitfaden
```

Weitere Doku: [docs/PLAY_STORE.md](docs/PLAY_STORE.md), [docs/SCALING.md](docs/SCALING.md).
