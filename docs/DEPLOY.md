# Deployment auf Render (ca. 15 Minuten)

Kosten: Render „Starter“ (ca. 7 $/Monat) + 1 GB Speicher (ca. 0,25 $/Monat). Der dauerhafte Speicher ist nötig, sonst wäre die Datenbank nach jedem Neustart leer.

## 1. Service anlegen
1. Konto auf https://render.com erstellen (Anmeldung mit GitHub ist am einfachsten).
2. Diesen Link öffnen: **https://render.com/deploy?repo=https://github.com/g6cz82pzp4-sys/RoastMeAI**
3. Render liest `render.yaml` und zeigt die Einstellungen (Frankfurt, Starter, 1 GB Speicher).
4. Werte eintragen – **mindestens**:
   | Variable | Wert |
   |---|---|
   | `ANTHROPIC_API_KEY` | Schlüssel von https://console.anthropic.com |
   | `ADMIN_EMAILS` | deine E-Mail (damit wirst du bei der Registrierung Admin) |
   | `COMPANY_NAME`, `COMPANY_ADDRESS`, `COMPANY_EMAIL`, `COMPANY_REPRESENTATIVE` | fürs Impressum |

   Alles andere (Stripe, ElevenLabs, Google, SMTP) kannst du leer lassen und später unter *Environment* nachtragen. `BASE_URL` leer lassen, solange du keine eigene Domain hast.
5. **Apply** klicken. Nach 2–3 Minuten läuft die App unter `https://roast-me-ai-xxxx.onrender.com`.
6. Öffnen, mit der Admin-E-Mail registrieren → Profil → **Admin** erscheint.

## 2. Stripe (Zahlungen)
1. https://dashboard.stripe.com → *Entwickler → API-Schlüssel* → Geheimschlüssel als `STRIPE_SECRET_KEY` in Render eintragen (zum Testen `sk_test_…`).
2. *Entwickler → Webhooks → Endpunkt hinzufügen*:
   - URL: `https://DEINE-APP-URL/api/payments/webhook`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`
3. Das angezeigte Signing-Secret (`whsec_…`) als `STRIPE_WEBHOOK_SECRET` eintragen.
4. *Einstellungen → Billing → Kundenportal* aktivieren (für „Abo verwalten“).
5. Testkauf mit Karte `4242 4242 4242 4242`, beliebiges Datum/CVC → Guthaben erscheint im Profil.
6. Für echte Zahlungen: Stripe-Konto verifizieren und auf Live-Schlüssel umstellen (neuer Webhook im Live-Modus!).

## 3. Optional
- **KI-Stimmen:** `ELEVENLABS_API_KEY` von https://elevenlabs.io.
- **Google-Login:** Google Cloud Console → *APIs & Dienste → Anmeldedaten → OAuth-Client-ID (Webanwendung)*. Unter „Autorisierte JavaScript-Quellen“ deine App-URL eintragen. Client-ID als `GOOGLE_CLIENT_ID`.
- **E-Mails (Bestätigung, Passwort-Reset):** SMTP-Zugang (z. B. Brevo, Mailjet, Postmark) in `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (Port 587).

Nach jeder Änderung an Variablen startet Render den Service automatisch neu.

## 4. Eigene Domain
1. Render → Service → *Settings → Custom Domains* → Domain hinzufügen, DNS-Eintrag beim Domain-Anbieter setzen. HTTPS kommt automatisch.
2. `BASE_URL=https://deine-domain.de` setzen. **Wichtig:** Danach die App nur noch über diese Domain nutzen (Sicherheitsprüfung vergleicht die Herkunft), und die URLs bei Stripe-Webhook und Google entsprechend anpassen.

## 5. Betrieb
- Jeder Push auf `main` wird automatisch neu deployt (kurze Unterbrechung von wenigen Sekunden wegen des Speichers).
- **Backups:** Render → *Disks* → Snapshots werden täglich automatisch erstellt.
- **Logs:** Render → *Logs* (Präfixe `[ai]`, `[stripe]`, `[tts]`).
- Health-Check: `https://DEINE-APP-URL/api/health`.
