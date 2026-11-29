// Wiederverwendbarer Selfie-Picker: Kamera (Frontkamera) oder Galerie.
import { t } from '../i18n.js';
import { toast } from '../core.js';
import { startCamera, stopCamera, captureFrame, fileToCanvas, canvasToJpeg } from '../media.js';

export function photoPicker(container) {
  let stream = null;
  let canvas = null; // Original für Karte/Video
  let blob = null;   // verkleinertes JPEG für den Upload
  let facing = 'user';

  container.innerHTML = `
    <div class="photo-drop">
      <div class="placeholder"><div class="big">🤳</div><p class="muted small">${t('photo_hint')}</p></div>
      <img alt="" class="hidden">
      <video class="hidden mirror" playsinline muted></video>
      <div class="photo-actions">
        <button class="btn violet sm" data-a="camera" style="flex:1">📷 ${t('take_photo')}</button>
        <button class="btn ghost sm" data-a="gallery" style="flex:1">🖼️ ${t('upload_photo')}</button>
      </div>
    </div>
    <input type="file" accept="image/jpeg,image/png,image/webp" class="hidden" data-a="file">
    <input type="file" accept="image/*" capture="user" class="hidden" data-a="capture">`;

  const drop = container.querySelector('.photo-drop');
  const img = drop.querySelector('img');
  const video = drop.querySelector('video');
  const actions = drop.querySelector('.photo-actions');
  const placeholder = drop.querySelector('.placeholder');
  const fileInput = container.querySelector('[data-a=file]');
  const captureInput = container.querySelector('[data-a=capture]');

  const setActions = (mode) => {
    if (mode === 'live') {
      actions.innerHTML = `<button class="btn ghost sm" data-a="flip">🔄</button><button class="shutter" data-a="shoot" aria-label="Foto"></button><button class="btn ghost sm" data-a="stop">✕</button>`;
    } else if (mode === 'done') {
      actions.innerHTML = `<button class="btn ghost sm" data-a="retake" style="flex:1">🔁 ${t('retake')}</button>`;
    } else {
      actions.innerHTML = `<button class="btn violet sm" data-a="camera" style="flex:1">📷 ${t('take_photo')}</button><button class="btn ghost sm" data-a="gallery" style="flex:1">🖼️ ${t('upload_photo')}</button>`;
    }
  };

  async function setCanvas(c) {
    canvas = c;
    const r = await canvasToJpeg(c, 1280, 0.88);
    blob = r.blob;
    img.src = URL.createObjectURL(blob);
    img.classList.remove('hidden');
    video.classList.add('hidden');
    placeholder.classList.add('hidden');
    setActions('done');
    container.dispatchEvent(new CustomEvent('photo-change'));
  }

  async function openCamera() {
    if (!navigator.mediaDevices?.getUserMedia) { captureInput.click(); return; }
    try {
      stopCamera(stream);
      stream = await startCamera(video, facing);
      video.classList.toggle('mirror', facing === 'user');
      video.classList.remove('hidden');
      img.classList.add('hidden');
      placeholder.classList.add('hidden');
      setActions('live');
    } catch {
      toast(t('camera_denied'), 'error');
      captureInput.click();
    }
  }

  function reset() {
    stopCamera(stream); stream = null;
    canvas = null; blob = null;
    img.classList.add('hidden'); video.classList.add('hidden');
    placeholder.classList.remove('hidden');
    setActions('idle');
    container.dispatchEvent(new CustomEvent('photo-change'));
  }

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { await setCanvas(await fileToCanvas(f)); } catch { toast(t('errors.unsupported_image'), 'error'); }
  };
  fileInput.addEventListener('change', onFile);
  captureInput.addEventListener('change', onFile);

  actions.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'camera') openCamera();
    else if (a === 'gallery') fileInput.click();
    else if (a === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; openCamera(); }
    else if (a === 'stop') reset();
    else if (a === 'retake') reset();
    else if (a === 'shoot') {
      const c = captureFrame(video, facing === 'user');
      stopCamera(stream); stream = null;
      await setCanvas(c);
    }
  });

  return {
    getBlob: () => blob,
    getCanvas: () => canvas,
    scanning(on) {
      drop.querySelector('.scanline')?.remove();
      if (on) drop.insertAdjacentHTML('beforeend', '<div class="scanline"></div>');
      actions.classList.toggle('hidden', on);
    },
    destroy() { stopCamera(stream); if (img.src) URL.revokeObjectURL(img.src); },
  };
}
