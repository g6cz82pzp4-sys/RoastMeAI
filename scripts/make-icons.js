// Erzeugt App-Icons, Maskable-Icon und OG-Bild aus dem SVG-Maskottchen (benötigt Playwright/Chromium).
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'mascot.js'), 'utf8');
  const fnBody = src.slice(src.indexOf('export function mascotSVG'), src.indexOf('/** Einfaches Logo-Icon'));
  const mascotSVG = new Function(`let uid=0; ${fnBody.replace('export ', '')}; return mascotSVG;`)();
  const svg = mascotSVG({ cls: 'm' }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  const out = path.join(__dirname, '..', 'public', 'icons');
  fs.mkdirSync(out, { recursive: true });
  // Statisches SVG-Favicon
  fs.writeFileSync(path.join(out, 'icon.svg'), svg.replace(/<animate[\s\S]*?<\/animate>/g, '').replace(/<animate[^>]*\/>/g, ''));

  const browser = await chromium.launch();
  const page = await browser.newPage();
  const bg = 'radial-gradient(circle at 50% 40%, #3b0d2e 0%, #160620 55%, #07030b 100%)';
  async function shot(file, w, h, inner) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=Bungee&display=swap" rel="stylesheet"><style>
      *{margin:0}body{width:${w}px;height:${h}px;background:${bg};display:flex;align-items:center;justify-content:center;overflow:hidden;font-family:Bungee,Impact,sans-serif;color:#fff}
      .m{filter:drop-shadow(0 0 ${w / 30}px rgba(255,45,85,.7))} .glint{display:none}</style></head><body>${inner}</body></html>`);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, file) });
  }
  const m = (size) => svg.replace('<svg ', `<svg width="${size}" height="${size * 1.1}" `);
  await shot('icon-192.png', 192, 192, m(150));
  await shot('icon-512.png', 512, 512, m(400));
  await shot('maskable-512.png', 512, 512, m(300));
  await shot('og.png', 1200, 630, `<div style="display:flex;align-items:center;gap:40px">${m(380)}<div><div style="font-size:110px;line-height:.95;text-shadow:0 0 30px #ff2d55">ROAST ME<br><span style="color:#ff2d55">AI</span></div><div style="font-family:sans-serif;font-weight:800;font-size:30px;margin-top:20px;color:#d9c8f0">Dein Selfie. Deine Entscheidung.<br>Dein Untergang.</div></div></div>`);
  await browser.close();
  console.log('Icons erstellt in', out);
})();
