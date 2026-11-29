// Rechtstexte – VORLAGEN. Vor dem Livegang von einer Anwältin / einem Anwalt prüfen lassen!
import { state, esc } from '../core.js';
import { getLang } from '../i18n.js';

function c() {
  const k = state.config?.company || {};
  return { name: esc(k.name), address: esc(k.address), email: esc(k.email), rep: esc(k.representative), vat: esc(k.vatId) };
}

const pages = {
  imprint: () => {
    const k = c();
    return `<h2>Impressum</h2>
      <p>Angaben gemäß § 5 DDG</p>
      <p><b>${k.name}</b><br>${k.address}</p>
      <p>Vertreten durch: ${k.rep}</p>
      <p>E-Mail: <a href="mailto:${k.email}">${k.email}</a></p>
      ${k.vat ? `<p>USt-IdNr.: ${k.vat}</p>` : ''}
      <h3>Verbraucherstreitbeilegung</h3>
      <p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
      <h3>Hinweis zu KI-Inhalten</h3>
      <p>Die Roasts werden automatisiert durch künstliche Intelligenz erzeugt (Art. 50 KI-VO). Sie sind reine Comedy und keine Tatsachenbehauptungen.</p>`;
  },
  privacy: () => {
    const k = c();
    return `<h2>Datenschutzerklärung</h2>
      <h3>1. Verantwortlicher</h3><p>${k.name}, ${k.address}, ${k.email}</p>
      <h3>2. Grundsatz: Deine Fotos werden nicht gespeichert</h3>
      <p>Selfies werden ausschließlich im Arbeitsspeicher unseres Servers verarbeitet, an den KI-Dienstleister zur Erstellung des Roasts übermittelt und unmittelbar nach der Verarbeitung verworfen. Wir schreiben Fotos weder auf Festplatten noch in Datenbanken. Für Roast-Karten und Videos verbleibt das Foto auf deinem Gerät; diese werden lokal in deinem Browser erzeugt.</p>
      <h3>3. Verarbeitete Daten & Zwecke</h3>
      <ul>
        <li><b>Konto:</b> E-Mail, Spitzname, Geburtsdatum (Altersprüfung), Passwort-Hash bzw. Google-ID, Spracheinstellung – zur Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO).</li>
        <li><b>Roasts:</b> der erzeugte Text, Stufe, Burn-Score, Zeitpunkt – zur Anzeige deines Verlaufs (Art. 6 Abs. 1 lit. b DSGVO). Du kannst jeden Roast jederzeit löschen.</li>
        <li><b>Fotos:</b> nur flüchtige Verarbeitung auf Grundlage deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Biometrische Merkmale werden nicht zur Identifizierung ausgewertet.</li>
        <li><b>Zahlungen:</b> Produkt, Betrag, Zeitpunkt; Zahlungsdaten verarbeitet ausschließlich Stripe. Aufbewahrung gemäß § 147 AO / § 257 HGB (Art. 6 Abs. 1 lit. c DSGVO); nach Kontolöschung ohne Personenbezug.</li>
        <li><b>Sicherheit:</b> Session-Cookie (technisch notwendig), Rate-Limits, Missbrauchsmeldungen (Art. 6 Abs. 1 lit. f DSGVO).</li>
        <li><b>Werbung (optional):</b> Nur mit Einwilligung über Google AdSense für kostenlose Nutzer (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Widerruf jederzeit durch Löschen der Website-Daten.</li>
      </ul>
      <h3>4. Empfänger / Auftragsverarbeiter</h3>
      <ul>
        <li><b>Anthropic PBC</b> (USA) – multimodale KI zur Roast-Erstellung. Übermittlung auf Grundlage deiner ausdrücklichen Einwilligung (Art. 49 Abs. 1 lit. a DSGVO) bzw. Standardvertragsklauseln. API-Daten werden von Anthropic nicht zum Training verwendet.</li>
        <li><b>ElevenLabs</b> – Sprachausgabe (nur Roast-Text, keine Fotos).</li>
        <li><b>Stripe Payments Europe Ltd.</b> (Irland) – Zahlungsabwicklung.</li>
        <li><b>Google Ireland Ltd.</b> – optionaler Google-Login und optionale Werbung.</li>
        <li>Hosting-Anbieter: [eintragen].</li>
      </ul>
      <h3>5. Speicherdauer</h3><p>Kontodaten bis zur Löschung des Kontos. Sessions 60 Tage. Fotos: keine Speicherung.</p>
      <h3>6. Deine Rechte</h3><p>Auskunft, Datenübertragbarkeit (Export im Profil), Berichtigung, Löschung (vollständige Kontolöschung im Profil), Einschränkung, Widerspruch, Widerruf von Einwilligungen mit Wirkung für die Zukunft sowie Beschwerde bei einer Aufsichtsbehörde.</p>
      <h3>7. Mindestalter & Jugendschutz</h3><p>Die Nutzung ist erst ab ${state.config?.minAge || 18} Jahren erlaubt. Die KI lehnt Fotos ab, auf denen Personen minderjährig wirken.</p>`;
  },
  terms: () => `<h2>Allgemeine Geschäftsbedingungen</h2>
      <h3>1. Leistung</h3><p>ROAST ME AI erzeugt mithilfe künstlicher Intelligenz humorvolle Texte ("Roasts") zu Selfies. Die Inhalte sind Satire/Comedy, automatisch generiert und stellen keine Meinung des Anbieters dar.</p>
      <h3>2. Nutzungsvoraussetzungen</h3><p>Mindestalter ${state.config?.minAge || 18} Jahre. Du darfst nur Fotos von dir selbst hochladen. Das Hochladen von Fotos Dritter, Minderjähriger oder anstößiger Inhalte ist verboten und führt zur Sperrung.</p>
      <h3>3. Kostenlose & kostenpflichtige Leistungen</h3><p>Täglich ${state.config?.freeRoastsPerDay || 3} kostenlose Text-Roasts. Premium-Roast 0,99 €, animiertes Roast-Video 1,99 €, 10 Premium-Roasts 4,99 €, VIP-Mitgliedschaft 6,99 €/Monat (monatlich kündbar über "Abo verwalten"; Laufzeit verlängert sich jeweils um einen Monat). Alle Preise inkl. gesetzlicher USt. Guthaben verfällt nicht, ist nicht übertragbar und nicht auszahlbar. VIP beinhaltet eine Fair-Use-Grenze von 50 Premium-Roasts pro Tag und 20 Videos pro 30 Tage.</p>
      <h3>4. Widerrufsrecht bei digitalen Inhalten</h3><p>Verbraucher haben grundsätzlich ein 14-tägiges Widerrufsrecht. Es erlischt bei digitalen Inhalten, wenn du vor dem Kauf ausdrücklich zustimmst, dass wir sofort mit der Ausführung beginnen, und deine Kenntnis vom Verlust des Widerrufsrechts bestätigst (§ 356 Abs. 5 BGB).</p>
      <h3>5. Keine Garantie für Ergebnisse</h3><p>Fehlgeschlagene oder von der KI abgelehnte Roasts werden nicht berechnet.</p>
      <h3>6. Veröffentlichung</h3><p>Veröffentlichst du einen Roast freiwillig in der Hall of Flame, wird nur der Text mit deinem Spitznamen angezeigt. Du kannst die Veröffentlichung jederzeit zurückziehen.</p>
      <h3>7. Sperrung & Kündigung</h3><p>Du kannst dein Konto jederzeit im Profil löschen. Wir können Konten bei Verstößen gegen diese AGB oder die Community-Regeln sperren.</p>
      <h3>8. Haftung</h3><p>Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie nach dem Produkthaftungsgesetz; im Übrigen nur bei Verletzung wesentlicher Vertragspflichten, begrenzt auf den vorhersehbaren Schaden.</p>
      <h3>9. Schlussbestimmungen</h3><p>Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts; zwingende Verbraucherschutzvorschriften deines Wohnsitzstaates bleiben unberührt.</p>`,
  community: () => `<h2>Community-Regeln</h2>
      <p>ROAST ME AI ist Comedy unter Menschen, die sich freiwillig rösten lassen. Damit das so bleibt:</p>
      <ul>
        <li>🙋 <b>Nur du selbst.</b> Lade ausschließlich Fotos von dir hoch. Roasts von Dritten ohne deren Zustimmung sind Mobbing – und verboten.</li>
        <li>🔞 <b>Keine Minderjährigen.</b> Wir roasten niemanden unter 18.</li>
        <li>🚫 <b>Kein Hass.</b> Witze über Herkunft, Religion, Geschlecht, Sexualität, Behinderung oder Körper sind tabu – unsere KI ist darauf trainiert, sie zu vermeiden.</li>
        <li>⚔️ <b>Battles nur freiwillig.</b> Beide Seiten müssen aktiv zustimmen.</li>
        <li>⚑ <b>Melden statt mitmachen.</b> Siehst du etwas, das jemanden verletzt, melde es. Bei Meldungen wird ein Beitrag automatisch ausgeblendet und von uns geprüft.</li>
        <li>💜 <b>Hilfe:</b> Wenn es dir nicht gut geht, sprich mit jemandem. In Deutschland erreichst du die Telefonseelsorge rund um die Uhr unter 0800 111 0 111.</li>
      </ul>`,
};

const pagesEn = {
  imprint: () => `<h2>Imprint</h2><p>${c().name}<br>${c().address}<br>${c().email}</p><p>Roasts are generated automatically by AI and are comedy, not statements of fact.</p>`,
  privacy: () => `<h2>Privacy Policy (summary)</h2><p>The binding version is the German one.</p><ul>
      <li><b>Photos are never stored.</b> They are processed in memory, sent to our AI provider (Anthropic, USA) with your explicit consent and discarded immediately. Cards and videos are rendered locally on your device.</li>
      <li>We store your account data (email, nickname, date of birth, language), your roast texts and payment records (legal retention, anonymised after account deletion).</li>
      <li>Processors: Anthropic (AI), ElevenLabs (voice, text only), Stripe (payments), Google (optional login & ads with consent).</li>
      <li>Your rights: access, export (profile), rectification, erasure (full account deletion in profile), objection, withdrawal of consent, complaint to a supervisory authority.</li></ul>`,
  terms: () => `<h2>Terms (summary)</h2><p>The binding version is the German one.</p><ul>
      <li>Minimum age ${state.config?.minAge || 18}. Upload only photos of yourself.</li>
      <li>${state.config?.freeRoastsPerDay || 3} free text roasts per day. Premium roast €0.99, video €1.99, 10 premium roasts €4.99, VIP €6.99/month (cancel monthly).</li>
      <li>Digital content: you waive your right of withdrawal when you request immediate performance.</li>
      <li>Failed or AI-declined roasts are not charged.</li></ul>`,
  community: () => `<h2>Community rules</h2><ul>
      <li>🙋 Only yourself – roasting others without consent is bullying.</li><li>🔞 No minors.</li>
      <li>🚫 No hate: no jokes about origin, religion, gender, sexuality, disability or bodies.</li>
      <li>⚔️ Battles are opt-in for both sides.</li><li>⚑ Report harmful content – it gets hidden automatically and reviewed.</li></ul>`,
};

export async function render(root, { params }) {
  const set = getLang() === 'en' ? pagesEn : pages;
  const fn = set[params[0]] || set.privacy;
  root.innerHTML = `<div class="card legal">${fn()}</div><button class="btn ghost" id="back" style="margin-top:14px">←</button>`;
  root.querySelector('#back').addEventListener('click', () => (history.length > 1 ? history.back() : (location.hash = '#/')));
}
