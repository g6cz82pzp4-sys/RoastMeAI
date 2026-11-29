# Skalierung & Betrieb

## Ausgangslage
- Ein Node-Prozess + SQLite (WAL) trägt problemlos mehrere zehntausend Nutzer/Tag; der Engpass ist die KI-Latenz (Requests laufen asynchron, blockieren den Server nicht).
- Fotos werden nie gespeichert → keine Objekt-Storage-Kosten, kein Datenleck-Risiko für Bilder.

## Nächste Stufe (horizontal skalieren)
1. **PostgreSQL** statt SQLite: Das Schema in `server/db.js` ist ANSI-nah (TEXT/INTEGER/REAL). `db.js` kapselt alle Zugriffe über `one/all/run/tx` – diese vier Funktionen auf `pg` (mit Connection-Pool, `$1`-Platzhaltern) umstellen, `datetime('now')` → `now()`, `INSERT OR IGNORE` → `ON CONFLICT DO NOTHING`.
2. **Rate-Limits** auf Redis-Store umstellen (`rate-limit-redis`), damit sie über mehrere Instanzen gelten.
3. Mehrere Instanzen hinter einem Load-Balancer (Sessions liegen in der DB → zustandslos).
4. Statische Dateien über ein CDN ausliefern.

## Kostenkontrolle KI
- Bilder werden clientseitig auf max. 1280 px verkleinert (weniger Input-Tokens).
- Kosten pro Roast stehen im Admin (Tokens × Preis aus `config.ai.prices`).
- Hebel: `AI_EFFORT=low` für Gratis-Roasts, anderes Modell per `AI_MODEL` (vorher Qualität vergleichen).
- Gratis-Roasts sind auf 3/Tag und Rate-Limits begrenzt; VIP hat Fair-Use-Grenzen.

## Monitoring
- `/api/health` für Health-Checks.
- Logs: `[ai]`, `[stripe]`, `[tts]`-Präfixe. Fehlerrate der KI im Admin unter „KI-Nutzung“ (Status `error`/`refused`/`invalid`).
- Backups: `data/roastme.db` regelmäßig sichern (`sqlite3 roastme.db ".backup backup.db"`).
