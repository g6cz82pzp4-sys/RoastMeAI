import { state, api, esc, toast, toastError, go, modal, confirmModal, levelEmoji, setQuota, ApiError, errorText } from '../core.js';
import { t } from '../i18n.js';
import { uiSfx } from '../sound.js';
import { playAiVoice, playDeviceVoice, stopVoice, getVoiceBuffer, roastText, voiceAvailable, ALL_VOICES, AI_VOICES } from '../voice.js';
import { renderCard, canvasToBlob, shareUrl } from '../card.js';
import { generateVideo, videoSupported } from '../video.js';
import { shareTo, shareButtonsHTML, download } from '../share.js';
import { levelName } from '../render.js';
import { adSlotHTML, activateAds } from '../extras.js';

export async function render(root, { params, path }) {
  const id = params[0];
  const isPublicRoute = path.startsWith('/roast/');
  let roast = state.lastRoast?.id === id ? state.lastRoast : null;
  if (!roast) {
    try { roast = (await api(`/roasts/${id}`)).roast; } catch (e) {
      root.innerHTML = `<div class="card center"><p>${errorText(e)}</p><a class="btn" href="#/roast">${t('cta_roast')}</a></div>`;
      return;
    }
  }
  const isOwner = roast.costType !== undefined;
  if (isPublicRoute && !isOwner) return renderPublic(root, roast);

  const photo = state.photos.get(roast.id) || null;
  const photoUrl = photo ? photo.toDataURL('image/jpeg', 0.85) : null;
  let selectedVoice = AI_VOICES[0];
  const canAiVoice = voiceAvailable() && (roast.isPremium || roast.videoUnlocked || state.user?.vip);

  root.innerHTML = `
    ${photoUrl ? `<div class="result-photo"><img src="${photoUrl}" alt=""><div class="stamp">ROASTED</div></div>` : ''}
    <div class="card glow-red roast-card" style="${photoUrl ? 'margin-top:0' : ''}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span class="badge">${esc(levelName(roast.level, roast.lang))}</span>
        ${roast.isPremium ? '<span class="badge gold">💎 Premium</span>' : ''}
      </div>
      <div class="roast-title">${esc(roast.emoji)} ${esc(roast.title)}</div>
      <ul class="roast-lines">${roast.lines.map((l, i) => `<li style="animation-delay:${0.25 + i * 0.35}s">${esc(l)}</li>`).join('')}</ul>
      <div class="closing" style="opacity:0;animation:lineIn .5s forwards ${0.35 + roast.lines.length * 0.35}s">🎤 ${esc(roast.closing)}</div>
      <div class="meter"><div class="lbl"><span>🔥 ${t('burn_score')}</span><span id="score">0/100</span></div><div class="bar"><i id="bar"></i></div></div>
      <div class="tags">${roast.tags.map((x) => `<span>#${esc(x)}</span>`).join('')}</div>
    </div>

    <h2 class="section-title">🔊 ${t('voice')}</h2>
    <div class="card">
      <div class="voice-picker">${(canAiVoice ? ALL_VOICES : ALL_VOICES).map((v) => `<button data-voice="${v}" class="${v === selectedVoice ? 'active' : ''}">${t(`voices.${v}`)}</button>`).join('')}</div>
      <button class="btn violet" id="play">▶️ ${t('voice')}</button>
      <p class="small muted" style="margin:8px 0 0">${canAiVoice ? '🎙️ KI-Stimme (Premium)' : `📱 ${t('voice_device')}${voiceAvailable() ? ' · 💎 KI-Stimmen mit Premium' : ''}`}</p>
    </div>

    <h2 class="section-title">🚀 ${t('share')}</h2>
    <div class="action-grid">
      <button class="action" id="card"><span class="e">🃏</span>${t('card')}</button>
      <button class="action premium" id="video"><span class="e">🎬</span>${t('video')}<span class="price">${roast.videoUnlocked ? '✅' : state.user?.vip ? '👑 VIP' : state.user?.videoCredits ? `🎟️ ${state.user.videoCredits}` : '1,99 €'}</span></button>
      <button class="action" id="publish"><span class="e">${roast.published ? '🙈' : '🏆'}</span>${roast.published ? t('unpublish') : t('publish')}</button>
      <button class="action" id="again"><span class="e">🔁</span>${t('again')}</button>
    </div>
    ${shareButtonsHTML()}
    ${!photo ? `<p class="small muted center" style="margin-top:10px">${t('no_photo_session')}</p>` : ''}
    ${adSlotHTML()}
    <button class="link-btn small" id="delete" style="display:block;margin:24px auto 0;color:var(--muted)">🗑️ ${t('delete')}</button>`;

  activateAds(root);

  // Burn-Meter Animation + Sound
  setTimeout(() => {
    root.querySelector('#bar').style.width = `${roast.burnScore}%`;
    let n = 0;
    const el = root.querySelector('#score');
    const iv = setInterval(() => { n = Math.min(roast.burnScore, n + Math.ceil(roast.burnScore / 30)); el.textContent = `${n}/100`; if (n >= roast.burnScore) clearInterval(iv); }, 50);
  }, 400);
  setTimeout(() => uiSfx(roast.burnScore > 75 ? 'horn' : 'rimshot'), 600 + roast.lines.length * 350);
  if (navigator.vibrate) navigator.vibrate([40, 60, 80]);

  // Stimme
  root.querySelectorAll('[data-voice]').forEach((b) => b.addEventListener('click', () => {
    selectedVoice = b.dataset.voice;
    root.querySelectorAll('[data-voice]').forEach((x) => x.classList.toggle('active', x === b));
  }));
  const playBtn = root.querySelector('#play');
  let playing = false;
  playBtn.addEventListener('click', async () => {
    if (playing) { stopVoice(); playing = false; playBtn.textContent = `▶️ ${t('voice')}`; return; }
    playing = true;
    playBtn.textContent = `⏹️ Stop`;
    const done = () => { playing = false; playBtn.textContent = `▶️ ${t('voice')}`; };
    if (canAiVoice) {
      playBtn.disabled = true;
      try { await playAiVoice(roast.id, selectedVoice, done); } catch (e) {
        toastError(e);
        playDeviceVoice(roastText(roast), selectedVoice, done);
      } finally { playBtn.disabled = false; }
    } else if (!playDeviceVoice(roastText(roast), selectedVoice, done)) done();
  });

  // Teilen-Inhalt: bevorzugt Karte (Bild)
  let cardBlob = null;
  let videoResult = null;
  const shareText = t('share_text', { score: roast.burnScore });
  async function ensureCard() {
    if (!cardBlob) cardBlob = await canvasToBlob(await renderCard(roast, photo));
    return cardBlob;
  }

  root.querySelector('#card').addEventListener('click', async () => {
    const blob = await ensureCard();
    const url = URL.createObjectURL(blob);
    const m = modal(`<h3>🃏 ${t('card_ready')}</h3><img src="${url}" style="border-radius:16px;margin:10px 0;max-height:60vh;margin-inline:auto" alt="">
      ${shareButtonsHTML()}<div class="btn-row"><button class="btn ghost" data-close>${t('close')}</button><button class="btn" id="dl">⬇️ ${t('video_download')}</button></div>`,
    { onClose: () => URL.revokeObjectURL(url) });
    m.el.querySelector('#dl').addEventListener('click', () => download(blob, `roast-me-ai-${roast.id}.png`));
    bindShare(m.el, () => ({ blob, filename: `roast-me-ai-${roast.id}.png` }));
  });

  root.querySelector('#video').addEventListener('click', async () => {
    if (!videoSupported()) return toast('Video wird von diesem Browser nicht unterstützt. Bitte Chrome nutzen.', 'error');
    if (videoResult) return showVideo(videoResult);
    if (!roast.videoUnlocked) {
      const u = state.user;
      const hasCredit = u?.vip || u?.videoCredits > 0;
      if (!hasCredit) { toast(t('need_video')); return go('#/shop'); }
      if (!(await confirmModal(`🎬 ${t('video_unlock')}?<br><span class="small muted">${u.vip ? '👑 VIP' : `🎟️ ${u.videoCredits} → ${u.videoCredits - 1}`}</span>`))) return;
      try {
        const d = await api(`/roasts/${roast.id}/video`, { method: 'POST' });
        roast.videoUnlocked = true;
        setQuota(d.quota);
      } catch (e) { return toastError(e); }
    }
    let voiceBuffer = null;
    if (voiceAvailable()) {
      try { voiceBuffer = await getVoiceBuffer(roast.id, selectedVoice); } catch (e) { if (!(e instanceof ApiError && e.code === 'tts_not_configured')) toastError(e); }
    }
    const m = modal(`<h3>🎬 ${t('video_making')}</h3><p class="small muted">Bildschirm bitte anlassen · Keep screen on</p><div class="progress"><i id="vp"></i></div>`);
    let wakeLock = null;
    try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ }
    try {
      videoResult = await generateVideo(roast, photo, { voiceBuffer, voice: selectedVoice, onProgress: (p) => { const el = m.el.querySelector('#vp'); if (el) el.style.width = `${p * 100}%`; } });
      m.close();
      showVideo(videoResult);
    } catch (e) {
      console.error(e);
      m.close();
      toast(t('errors.server_error'), 'error');
    } finally { wakeLock?.release?.(); }
  });

  function showVideo(v) {
    const url = URL.createObjectURL(v.blob);
    const filename = `roast-me-ai-${roast.id}.${v.ext}`;
    const m = modal(`<h3>🎉 ${t('video_ready')}</h3><video src="${url}" controls playsinline style="width:100%;max-height:60vh;border-radius:16px;background:#000"></video>
      ${shareButtonsHTML()}<div class="btn-row"><button class="btn ghost" data-close>${t('close')}</button><button class="btn" id="dl">⬇️ ${t('video_download')}</button></div>`,
    { onClose: () => URL.revokeObjectURL(url) });
    m.el.querySelector('#dl').addEventListener('click', () => download(v.blob, filename));
    bindShare(m.el, () => ({ blob: v.blob, filename }));
  }

  function bindShare(scope, getFile) {
    scope.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', async () => {
      const f = getFile ? getFile() : { blob: await ensureCard(), filename: `roast-me-ai-${roast.id}.png` };
      const link = roast.published ? `${state.config.baseUrl}/r/${roast.id}?ref=${state.user.referralCode}` : shareUrl();
      shareTo(b.dataset.share, { ...f, text: shareText, url: link });
    }));
  }
  bindShare(root, null);

  root.querySelector('#publish').addEventListener('click', async () => {
    if (roast.published) {
      try { roast = Object.assign(roast, (await api(`/roasts/${roast.id}/publish`, { method: 'POST', body: { publish: false } })).roast); toast('✅'); render(root, { params, path }); } catch (e) { toastError(e); }
      return;
    }
    const m = modal(`<h3>🏆 ${t('publish')}</h3><label class="check"><input type="checkbox" id="rules"><span>${t('publish_confirm')}</span></label>
      <div class="btn-row"><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="ok">${t('publish')}</button></div>`);
    m.el.querySelector('#ok').addEventListener('click', async () => {
      if (!m.el.querySelector('#rules').checked) return toast(t('errors.rules_required'), 'error');
      try {
        const d = await api(`/roasts/${roast.id}/publish`, { method: 'POST', body: { publish: true, confirmRules: true } });
        Object.assign(roast, d.roast);
        m.close();
        toast(t('published_ok'), 'ok');
        uiSfx('ding');
        render(root, { params, path });
      } catch (e) { toastError(e); }
    });
  });

  root.querySelector('#again').addEventListener('click', () => go(`#/roast?level=${roast.level}`));
  root.querySelector('#delete').addEventListener('click', async () => {
    if (!(await confirmModal(t('confirm_delete'), t('delete')))) return;
    try { await api(`/roasts/${roast.id}`, { method: 'DELETE' }); state.photos.delete(roast.id); toast(t('deleted'), 'ok'); go('#/profile'); } catch (e) { toastError(e); }
  });

  return () => stopVoice();
}

function renderPublic(root, roast) {
  root.innerHTML = `
    <div class="card glow-red roast-card">
      <span class="badge">${levelEmoji(roast.level)} ${esc(levelName(roast.level, roast.lang))}</span>
      <div class="roast-title" style="margin-top:10px">${esc(roast.emoji)} ${esc(roast.title)}</div>
      <ul class="roast-lines">${roast.lines.map((l, i) => `<li style="animation-delay:${0.2 + i * 0.3}s">${esc(l)}</li>`).join('')}</ul>
      <div class="closing">🎤 ${esc(roast.closing)}</div>
      <div class="meter"><div class="lbl"><span>🔥 ${t('burn_score')}</span><span>${roast.burnScore}/100</span></div><div class="bar"><i style="width:${roast.burnScore}%"></i></div></div>
    </div>
    <a class="btn" href="#/roast" style="margin-top:18px;font-size:19px">${t('cta_roast')}</a>
    <a class="btn ghost" href="#/flame" style="margin-top:12px">🔥 ${t('flame_title')}</a>`;
  const speak = document.createElement('button');
  speak.className = 'btn violet';
  speak.style.marginTop = '12px';
  speak.textContent = `▶️ ${t('voice')}`;
  speak.addEventListener('click', () => playDeviceVoice(roastText(roast), 'announcer'));
  root.appendChild(speak);
  return () => stopVoice();
}
