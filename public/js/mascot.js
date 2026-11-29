// "Skully" – der Totenkopf mit Sonnenbrille. Reines SVG, animiert per CSS.
let uid = 0;
export function mascotSVG({ cls = 'mascot', talking = false } = {}) {
  const u = `m${++uid}`;
  return `
<svg class="${cls}${talking ? ' talking' : ''}" viewBox="0 0 200 220" role="img" aria-label="Skully, das ROAST ME AI Maskottchen">
  <defs>
    <radialGradient id="${u}bone" cx="45%" cy="35%" r="70%">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#efe6ff"/><stop offset="1" stop-color="#b9a6d6"/>
    </radialGradient>
    <linearGradient id="${u}lens" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2b0a3d"/><stop offset=".5" stop-color="#12031c"/><stop offset="1" stop-color="#ff2d55"/>
    </linearGradient>
    <linearGradient id="${u}flame" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#ff2d55"/><stop offset=".6" stop-color="#ff8a00"/><stop offset="1" stop-color="#ffe066"/>
    </linearGradient>
    <clipPath id="${u}clip"><path d="M40 92 h50 q6 0 6 6 v8 q0 22 -28 22 q-28 0 -28 -22 z M110 92 h50 v14 q0 22 -28 22 q-28 0 -28 -22 v-8 q0 -6 6 -6 z"/></clipPath>
  </defs>
  <!-- Flammen-Haare -->
  <g opacity=".95">
    <path d="M70 40 q-6 -24 12 -36 q-2 16 10 22 q2 -18 18 -24 q-6 18 6 28 q8 -10 6 -24 q18 14 8 40 z" fill="url(#${u}flame)">
      <animate attributeName="d" dur="1.2s" repeatCount="indefinite"
        values="M70 40 q-6 -24 12 -36 q-2 16 10 22 q2 -18 18 -24 q-6 18 6 28 q8 -10 6 -24 q18 14 8 40 z;
                M70 40 q-2 -26 16 -34 q-4 18 8 22 q4 -20 20 -22 q-8 18 4 28 q10 -12 4 -26 q20 16 10 42 z;
                M70 40 q-6 -24 12 -36 q-2 16 10 22 q2 -18 18 -24 q-6 18 6 28 q8 -10 6 -24 q18 14 8 40 z"/>
    </path>
  </g>
  <!-- Schädel -->
  <path d="M100 30 C52 30 26 62 26 104 c0 26 12 42 26 50 l4 18 h88 l4 -18 c14 -8 26 -24 26 -50 C174 62 148 30 100 30 z" fill="url(#${u}bone)" stroke="#2a1338" stroke-width="4"/>
  <path d="M48 70 q14 -26 46 -30" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/>
  <!-- Riss -->
  <path d="M138 48 l-8 14 l8 6 l-6 12" stroke="#2a1338" stroke-width="3" fill="none" stroke-linecap="round"/>
  <!-- Nase -->
  <path d="M100 128 l-9 14 q9 5 18 0 z" fill="#2a1338"/>
  <!-- Sonnenbrille -->
  <g>
    <path d="M24 90 h152 v6 h-16 v10 q0 24 -30 24 q-30 0 -30 -24 v-6 q0 -4 -4 -4 q-4 0 -4 4 v6 q0 24 -30 24 q-30 0 -30 -24 v-10 h-8 z" fill="#0b0210" stroke="#ff2d55" stroke-width="2.5"/>
    <path d="M40 92 h50 q6 0 6 6 v8 q0 22 -28 22 q-28 0 -28 -22 z M110 92 h50 v14 q0 22 -28 22 q-28 0 -28 -22 v-8 q0 -6 6 -6 z" fill="url(#${u}lens)"/>
    <g clip-path="url(#${u}clip)"><rect class="glint" x="60" y="80" width="14" height="60" fill="#fff" opacity=".8" transform="skewX(-25)"/></g>
  </g>
  <!-- Grinsender Kiefer -->
  <g class="jaw">
    <path d="M56 156 q44 22 88 0 l-4 22 q-40 18 -80 0 z" fill="url(#${u}bone)" stroke="#2a1338" stroke-width="4"/>
    <path d="M64 160 q36 16 72 0" stroke="#2a1338" stroke-width="3" fill="none"/>
    <g stroke="#2a1338" stroke-width="2.5"><line x1="76" y1="164" x2="76" y2="178"/><line x1="88" y1="167" x2="88" y2="181"/><line x1="100" y1="168" x2="100" y2="182"/><line x1="112" y1="167" x2="112" y2="181"/><line x1="124" y1="164" x2="124" y2="178"/></g>
  </g>
</svg>`;
}

/** Einfaches Logo-Icon (Totenkopf mini). */
export function logoSVG() {
  return mascotSVG({ cls: 'logo-skull' });
}
