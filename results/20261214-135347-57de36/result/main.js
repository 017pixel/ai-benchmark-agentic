/* DUO — Interaktionen. Farben kommen ausschliesslich aus den zwei CSS-Variablen. */

const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const COL = { bg: '#0E0E0E', fg: '#CCFF00' };

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

/* ---------- Toast ---------- */
const toast = $('#toast');
let toastTimer = null;
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

/* ---------- Preloader ---------- */
const preloader = $('#preloader');
const preNum = $('#pre-num');
const preFill = $('#pre-fill');

function finishLoading() {
  document.body.classList.add('ready');
  document.body.classList.remove('loading');
  if (preloader) {
    preloader.classList.add('done');
    setTimeout(() => preloader.remove(), 900);
  }
}

if (RM) {
  finishLoading();
} else if (preloader) {
  let progress = 0;
  const step = () => {
    progress += Math.random() * 16 + 6;
    if (progress >= 100) {
      progress = 100;
      if (preNum) preNum.textContent = '100';
      if (preFill) preFill.style.width = '100%';
      setTimeout(finishLoading, 180);
      return;
    }
    if (preNum) preNum.textContent = String(Math.floor(progress));
    if (preFill) preFill.style.width = `${progress}%`;
    setTimeout(step, 70 + Math.random() * 70);
  };
  step();
  /* Sicherheitsnetz: der Lader darf nie haengen bleiben */
  setTimeout(finishLoading, 3500);
} else {
  document.body.classList.add('ready');
}

/* ---------- Buchstaben im Hero aufbrechen ---------- */
$$('[data-letters]').forEach((line) => {
  const text = line.textContent;
  line.textContent = '';
  [...text].forEach((ch) => {
    const span = document.createElement('span');
    span.className = 'char';
    span.textContent = ch;
    line.appendChild(span);
  });
});
const heroChars = $$('.hero-title .char').map((el) => ({ el, cur: 0, target: 0 }));

/* ---------- Woerter im Manifest aufbrechen ---------- */
$$('[data-words]').forEach((el) => {
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  words.forEach((word, i) => {
    const span = document.createElement('span');
    span.className = 'w';
    span.style.setProperty('--d', `${Math.min(i * 0.035, 1.1)}s`);
    span.textContent = word;
    el.appendChild(span);
    el.appendChild(document.createTextNode(' '));
  });
});
const statement = $('.statement');

/* ---------- Scroll-Reveals ---------- */
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
);
$$('.reveal').forEach((el) => revealObserver.observe(el));
if (statement) {
  const statementObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          statementObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.25 },
  );
  statementObserver.observe(statement);
}

/* ---------- Aktiver Navigationspunkt ---------- */
const navLinks = $$('#site-header nav a[data-nav]');
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        navLinks.forEach((link) => {
          link.classList.toggle('is-active', link.dataset.nav === entry.target.id);
        });
      }
    });
  },
  { rootMargin: '-38% 0px -52% 0px' },
);
['manifest', 'labor', 'arbeiten', 'zahlen'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) sectionObserver.observe(el);
});

/* ---------- Zaehlung der Zahlen ---------- */
function animateCount(el) {
  const target = Number(el.dataset.count || 0);
  if (RM || target === 0) {
    el.textContent = String(target);
    return;
  }
  const duration = 1300;
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.round(target * eased));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const countObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCount(entry.target);
        countObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.4 },
);
$$('[data-count]').forEach((el) => countObserver.observe(el));

/* ---------- Scroll-Fortschritt ---------- */
const progressFill = $('#progress-fill');
function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
  if (progressFill) progressFill.style.width = `${pct}%`;
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- Globale Mausposition + Sichtbarkeit ---------- */
const mouse = { x: -9999, y: -9999, heroX: -9999, heroY: -9999 };
let heroVisible = true;
let laborVisible = false;

const heroSection = $('.hero');
const heroCanvas = $('#hero-canvas');
const heroCtx = heroCanvas ? heroCanvas.getContext('2d') : null;

const laborSection = $('#labor');
const waveCanvas = $('#wave-canvas');
const waveCtx = waveCanvas ? waveCanvas.getContext('2d') : null;

new IntersectionObserver(
  (entries) => entries.forEach((e) => { heroVisible = e.isIntersecting; }),
  { threshold: 0 },
).observe(heroSection);
new IntersectionObserver(
  (entries) => entries.forEach((e) => { laborVisible = e.isIntersecting; }),
  { threshold: 0 },
).observe(laborSection);

window.addEventListener('mousemove', (event) => {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  const rect = heroSection.getBoundingClientRect();
  mouse.heroX = event.clientX - rect.left;
  mouse.heroY = event.clientY - rect.top;
}, { passive: true });

/* ---------- Cursor ---------- */
const cursorEl = $('#cursor');
const ringEl = $('#cursor-ring');
const cur = { x: -100, y: -100 };
const ring = { x: -100, y: -100, scale: 1 };
let cursorHot = false;

if (FINE_POINTER) {
  document.addEventListener('mouseover', (event) => {
    cursorHot = Boolean(event.target.closest('a, button, input, label, [data-hover]'));
    document.body.classList.toggle('cursor-hot', cursorHot);
  });
}

/* ---------- Magnetische Buttons ---------- */
if (FINE_POINTER && !RM) {
  $$('.magnetic').forEach((el) => {
    el.addEventListener('mousemove', (event) => {
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      el.style.transform = `translate(${dx * 0.18}px, ${dy * 0.28}px)`;
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = '';
    });
  });
}

/* ---------- Canvas-Groessen ---------- */
function fitCanvas(canvas, ctx) {
  if (!canvas || !ctx) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

/* Punktwelle im Hero */
let heroDots = [];
function buildHeroDots() {
  const size = fitCanvas(heroCanvas, heroCtx);
  if (!size) return;
  const gap = 34;
  heroDots = [];
  for (let x = gap / 2; x < size.w; x += gap) {
    for (let y = gap / 2; y < size.h; y += gap) {
      heroDots.push({ x, y, phase: (x + y) * 0.012 });
    }
  }
}

function drawHero(time) {
  if (!heroCtx || !heroCanvas || heroDots.length === 0) return;
  fitCanvas(heroCanvas, heroCtx);
  const rect = heroCanvas.getBoundingClientRect();
  heroCtx.fillStyle = COL.bg;
  heroCtx.fillRect(0, 0, rect.width, rect.height);
  heroCtx.fillStyle = COL.fg;
  const t = time * 0.0012;
  for (const dot of heroDots) {
    const wave = Math.sin(dot.x * 0.02 + t * 2 + dot.y * 0.008) * 7;
    let dx = dot.x;
    let dy = dot.y + wave;
    const distX = mouse.heroX - dot.x;
    const distY = mouse.heroY - dot.y;
    const dist = Math.hypot(distX, distY);
    if (dist < 150 && dist > 0.01) {
      const force = (1 - dist / 150) * 26;
      dx -= (distX / dist) * force;
      dy -= (distY / dist) * force;
    }
    const pulse = 1.6 + Math.max(0, Math.sin(dot.phase + t * 3)) * 1.5;
    heroCtx.beginPath();
    heroCtx.arc(dx, dy, pulse, 0, Math.PI * 2);
    heroCtx.fill();
  }
}

/* ---------- Labor-Logik ---------- */
const stage = $('#stage');
const stagePattern = $('#stage-pattern');
const stageRot = $('#stage-rot');
const stageReadout = $('#stage-readout');
const tileRange = $('#tile-range');
const angleRange = $('#angle-range');
const speedRange = $('#speed-range');
const tileOut = $('#tile-out');
const angleOut = $('#angle-out');
const speedOut = $('#speed-out');
const animToggle = $('#anim-toggle');
const swapBtn = $('#swap-btn');
const randomBtn = $('#random-btn');
const patternBtns = $$('.pattern-btn');

const labor = {
  pattern: 'dots',
  tile: 36,
  angle: 0,
  speed: 1,
  animate: false,
  swapped: false,
  wavePhase: 0,
};
const PATTERN_NAMES = {
  dots: 'Punkte',
  stripes: 'Streifen',
  checker: 'Karo',
  raster: 'Raster',
  waves: 'Wellen',
};

function applyLabor() {
  if (!stage) return;
  stage.dataset.pattern = labor.pattern;
  const isWaves = labor.pattern === 'waves';

  if (stagePattern) {
    stagePattern.className = `stage-pattern pat-${isWaves ? 'dots' : labor.pattern}${
      labor.animate && !isWaves ? ' is-animating' : ''
    }`;
    stagePattern.style.setProperty('--tile', `${labor.tile}px`);
    stagePattern.style.setProperty('--speed-dur', `${Math.max(0.6, 4 / labor.speed)}s`);
  }
  if (stageRot) {
    stageRot.style.transform = `rotate(${labor.angle}deg)`;
    stageRot.style.display = isWaves ? 'none' : '';
  }
  if (waveCanvas) waveCanvas.hidden = !isWaves;
  stage.classList.toggle('swapped', labor.swapped);

  patternBtns.forEach((btn) => {
    const active = btn.dataset.pattern === labor.pattern;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  if (tileRange) tileRange.value = String(labor.tile);
  if (angleRange) angleRange.value = String(labor.angle);
  if (speedRange) speedRange.value = String(Math.round(labor.speed * 10));
  if (tileOut) tileOut.textContent = `${labor.tile}px`;
  if (angleOut) angleOut.textContent = `${labor.angle}°`;
  if (speedOut) speedOut.textContent = `${labor.speed.toFixed(1).replace('.', ',')}×`;
  if (animToggle) {
    animToggle.setAttribute('aria-pressed', String(labor.animate));
    animToggle.textContent = labor.animate ? 'Bewegung: An' : 'Bewegung: Aus';
  }
  if (swapBtn) swapBtn.setAttribute('aria-pressed', String(labor.swapped));
  if (stageReadout) {
    stageReadout.textContent =
      `Muster: ${PATTERN_NAMES[labor.pattern]} · Kachel ${labor.tile}px · ` +
      `Winkel ${labor.angle}° · Farben: 2`;
  }
  if (isWaves) {
    fitCanvas(waveCanvas, waveCtx);
    drawWaves();
  }
}

function drawWaves() {
  if (!waveCtx || !waveCanvas || waveCanvas.hidden) return;
  const size = fitCanvas(waveCanvas, waveCtx);
  if (!size) return;
  const bg = labor.swapped ? COL.fg : COL.bg;
  const fg = labor.swapped ? COL.bg : COL.fg;
  waveCtx.fillStyle = bg;
  waveCtx.fillRect(0, 0, size.w, size.h);
  waveCtx.strokeStyle = fg;
  waveCtx.lineWidth = 3;
  const spacing = Math.max(14, labor.tile * 0.8);
  const amplitude = spacing * 0.45;
  const angleRad = (labor.angle * Math.PI) / 180;
  const cx = size.w / 2;
  const cy = size.h / 2;
  waveCtx.save();
  waveCtx.translate(cx, cy);
  waveCtx.rotate(angleRad);
  const diag = Math.hypot(size.w, size.h);
  for (let y = -diag / 2; y <= diag / 2; y += spacing) {
    waveCtx.beginPath();
    for (let x = -diag / 2; x <= diag / 2; x += 10) {
      const yy = y + Math.sin(x * 0.02 + labor.wavePhase + y * 0.015) * amplitude;
      if (x === -diag / 2) waveCtx.moveTo(x, yy);
      else waveCtx.lineTo(x, yy);
    }
    waveCtx.stroke();
  }
  waveCtx.restore();
}

function loadPattern(pattern, tile, angle) {
  if (PATTERN_NAMES[pattern]) labor.pattern = pattern;
  if (Number.isFinite(tile)) labor.tile = Math.min(84, Math.max(14, tile));
  if (Number.isFinite(angle)) labor.angle = Math.min(60, Math.max(-60, angle));
  applyLabor();
}

patternBtns.forEach((btn) => {
  btn.addEventListener('click', () => loadPattern(btn.dataset.pattern));
});

tileRange?.addEventListener('input', () => {
  labor.tile = Number(tileRange.value);
  applyLabor();
});
angleRange?.addEventListener('input', () => {
  labor.angle = Number(angleRange.value);
  applyLabor();
});
speedRange?.addEventListener('input', () => {
  labor.speed = Number(speedRange.value) / 10;
  applyLabor();
});
animToggle?.addEventListener('click', () => {
  labor.animate = !labor.animate;
  applyLabor();
  showToast(labor.animate ? 'Muster bewegt sich — mit genau zwei Farben.' : 'Bewegung angehalten.');
});
swapBtn?.addEventListener('click', () => {
  labor.swapped = !labor.swapped;
  applyLabor();
  showToast(labor.swapped ? 'Musterfarben getauscht. Immer noch genau zwei.' : 'Musterfarben zurückgesetzt.');
});
randomBtn?.addEventListener('click', () => {
  const keys = Object.keys(PATTERN_NAMES);
  labor.pattern = keys[Math.floor(Math.random() * keys.length)];
  labor.tile = 18 + Math.floor(Math.random() * 32) * 2;
  labor.angle = Math.floor(Math.random() * 25 - 12) * 5;
  labor.animate = Math.random() > 0.45;
  labor.speed = 0.6 + Math.random() * 1.8;
  applyLabor();
  showToast(`Zufallsmuster: ${PATTERN_NAMES[labor.pattern]} — zwei Farben, versprochen.`);
});

/* Plakate ins Labor laden */
$$('.exhibit').forEach((tile) => {
  tile.addEventListener('click', () => {
    loadPattern(
      tile.dataset.pattern,
      Number(tile.dataset.tile),
      Number(tile.dataset.angle),
    );
    document.getElementById('labor')?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
    showToast(`„${PATTERN_NAMES[tile.dataset.pattern]}“ geladen — jetzt verstellen.`);
  });
});

/* ---------- Kopier-Buttons ---------- */
async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  showToast(message);
}
$$('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', () => {
    copyText(btn.dataset.copy, `${btn.dataset.copy} kopiert — eine von genau zwei Farben.`);
  });
});
$('#copy-cmd')?.addEventListener('click', () => {
  copyText('npm run audit:colors', 'Befehl kopiert. Er zählt jede Farbe im Code.');
});

/* ---------- Farben global drehen ---------- */
$('#invert-btn')?.addEventListener('click', (event) => {
  const inverted = document.body.classList.toggle('inverted');
  event.currentTarget.setAttribute('aria-pressed', String(inverted));
  const tmp = COL.bg;
  COL.bg = COL.fg;
  COL.fg = tmp;
  drawHero(performance.now());
  drawWaves();
  showToast(inverted
    ? 'Farben gedreht — der Bestand bleibt bei exakt zwei.'
    : 'Zurückgedreht — immer noch exakt zwei Farben.');
});

/* ---------- Stage-Neigung ---------- */
const stageTilt = $('#stage-tilt');
const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
if (stage && stageTilt && FINE_POINTER && !RM) {
  stage.addEventListener('mousemove', (event) => {
    const rect = stage.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    tilt.tx = nx * 10;
    tilt.ty = -ny * 8;
  });
  stage.addEventListener('mouseleave', () => {
    tilt.tx = 0;
    tilt.ty = 0;
  });
}

function renderTilt() {
  if (!stageTilt || RM) return;
  tilt.x += (tilt.tx - tilt.x) * 0.12;
  tilt.y += (tilt.ty - tilt.y) * 0.12;
  stageTilt.style.transform =
    `perspective(950px) rotateX(${tilt.y.toFixed(2)}deg) rotateY(${tilt.x.toFixed(2)}deg)`;
}

/* ---------- Hero-Buchstaben-Welle ---------- */
function renderHeroChars() {
  if (RM) return;
  for (const item of heroChars) {
    const rect = item.el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(mouse.x - cx, mouse.y - cy);
    item.target = Math.max(0, 1 - dist / 230);
  }
  for (const item of heroChars) {
    item.cur += (item.target - item.cur) * 0.16;
    const lift = item.cur * -20;
    const stretch = 1 + item.cur * 0.28;
    item.el.style.transform = `translateY(${lift.toFixed(1)}px) scaleY(${stretch.toFixed(3)})`;
  }
}

/* ---------- Cursor zeichnen ---------- */
function renderCursor() {
  if (!FINE_POINTER || !cursorEl || !ringEl) return;
  cur.x += (mouse.x - cur.x) * 0.35;
  cur.y += (mouse.y - cur.y) * 0.35;
  ring.x += (mouse.x - ring.x) * 0.16;
  ring.y += (mouse.y - ring.y) * 0.16;
  cursorEl.style.transform =
    `translate(${cur.x}px, ${cur.y}px) rotate(45deg) scale(${cursorHot ? 0.7 : 1})`;
  ringEl.style.transform = `translate(${ring.x}px, ${ring.y}px)`;
}

/* ---------- Zentrale Animationsschleife ---------- */
function loop(time) {
  renderCursor();
  renderTilt();
  if (heroVisible) {
    if (!RM) {
      drawHero(time);
      renderHeroChars();
    }
  }
  if (labor.pattern === 'waves' && laborVisible && !waveCanvas?.hidden) {
    labor.wavePhase += 0.03 * labor.speed;
    drawWaves();
  }
  requestAnimationFrame(loop);
}

/* ---------- Start / Resize ---------- */
function onResize() {
  buildHeroDots();
  drawHero(performance.now());
  if (labor.pattern === 'waves') drawWaves();
}
window.addEventListener('resize', onResize);

applyLabor();
buildHeroDots();
drawHero(performance.now());
requestAnimationFrame(loop);
