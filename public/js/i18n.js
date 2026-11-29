// Zweisprachig: Deutsch & Englisch
const dict = {
  de: {
    slogan: 'Dein Selfie. Deine Entscheidung. <span>Dein Untergang.</span>',
    nav_home: 'Start', nav_battle: 'Battle', nav_roast: 'Roast', nav_flame: 'Hall of Flame', nav_profile: 'Profil',
    cta_roast: '🔥 ROAST ME JETZT',
    free_left: 'Gratis heute', premium: 'Premium', videos: 'Videos', vip: 'VIP',
    daily_challenge: 'Tages-Challenge', weekly_challenge: 'Wochen-Challenge', join_challenge: 'Mitmachen',
    how_title: 'So funktioniert’s', how_1: 'Selfie aufnehmen oder hochladen', how_2: 'Härtestufe wählen – wenn du dich traust', how_3: 'Roast teilen und Freunde herausfordern',
    login: 'Anmelden', register: 'Registrieren', logout: 'Abmelden', email: 'E-Mail', password: 'Passwort', display_name: 'Spitzname', birthdate: 'Geburtsdatum',
    forgot: 'Passwort vergessen?', or: 'oder', google_login: 'Mit Google anmelden', no_account: 'Noch kein Konto?', have_account: 'Schon ein Konto?',
    accept_terms: 'Ich akzeptiere die <a href="#/legal/terms">AGB</a> und habe die <a href="#/legal/privacy">Datenschutzerklärung</a> gelesen.',
    accept_ai: 'Ich willige ein, dass meine Fotos zur Erstellung des Roasts an einen KI-Dienstleister (Anthropic, USA) übermittelt und danach sofort gelöscht werden (Art. 6 Abs. 1 lit. a, Art. 49 Abs. 1 lit. a DSGVO).',
    marketing: 'Ja, ich möchte gelegentlich Neuigkeiten & Challenges per E-Mail (jederzeit abbestellbar).',
    age_hint: 'Mindestalter: {age} Jahre. Wir prüfen das, um Minderjährige zu schützen.',
    finish_signup: 'Registrierung abschließen',
    reset_send: 'Link senden', reset_title: 'Neues Passwort', reset_sent: 'Falls ein Konto existiert, haben wir dir eine E-Mail geschickt.',
    new_password: 'Neues Passwort', save: 'Speichern', cancel: 'Abbrechen', close: 'Schließen', back: 'Zurück', continue: 'Weiter', loading: 'Lädt…',
    verify_ok: 'E-Mail bestätigt! 🔥', verify_banner: 'Bitte bestätige deine E-Mail-Adresse.', resend: 'Erneut senden',

    roast_title: 'Wähle dein Schicksal',
    take_photo: 'Kamera', upload_photo: 'Galerie', retake: 'Neu', photo_hint: 'Nur ein Gesicht, gutes Licht – und ganz viel Selbstironie.',
    camera_denied: 'Kein Kamerazugriff. Nutze die Galerie oder erlaube die Kamera in den Einstellungen.',
    level_sanft: 'SANFT', level_sanft_d: 'Kleine Sticheleien', level_brutal: 'BRUTAL', level_brutal_d: 'Sarkastisch & gnadenlos',
    level_endgegner: 'ENDGEGNER', level_endgegner_d: 'Extrem frecher Comedy-Roast', level_apokalypse: 'APOKALYPSE', level_apokalypse_d: 'Übertriebener Premium-Roast',
    premium_toggle: 'Premium-Roast', premium_toggle_d: 'Länger, mit KI-Stimme · 1 Premium-Guthaben',
    context_label: 'Kontext (optional)', context_ph: 'z. B. „Erstes Date heute“',
    consent_self: 'Ich bin die Person auf dem Foto, mindestens {age} Jahre alt, und möchte freiwillig geroastet werden.',
    challenge_mode: 'Für die Challenge einreichen',
    start_roast: '💀 ROAST STARTEN',
    roasting_msgs: ['Skully setzt die Sonnenbrille auf…', 'Analysiere deine Lebensentscheidungen…', 'Kalibriere die Gnadenlosigkeit…', 'Heize den Grill vor…', 'Zähle die Fashion-Verbrechen…', 'Konsultiere den Rat der Roaster…', 'Lade Sarkasmus-Module…', 'Fast fertig. Halt dich fest.'],

    burn_score: 'Burn-Score', again: 'Nochmal rösten', voice: 'Vorlesen', video: 'Video 9:16', card: 'Roast-Karte', publish: 'Veröffentlichen', unpublish: 'Zurückziehen', published_ok: 'In der Hall of Flame!',
    share: 'Teilen', share_text: 'Ich wurde von ROAST ME AI gegrillt 💀🔥 Burn-Score {score}/100. Traust du dich?',
    voice_device: 'Gerätestimme', voices: { announcer: '🎙️ Showmaster', diva: '💅 Diva', villain: '😈 Bösewicht', grandpa: '👴 Opa', chipmunk: '🐿️ Chipmunk', demon: '👹 Dämon', robot: '🤖 Roboter' },
    video_making: 'Video wird gerendert…', video_ready: 'Dein Video ist fertig!', video_download: 'Herunterladen', video_unlock: 'Video freischalten',
    card_ready: 'Roast-Karte erstellt!', photo_local: 'Dein Foto wird nur für den Roast verarbeitet und danach sofort gelöscht – wir speichern es nie. Karten & Videos entstehen lokal auf deinem Gerät.',
    publish_confirm: 'Nur der Text wird veröffentlicht – niemals dein Foto. Ich bestätige die <a href="#/legal/community">Community-Regeln</a>.',
    need_premium: 'Dafür brauchst du Premium-Guthaben.', need_video: 'Dafür brauchst du ein Video-Guthaben.', to_shop: 'Zum Shop',
    no_photo_session: 'Das Foto ist nur während der Sitzung verfügbar. Für Karte/Video bitte neu rösten.',
    delete: 'Löschen', deleted: 'Gelöscht.', confirm_delete: 'Wirklich löschen?',

    battle_title: 'Roast-Battle', battle_sub: 'Fordere jemanden heraus. Beide werden geroastet – die KI kürt, wer mit mehr Stil überlebt.',
    battle_create: '⚔️ Battle starten', battle_consent: 'Ich nehme freiwillig am Battle teil. Die andere Person sieht meinen Roast (nicht mein Foto).',
    battle_invite: 'Lade deinen Gegner ein', battle_waiting: 'Warte auf Gegner…', battle_join: 'Battle annehmen', battle_challenged: '{name} fordert dich heraus!',
    battle_expired: 'Dieses Battle ist abgelaufen.', battle_done: 'Battle beendet', battle_winner: 'Gewinner', draw: 'Unentschieden', my_battles: 'Meine Battles', you: 'Du',
    copy: 'Kopieren', copied: 'Kopiert!',

    flame_title: 'Hall of Flame', flame_sub: 'Die besten Roasts der Community – freiwillig veröffentlicht.', top: 'Top', newest: 'Neu', empty_feed: 'Noch nichts hier. Sei die erste Legende!',
    report: 'Melden', report_title: 'Roast melden', report_reasons: { bullying: 'Mobbing / Belästigung', not_me: 'Das bin ich – ohne Zustimmung', hate: 'Hass / Diskriminierung', minor: 'Betrifft Minderjährige', other: 'Sonstiges' }, report_ok: 'Danke! Wir prüfen das.',
    challenges_title: 'Challenges', leaderboard: 'Bestenliste', participants: 'Teilnehmer', reward: 'Belohnung: {n} Premium-Roasts für Platz 1',

    shop_title: 'Shop', shop_sub: 'Mehr Feuer. Mehr Stimmen. Mehr Untergang.', buy: 'Kaufen', per_month: '/ Monat', best_value: 'BESTER DEAL',
    prod_premium_1: 'Apokalypse-Stufe, extra lange Roasts & KI-Stimme', prod_video_1: 'Animiertes 9:16-Video mit Untertiteln, Sound & Musik', prod_premium_10: '10 Premium-Roasts – spare 50 %', prod_vip_monthly: 'Unbegrenzt Premium (Fair Use), {v} Videos/Monat, keine Werbung',
    waiver: 'Ich verlange ausdrücklich, dass mit der Ausführung vor Ablauf der Widerrufsfrist begonnen wird, und weiß, dass ich dadurch mein Widerrufsrecht verliere.',
    pay_success: 'Zahlung erfolgreich! Dein Guthaben wird gutgeschrieben. 🔥', pay_cancel: 'Zahlung abgebrochen.', manage_sub: 'Abo verwalten',
    payments_off: 'Zahlungen sind noch nicht konfiguriert.', secure_pay: '🔒 Sichere Zahlung über Stripe · Karte, Google Pay, PayPal u. a.',

    profile_title: 'Profil', credits: 'Guthaben', history: 'Roast-Verlauf', no_history: 'Noch keine Roasts. Zeit, das zu ändern!', invite_title: 'Freunde einladen',
    invite_sub: 'Für jeden Freund, der seinen ersten Roast macht, bekommt ihr beide {n} Premium-Roast.', invited: 'Eingeladen', rewarded: 'Belohnt',
    language: 'Sprache', avatar: 'Avatar', settings: 'Einstellungen', privacy_center: 'Datenschutz-Center', export_data: 'Meine Daten exportieren',
    delete_account: 'Konto & alle Daten löschen', delete_account_d: 'Löscht dein Konto, alle Roasts, Battles und Votes unwiderruflich. Ein aktives Abo wird sofort gekündigt. Fotos speichern wir ohnehin nie.',
    delete_type: 'Tippe LÖSCHEN zur Bestätigung', account_deleted: 'Dein Konto wurde gelöscht. Mach’s gut! 💀', change_password: 'Passwort ändern', current_password: 'Aktuelles Passwort',
    admin: 'Admin', vip_until: 'VIP bis {d}',
    install_app: '📲 App installieren', install_ios: 'Tippe auf „Teilen“ und dann „Zum Home-Bildschirm“.',

    cookie_text: 'Wir nutzen nur technisch notwendige Cookies. Optional: personalisierte Werbung über Google AdSense für kostenlose Nutzer.', cookie_accept: 'Werbung erlauben', cookie_decline: 'Nur notwendige',
    ad_label: 'Anzeige',
    legal_privacy: 'Datenschutz', legal_imprint: 'Impressum', legal_terms: 'AGB', legal_community: 'Community-Regeln',
    not_configured: 'Diese Funktion ist auf dem Server noch nicht konfiguriert.',
    errors: {
      network: 'Keine Verbindung. Bitte versuche es erneut.', server_error: 'Serverfehler. Bitte später erneut versuchen.', auth_required: 'Bitte melde dich an.',
      invalid_credentials: 'E-Mail oder Passwort falsch.', email_taken: 'Diese E-Mail wird bereits verwendet.', invalid_email: 'Ungültige E-Mail-Adresse.', weak_password: 'Passwort muss mind. 8 Zeichen haben.',
      invalid_birthdate: 'Bitte gib ein gültiges Geburtsdatum ein.', too_young: 'Sorry, ROAST ME AI ist erst ab {minAge} Jahren.', terms_required: 'Bitte akzeptiere die AGB.', ai_consent_required: 'Ohne Einwilligung zur KI-Verarbeitung geht’s leider nicht.',
      consent_self_required: 'Bitte bestätige, dass du die Person auf dem Foto bist.', consent_battle_required: 'Bitte bestätige die Battle-Teilnahme.',
      photo_required: 'Bitte wähle zuerst ein Foto.', unsupported_image: 'Bildformat nicht unterstützt (JPG, PNG, WebP).', file_too_large: 'Foto ist zu groß.',
      free_limit_reached: 'Deine 3 Gratis-Roasts für heute sind weg. Hol dir Premium oder komm morgen wieder!', premium_required: 'Dafür brauchst du Premium-Guthaben oder VIP.', video_required: 'Dafür brauchst du ein Video-Guthaben.',
      photo_rejected: 'Foto abgelehnt.', ai_refused: 'Die KI hat dieses Foto abgelehnt. Versuch ein anderes Selfie.', ai_busy: 'Skully ist gerade überlastet. Gleich nochmal!', ai_unavailable: 'KI gerade nicht erreichbar.', ai_not_configured: 'KI ist auf dem Server nicht konfiguriert.', ai_bad_image: 'Das Bild konnte nicht verarbeitet werden.', ai_invalid_output: 'Die KI hat Mist gebaut. Bitte nochmal (kostet nichts).',
      tts_not_configured: 'KI-Stimme ist nicht konfiguriert – Gerätestimme wird genutzt.', tts_unavailable: 'Sprachausgabe gerade nicht verfügbar.', tts_limit: 'Limit für Sprachausgaben bei diesem Roast erreicht.',
      battle_closed: 'Dieses Battle ist nicht mehr offen.', own_battle: 'Du kannst nicht gegen dich selbst antreten. Netter Versuch.', not_found: 'Nicht gefunden.',
      withdrawal_waiver_required: 'Bitte bestätige den Hinweis zum Widerrufsrecht.', payments_not_configured: 'Zahlungen sind noch nicht konfiguriert.', already_vip: 'Du bist bereits VIP.',
      rules_required: 'Bitte bestätige die Community-Regeln.', confirm_required: 'Bitte bestätige die Löschung.', invalid_token: 'Link ungültig oder abgelaufen.', google_invalid: 'Google-Anmeldung fehlgeschlagen.', google_not_configured: 'Google-Login ist nicht konfiguriert.',
      banned: 'Dieses Konto wurde gesperrt.', csrf: 'Sicherheitsprüfung fehlgeschlagen. Bitte Seite neu laden.', too_many: 'Zu viele Anfragen – kurz durchatmen.', forbidden: 'Kein Zugriff.',
    },
    reject_reasons: { no_person: 'Wir sehen keinen Menschen. Ist das dein Kühlschrank?', minor: 'Die Person wirkt minderjährig – zum Schutz roasten wir das nicht.', multiple_people: 'Bitte nur dich allein – wir roasten keine Dritten ohne Zustimmung.', nsfw: 'Nicht jugendfreie Inhalte sind tabu.', violence_or_distress: 'Dieses Foto roasten wir nicht. Pass auf dich auf. 💜', other: 'Dieses Bild ist leider ungeeignet. Bitte ein echtes Selfie von dir.' },
  },
  en: {
    slogan: 'Your selfie. Your choice. <span>Your doom.</span>',
    nav_home: 'Home', nav_battle: 'Battle', nav_roast: 'Roast', nav_flame: 'Hall of Flame', nav_profile: 'Profile',
    cta_roast: '🔥 ROAST ME NOW',
    free_left: 'Free today', premium: 'Premium', videos: 'Videos', vip: 'VIP',
    daily_challenge: 'Daily challenge', weekly_challenge: 'Weekly challenge', join_challenge: 'Join',
    how_title: 'How it works', how_1: 'Snap or upload a selfie', how_2: 'Pick a level – if you dare', how_3: 'Share the roast and challenge friends',
    login: 'Log in', register: 'Sign up', logout: 'Log out', email: 'Email', password: 'Password', display_name: 'Nickname', birthdate: 'Date of birth',
    forgot: 'Forgot password?', or: 'or', google_login: 'Continue with Google', no_account: 'No account yet?', have_account: 'Already have an account?',
    accept_terms: 'I accept the <a href="#/legal/terms">Terms</a> and have read the <a href="#/legal/privacy">Privacy Policy</a>.',
    accept_ai: 'I consent to my photos being sent to an AI provider (Anthropic, USA) to create the roast and deleted immediately afterwards (Art. 6(1)(a), Art. 49(1)(a) GDPR).',
    marketing: 'Yes, send me occasional news & challenges by email (unsubscribe anytime).',
    age_hint: 'Minimum age: {age}. We check this to protect minors.',
    finish_signup: 'Complete sign-up',
    reset_send: 'Send link', reset_title: 'New password', reset_sent: 'If an account exists, we sent you an email.',
    new_password: 'New password', save: 'Save', cancel: 'Cancel', close: 'Close', back: 'Back', continue: 'Continue', loading: 'Loading…',
    verify_ok: 'Email confirmed! 🔥', verify_banner: 'Please confirm your email address.', resend: 'Resend',

    roast_title: 'Choose your fate',
    take_photo: 'Camera', upload_photo: 'Gallery', retake: 'Retake', photo_hint: 'One face, good light – and plenty of self-irony.',
    camera_denied: 'No camera access. Use the gallery or allow the camera in settings.',
    level_sanft: 'GENTLE', level_sanft_d: 'Light teasing', level_brutal: 'BRUTAL', level_brutal_d: 'Sarcastic & merciless',
    level_endgegner: 'FINAL BOSS', level_endgegner_d: 'Extremely cheeky comedy roast', level_apokalypse: 'APOCALYPSE', level_apokalypse_d: 'Over-the-top premium roast',
    premium_toggle: 'Premium roast', premium_toggle_d: 'Longer, with AI voice · 1 premium credit',
    context_label: 'Context (optional)', context_ph: 'e.g. “First date today”',
    consent_self: 'I am the person in the photo, at least {age} years old, and I voluntarily want to be roasted.',
    challenge_mode: 'Submit to the challenge',
    start_roast: '💀 START ROAST',
    roasting_msgs: ['Skully is putting on the shades…', 'Analyzing your life choices…', 'Calibrating mercilessness…', 'Preheating the grill…', 'Counting fashion crimes…', 'Consulting the council of roasters…', 'Loading sarcasm modules…', 'Almost done. Brace yourself.'],

    burn_score: 'Burn score', again: 'Roast again', voice: 'Read aloud', video: 'Video 9:16', card: 'Roast card', publish: 'Publish', unpublish: 'Unpublish', published_ok: 'Now in the Hall of Flame!',
    share: 'Share', share_text: 'I just got grilled by ROAST ME AI 💀🔥 Burn score {score}/100. Do you dare?',
    voice_device: 'Device voice', voices: { announcer: '🎙️ Showmaster', diva: '💅 Diva', villain: '😈 Villain', grandpa: '👴 Grandpa', chipmunk: '🐿️ Chipmunk', demon: '👹 Demon', robot: '🤖 Robot' },
    video_making: 'Rendering video…', video_ready: 'Your video is ready!', video_download: 'Download', video_unlock: 'Unlock video',
    card_ready: 'Roast card created!', photo_local: 'Your photo is only processed for the roast and deleted right after – we never store it. Cards & videos are made locally on your device.',
    publish_confirm: 'Only the text is published – never your photo. I confirm the <a href="#/legal/community">community rules</a>.',
    need_premium: 'You need premium credits for this.', need_video: 'You need a video credit for this.', to_shop: 'Go to shop',
    no_photo_session: 'The photo is only available during this session. Roast again for card/video.',
    delete: 'Delete', deleted: 'Deleted.', confirm_delete: 'Really delete?',

    battle_title: 'Roast Battle', battle_sub: 'Challenge someone. Both get roasted – the AI decides who survives with more style.',
    battle_create: '⚔️ Start battle', battle_consent: 'I voluntarily join the battle. The other person sees my roast (not my photo).',
    battle_invite: 'Invite your opponent', battle_waiting: 'Waiting for opponent…', battle_join: 'Accept battle', battle_challenged: '{name} challenges you!',
    battle_expired: 'This battle has expired.', battle_done: 'Battle over', battle_winner: 'Winner', draw: 'Draw', my_battles: 'My battles', you: 'You',
    copy: 'Copy', copied: 'Copied!',

    flame_title: 'Hall of Flame', flame_sub: 'The community’s best roasts – voluntarily published.', top: 'Top', newest: 'New', empty_feed: 'Nothing here yet. Be the first legend!',
    report: 'Report', report_title: 'Report roast', report_reasons: { bullying: 'Bullying / harassment', not_me: 'This is me – without consent', hate: 'Hate / discrimination', minor: 'Involves a minor', other: 'Other' }, report_ok: 'Thanks! We will review it.',
    challenges_title: 'Challenges', leaderboard: 'Leaderboard', participants: 'Participants', reward: 'Reward: {n} premium roasts for 1st place',

    shop_title: 'Shop', shop_sub: 'More fire. More voices. More doom.', buy: 'Buy', per_month: '/ month', best_value: 'BEST VALUE',
    prod_premium_1: 'Apocalypse level, extra-long roasts & AI voice', prod_video_1: 'Animated 9:16 video with subtitles, sound & music', prod_premium_10: '10 premium roasts – save 50%', prod_vip_monthly: 'Unlimited premium (fair use), {v} videos/month, no ads',
    waiver: 'I expressly request that performance begins before the withdrawal period ends and acknowledge that I thereby lose my right of withdrawal.',
    pay_success: 'Payment successful! Your credits are on the way. 🔥', pay_cancel: 'Payment cancelled.', manage_sub: 'Manage subscription',
    payments_off: 'Payments are not configured yet.', secure_pay: '🔒 Secure payment via Stripe · card, Google Pay, PayPal and more',

    profile_title: 'Profile', credits: 'Credits', history: 'Roast history', no_history: 'No roasts yet. Time to change that!', invite_title: 'Invite friends',
    invite_sub: 'For every friend who completes their first roast, you both get {n} premium roast.', invited: 'Invited', rewarded: 'Rewarded',
    language: 'Language', avatar: 'Avatar', settings: 'Settings', privacy_center: 'Privacy center', export_data: 'Export my data',
    delete_account: 'Delete account & all data', delete_account_d: 'Permanently deletes your account, all roasts, battles and votes. An active subscription is cancelled immediately. We never store photos anyway.',
    delete_type: 'Type DELETE to confirm', account_deleted: 'Your account was deleted. Take care! 💀', change_password: 'Change password', current_password: 'Current password',
    admin: 'Admin', vip_until: 'VIP until {d}',
    install_app: '📲 Install app', install_ios: 'Tap “Share” and then “Add to Home Screen”.',

    cookie_text: 'We only use strictly necessary cookies. Optional: personalised ads via Google AdSense for free users.', cookie_accept: 'Allow ads', cookie_decline: 'Necessary only',
    ad_label: 'Ad',
    legal_privacy: 'Privacy', legal_imprint: 'Imprint', legal_terms: 'Terms', legal_community: 'Community rules',
    not_configured: 'This feature is not configured on the server yet.',
    errors: {
      network: 'No connection. Please try again.', server_error: 'Server error. Please try again later.', auth_required: 'Please log in.',
      invalid_credentials: 'Wrong email or password.', email_taken: 'This email is already in use.', invalid_email: 'Invalid email address.', weak_password: 'Password needs at least 8 characters.',
      invalid_birthdate: 'Please enter a valid date of birth.', too_young: 'Sorry, ROAST ME AI is {minAge}+ only.', terms_required: 'Please accept the terms.', ai_consent_required: 'We need your consent for AI processing.',
      consent_self_required: 'Please confirm you are the person in the photo.', consent_battle_required: 'Please confirm battle participation.',
      photo_required: 'Please choose a photo first.', unsupported_image: 'Unsupported image format (JPG, PNG, WebP).', file_too_large: 'Photo is too large.',
      free_limit_reached: 'Your 3 free roasts for today are gone. Get premium or come back tomorrow!', premium_required: 'You need premium credits or VIP for this.', video_required: 'You need a video credit for this.',
      photo_rejected: 'Photo rejected.', ai_refused: 'The AI declined this photo. Try another selfie.', ai_busy: 'Skully is overloaded. Try again in a moment!', ai_unavailable: 'AI is currently unavailable.', ai_not_configured: 'AI is not configured on the server.', ai_bad_image: 'The image could not be processed.', ai_invalid_output: 'The AI messed up. Please retry (free).',
      tts_not_configured: 'AI voice not configured – using device voice.', tts_unavailable: 'Voice output currently unavailable.', tts_limit: 'Voice limit reached for this roast.',
      battle_closed: 'This battle is no longer open.', own_battle: 'You can’t battle yourself. Nice try.', not_found: 'Not found.',
      withdrawal_waiver_required: 'Please confirm the withdrawal notice.', payments_not_configured: 'Payments are not configured yet.', already_vip: 'You are already VIP.',
      rules_required: 'Please confirm the community rules.', confirm_required: 'Please confirm the deletion.', invalid_token: 'Link invalid or expired.', google_invalid: 'Google sign-in failed.', google_not_configured: 'Google login is not configured.',
      banned: 'This account has been suspended.', csrf: 'Security check failed. Please reload.', too_many: 'Too many requests – take a breath.', forbidden: 'Access denied.',
    },
    reject_reasons: { no_person: 'We can’t see a human. Is that your fridge?', minor: 'The person looks underage – we don’t roast that, for their protection.', multiple_people: 'Just you, please – we don’t roast third parties without consent.', nsfw: 'NSFW content is off-limits.', violence_or_distress: 'We won’t roast this photo. Take care of yourself. 💜', other: 'This image isn’t suitable. Please use a real selfie of yourself.' },
  },
};

let lang = (() => {
  try {
    const saved = localStorage.getItem('rm_lang');
    if (saved === 'de' || saved === 'en') return saved;
  } catch { /* ignore */ }
  return (navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en';
})();

export function getLang() { return lang; }
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'de';
  try { localStorage.setItem('rm_lang', lang); } catch { /* ignore */ }
  document.documentElement.lang = lang;
}
export function t(key, vars) {
  const parts = key.split('.');
  let v = dict[lang];
  for (const p of parts) v = v?.[p];
  if (v === undefined) {
    v = dict.de;
    for (const p of parts) v = v?.[p];
  }
  if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  return v ?? key;
}
document.documentElement.lang = lang;
