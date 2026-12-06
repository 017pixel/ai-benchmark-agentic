// Benutzeroberfläche: HUD, Hotbar, Dialoge, Menüs, Titelbildschirm.
import { clamp, clockString } from './util.js';
import { ITEMS, RECIPES, itemDef, itemName } from './items.js';
import { NPC_DATA, xpNeeded } from './entities.js';

const FONT = "ui-monospace, 'Cascadia Code', Menlo, Consolas, monospace";

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, opts = {}) {
  const r = opts.r ?? 8;
  ctx.save();
  if (opts.shadow !== false) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
  }
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = opts.fill || 'rgba(12,14,22,0.88)';
  ctx.fill();
  ctx.restore();
  if (opts.border !== false) {
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.strokeStyle = opts.border || 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function text(ctx, str, x, y, opts = {}) {
  const size = opts.size ?? 13;
  const weight = opts.weight ?? 'normal';
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'alphabetic';
  ctx.globalAlpha = opts.alpha ?? 1;
  if (opts.shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(str, x + 1, y + 1);
  }
  ctx.fillStyle = opts.color || '#ebe6d8';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function spacedText(ctx, str, cx, y, size, color, spacing = 6, weight = 'bold') {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  const widths = [...str].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (str.length - 1);
  let x = cx - total / 2;
  ctx.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    ctx.fillText(str[i], x, y);
    x += widths[i] + spacing;
  }
  ctx.restore();
}

function wrapText(ctx, str, maxWidth, size = 13) {
  ctx.save();
  ctx.font = `${size}px ${FONT}`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

function button(game, ctx, x, y, w, h, label, action, opts = {}) {
  const m = game.input.mouse;
  const hover = !opts.disabled && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  const primary = opts.primary;
  ctx.save();
  roundRect(ctx, x, y, w, h, opts.r ?? 6);
  if (opts.disabled) ctx.fillStyle = 'rgba(255,255,255,0.025)';
  else if (hover) ctx.fillStyle = primary ? 'rgba(255,207,106,0.24)' : 'rgba(255,255,255,0.11)';
  else ctx.fillStyle = primary ? 'rgba(255,207,106,0.13)' : 'rgba(255,255,255,0.055)';
  ctx.fill();
  ctx.strokeStyle = opts.disabled
    ? 'rgba(255,255,255,0.06)'
    : primary
      ? 'rgba(255,207,106,0.6)'
      : hover
        ? 'rgba(255,255,255,0.32)'
        : 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, opts.r ?? 6);
  ctx.stroke();
  ctx.restore();
  text(ctx, label, x + w / 2, y + h / 2 + 4.5, {
    size: opts.size ?? 13,
    align: 'center',
    color: opts.disabled ? 'rgba(235,230,216,0.3)' : primary ? '#ffe1a0' : '#ebe6d8',
    weight: primary ? 'bold' : 'normal',
  });
  game.uiButtons.push({ x, y, w, h, action, disabled: !!opts.disabled });
}

function icon(tex, id, ctx, x, y, size = 24) {
  const t = tex.items[id];
  if (!t) return;
  ctx.drawImage(t, Math.round(x), Math.round(y), size, size);
}

// ------------------------------------------------------------------ HUD
export function drawHUD(ctx, game, tex, w, h) {
  const p = game.player;
  const m = game.input.mouse;
  const pad = 18;

  // Herzen / Kreativ-Badge
  if (game.mode === 'survival') {
    const perHeart = 10;
    const count = clamp(Math.ceil(p.maxHp / perHeart), 1, 20);
    const full = Math.floor(p.hp / perHeart);
    const rest = p.hp - full * perHeart;
    const scale = 1.5;
    for (let i = 0; i < count; i++) {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const t = i < full ? tex.ui.heartFull : i === full && rest >= perHeart * 0.5 ? tex.ui.heartHalf : tex.ui.heartEmpty;
      ctx.drawImage(t, pad + col * 11 * scale, pad + row * 10 * scale, 11 * scale, 10 * scale);
    }
    text(ctx, `${Math.ceil(p.hp)} / ${p.maxHp}`, pad + 2, pad + Math.ceil(count / 10) * 10 * scale + 14, {
      size: 11,
      color: 'rgba(235,230,216,0.75)',
    });
  } else {
    panel(ctx, pad, pad, 150, 30, { r: 6, fill: 'rgba(12,14,22,0.7)' });
    text(ctx, 'Kreativ · Flug', pad + 12, pad + 20, { size: 12, color: '#8ae8d8', weight: 'bold' });
  }

  // Modus + Uhr
  const badgeY = pad + (game.mode === 'survival' ? 50 : 38);
  panel(ctx, pad, badgeY, 236, 24, { r: 6, fill: 'rgba(12,14,22,0.62)', border: 'rgba(255,255,255,0.08)' });
  text(ctx, game.mode === 'survival' ? 'Überleben' : 'Kreativ', pad + 10, badgeY + 16, {
    size: 11,
    weight: 'bold',
    color: game.mode === 'survival' ? '#ffb0a0' : '#8ae8d8',
  });
  const clockIcon = game.isNight ? tex.ui.moon : tex.ui.sun;
  ctx.drawImage(clockIcon, pad + 92, badgeY + 3, 18, 18);
  text(ctx, `Tag ${game.dayCount} · ${clockString(game.dayPhase)}`, pad + 116, badgeY + 16, {
    size: 11,
    color: 'rgba(235,230,216,0.8)',
  });

  // Auftrag
  const quest = game.activeQuest();
  if (quest) {
    const qw = 236;
    const qx = w - qw - pad;
    panel(ctx, qx, pad, qw, 56, { r: 6, fill: 'rgba(12,14,22,0.62)', border: 'rgba(255,255,255,0.08)' });
    text(ctx, 'Auftrag', qx + 10, pad + 16, { size: 10, color: '#ffcf6a', weight: 'bold' });
    text(ctx, quest.text, qx + 10, pad + 32, { size: 11, color: '#ebe6d8' });
    if (quest.goal > 1) {
      const ratio = clamp(quest.progress / quest.goal, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(qx + 10, pad + 42, qw - 20, 4);
      ctx.fillStyle = '#ffcf6a';
      ctx.fillRect(qx + 10, pad + 42, (qw - 20) * ratio, 4);
      text(ctx, `${Math.min(quest.progress, quest.goal)}/${quest.goal}`, qx + qw - 10, pad + 38, {
        size: 9,
        align: 'right',
        color: 'rgba(235,230,216,0.6)',
      });
    }
  }

  // PvP-Punktestand
  if (game.pvp) {
    const y = pad + (quest ? 66 : 0);
    panel(ctx, w - 236 - pad, y, 236, 28, { r: 6, fill: 'rgba(30,10,16,0.7)', border: 'rgba(255,120,140,0.25)' });
    text(ctx, `PvP · Du ${game.pvpKills} : ${game.pvpDeaths} Rivale`, w - 236 - pad + 12, y + 18, {
      size: 11,
      color: '#ffb0b0',
      weight: 'bold',
    });
  }

  // Tiefe / Biom
  const depth = Math.round((game.player.cy - game.world.surfaceY(Math.floor(game.player.cx / 16)) * 16) / 16);
  if (depth > 3) {
    text(ctx, `${game.biomeName()} · Tiefe ${depth} m`, w - pad, h - 96, {
      size: 11,
      align: 'right',
      color: 'rgba(235,230,216,0.5)',
      shadow: true,
    });
  }

  // Boss-Leiste
  if (game.boss && !game.boss.dead) {
    const bw = Math.min(520, w - 160);
    const bx = w / 2 - bw / 2;
    const by = 22;
    panel(ctx, bx - 8, by - 6, bw + 16, 48, { r: 6, fill: 'rgba(16,8,24,0.72)', border: 'rgba(200,140,255,0.3)' });
    text(ctx, game.boss.name, w / 2, by + 12, { size: 12, align: 'center', color: '#e0c0ff', weight: 'bold' });
    const ratio = clamp(game.boss.hp / game.boss.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(bx, by + 20, bw, 10);
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#8a3aff');
    grad.addColorStop(1, '#ff5a8a');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by + 20, bw * ratio, 10);
    for (let i = 1; i < 10; i++) {
      ctx.fillStyle = 'rgba(16,8,24,0.5)';
      ctx.fillRect(bx + (bw / 10) * i, by + 20, 1, 10);
    }
  }

  // Hotbar
  const slots = 10;
  const slotSize = clamp(Math.floor(w / 30), 34, 46);
  const gap = 4;
  const totalW = slots * slotSize + (slots - 1) * gap;
  const hx = w / 2 - totalW / 2;
  const hy = h - slotSize - 24;
  for (let i = 0; i < slots; i++) {
    const x = hx + i * (slotSize + gap);
    const selected = i === p.selected;
    const sy = selected ? hy - 4 : hy;
    panel(ctx, x, sy, slotSize, slotSize, {
      r: 5,
      fill: selected ? 'rgba(40,34,20,0.9)' : 'rgba(12,14,22,0.78)',
      border: selected ? 'rgba(255,207,106,0.8)' : 'rgba(255,255,255,0.1)',
      shadow: selected,
    });
    const slot = p.inventory[i];
    if (slot) {
      const t = tex.items[slot.id];
      const s = slotSize - 12;
      if (t) ctx.drawImage(t, x + 6, sy + 6, s, s);
      if (slot.count > 1) {
        text(ctx, String(slot.count), x + slotSize - 4, sy + slotSize - 4, {
          size: 9,
          align: 'right',
          color: '#f0ead8',
          shadow: true,
        });
      }
    }
    text(ctx, String((i + 1) % 10), x + 3, sy + 9, { size: 8, color: 'rgba(235,230,216,0.35)' });
  }
  // Ausgewählter Gegenstand
  const sel = p.inventory[p.selected];
  if (sel) {
    text(ctx, itemName(sel.id), w / 2, hy - 12, {
      size: 11,
      align: 'center',
      color: 'rgba(235,230,216,0.8)',
      shadow: true,
    });
  }

  // XP-Leiste
  const barW = totalW;
  const barY = h - 16;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(hx, barY, barW, 5);
  const xpRatio = clamp(p.xp / xpNeeded(p.level), 0, 1);
  const grad = ctx.createLinearGradient(hx, 0, hx + barW, 0);
  grad.addColorStop(0, '#6ad8c8');
  grad.addColorStop(1, '#b06aff');
  ctx.fillStyle = grad;
  ctx.fillRect(hx, barY, barW * xpRatio, 5);
  text(ctx, `Lv ${p.level}`, hx - 8, barY + 5, { size: 10, align: 'right', color: 'rgba(235,230,216,0.6)' });

  // Interaktionshinweis
  if (game.prompt) {
    text(ctx, game.prompt, w / 2, hy - 32, {
      size: 12,
      align: 'center',
      color: '#ffe1a0',
      shadow: true,
    });
  }

  // Toasts
  let toastY = h - 130;
  for (let i = game.toasts.length - 1; i >= 0; i--) {
    const t = game.toasts[i];
    const alpha = clamp(t.life / 0.5, 0, 1);
    ctx.globalAlpha = alpha;
    const tw = ctx.measureText ? Math.max(160, t.text.length * 7 + 24) : 200;
    panel(ctx, w / 2 - tw / 2, toastY - 16, tw, 24, { r: 5, fill: 'rgba(12,14,22,0.8)', border: 'rgba(255,255,255,0.1)' });
    text(ctx, t.text, w / 2, toastY, { size: 11, align: 'center', color: t.color || '#ebe6d8' });
    ctx.globalAlpha = 1;
    toastY -= 30;
  }

  // Fadenkreuz
  if (!game.menu && !game.dialogue && game.state === 'playing') {
    const mx = Math.round(m.x);
    const my = Math.round(m.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx - 7, my);
    ctx.lineTo(mx - 3, my);
    ctx.moveTo(mx + 3, my);
    ctx.lineTo(mx + 7, my);
    ctx.moveTo(mx, my - 7);
    ctx.lineTo(mx, my - 3);
    ctx.moveTo(mx, my + 3);
    ctx.lineTo(mx, my + 7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,230,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx - 7, my);
    ctx.lineTo(mx - 3, my);
    ctx.moveTo(mx + 3, my);
    ctx.lineTo(mx + 7, my);
    ctx.moveTo(mx, my - 7);
    ctx.lineTo(mx, my - 3);
    ctx.moveTo(mx, my + 3);
    ctx.lineTo(mx, my + 7);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,248,230,0.9)';
    ctx.fillRect(mx, my, 1, 1);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ Dialog
export function drawDialogue(ctx, game, tex, w, h) {
  const d = game.dialogue;
  if (!d) return;
  const npc = d.npc;
  const data = NPC_DATA[npc.id];
  const pw = Math.min(760, w - 60);
  const ph = 150;
  const px = w / 2 - pw / 2;
  const py = h - ph - 90;
  panel(ctx, px, py, pw, ph, { fill: 'rgba(12,14,22,0.94)', border: 'rgba(255,207,106,0.28)', r: 8 });

  // Porträt
  const ps = 86;
  const pxx = px + 18;
  const pyy = py + 18;
  panel(ctx, pxx, pyy, ps, ps, { fill: 'rgba(30,26,38,0.9)', border: 'rgba(255,255,255,0.1)', r: 6, shadow: false });
  drawPortrait(ctx, npc.id, pxx + ps / 2, pyy + ps - 8, 3.1);

  // Name
  text(ctx, data.name, px + ps + 38, py + 32, { size: 15, weight: 'bold', color: '#ffe1a0' });
  text(ctx, data.title, px + ps + 38, py + 50, { size: 10, color: 'rgba(235,230,216,0.5)' });

  const full = d.pages[d.page] || '';
  const visible = full.slice(0, Math.floor(d.chars));
  const lines = wrapText(ctx, visible, pw - ps - 70, 14);
  lines.forEach((line, i) => {
    text(ctx, line, px + ps + 38, py + 74 + i * 21, { size: 14, color: '#ebe6d8' });
  });

  const done = d.chars >= full.length;
  text(ctx, done ? 'E oder Klick · weiter' : 'E · Text überspringen', px + pw - 18, py + ph - 14, {
    size: 10,
    align: 'right',
    color: 'rgba(235,230,216,0.45)',
  });
  if (done) {
    text(ctx, '▼', px + pw - 20, py + 36, { size: 12, color: '#ffcf6a' });
  }
}

function drawPortrait(ctx, npcId, cx, feetY, scale) {
  const d = NPC_DATA[npcId];
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(feetY));
  ctx.scale(scale, scale);
  // Schultern
  ctx.fillStyle = d.shirt;
  ctx.fillRect(-8, -8, 16, 8);
  ctx.fillStyle = d.pants;
  ctx.fillRect(-3, -2, 6, 3);
  // Kopf
  ctx.fillStyle = d.skin;
  ctx.fillRect(-5, -22, 10, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(-5, -10, 10, 2);
  // Augen
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-3, -17, 2, 2);
  ctx.fillRect(1, -17, 2, 2);
  ctx.fillStyle = '#2a2030';
  ctx.fillRect(-3, -17, 1, 2);
  ctx.fillRect(1, -17, 1, 2);
  // Mund
  ctx.fillStyle = 'rgba(120,60,50,0.6)';
  ctx.fillRect(-1, -12, 3, 1);
  // Haare / Kopfbedeckung
  if (d.hat === 'helmet') {
    ctx.fillStyle = '#8a8a9a';
    ctx.fillRect(-6, -25, 12, 4);
    ctx.fillRect(-6, -22, 2, 5);
    ctx.fillRect(4, -22, 2, 5);
    ctx.fillStyle = '#5a5a6a';
    ctx.fillRect(-6, -22, 12, 1);
  } else if (d.hat === 'bandana') {
    ctx.fillStyle = '#d84a6a';
    ctx.fillRect(-6, -24, 12, 3);
    ctx.fillRect(-6, -22, 2, 3);
  } else {
    ctx.fillStyle = d.hair;
    ctx.fillRect(-5, -25, 10, 3);
    ctx.fillRect(-5, -23, 3, 5);
    ctx.fillRect(2, -23, 3, 2);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ Menüs
export function drawMenus(ctx, game, tex, w, h) {
  const menu = game.menu;
  if (!menu) return;

  // Abdunkeln
  ctx.fillStyle = menu === 'help' || menu === 'craft' || menu === 'palette' ? 'rgba(5,7,14,0.72)' : 'rgba(5,7,14,0.55)';
  ctx.fillRect(0, 0, w, h);

  if (menu === 'pause') {
    const pw = 380;
    const ph = 434;
    const px = w / 2 - pw / 2;
    const py = h / 2 - ph / 2;
    panel(ctx, px, py, pw, ph);
    text(ctx, 'Pause', px + pw / 2, py + 44, { size: 22, align: 'center', weight: 'bold', color: '#ffe1a0' });
    text(ctx, 'TERRAKERN', px + pw / 2, py + 62, { size: 9, align: 'center', color: 'rgba(235,230,216,0.35)' });
    const bw = pw - 56;
    let by = py + 86;
    const gap = 45;
    button(game, ctx, px + 28, by, bw, 34, 'Weiterspielen', 'resume', { primary: true });
    by += gap;
    button(game, ctx, px + 28, by, bw, 34, 'Bauen & Rezepte', 'menu:craft');
    by += gap;
    button(game, ctx, px + 28, by, bw, 34, 'Speichern', 'menu:save');
    by += gap;
    button(game, ctx, px + 28, by, bw, 34, 'Laden', 'menu:load');
    by += gap;
    button(game, ctx, px + 28, by, bw, 34, 'Steuerung', 'menu:help');
    by += gap;
    button(game, ctx, px + 28, by, bw, 34, game.audio.muted ? 'Ton: aus' : 'Ton: an', 'toggleMute');
    by += gap;
    button(game, ctx, px + 28, by, bw, 34, 'Zum Titelbildschirm', 'toTitle');
    text(ctx, 'Esc · schließen', px + pw / 2, py + ph - 16, { size: 10, align: 'center', color: 'rgba(235,230,216,0.35)' });
    return;
  }

  if (menu === 'save' || menu === 'load') {
    const isSave = menu === 'save';
    const pw = Math.min(640, w - 80);
    const ph = 356;
    const px = w / 2 - pw / 2;
    const py = h / 2 - ph / 2;
    panel(ctx, px, py, pw, ph);
    text(ctx, isSave ? 'Welt speichern' : 'Welt laden', px + 28, py + 40, { size: 20, weight: 'bold', color: '#ffe1a0' });
    text(ctx, 'Welten liegen im localStorage deines Browsers.', px + 28, py + 60, { size: 11, color: 'rgba(235,230,216,0.5)' });
    for (let i = 0; i < 3; i++) {
      const save = game.slots[i];
      const y = py + 78 + i * 72;
      panel(ctx, px + 24, y, pw - 48, 60, {
        r: 6,
        fill: 'rgba(255,255,255,0.04)',
        border: i === game.currentSlot ? 'rgba(255,207,106,0.4)' : 'rgba(255,255,255,0.08)',
        shadow: false,
      });
      text(ctx, `Slot ${i + 1}${i === game.currentSlot ? ' · aktuell' : ''}`, px + 38, y + 20, {
        size: 12,
        weight: 'bold',
        color: i === game.currentSlot ? '#ffe1a0' : '#ebe6d8',
      });
      text(ctx, save ? game.slotSummary(save) : 'Leer', px + 38, y + 40, {
        size: 10,
        color: save ? 'rgba(235,230,216,0.6)' : 'rgba(235,230,216,0.3)',
      });
      if (isSave) {
        button(game, ctx, px + pw - 160, y + 14, 120, 32, save ? 'Überschreiben' : 'Speichern', `saveSlot:${i}`, { size: 11 });
      } else {
        button(game, ctx, px + pw - 160, y + 14, 88, 32, 'Laden', `loadSlot:${i}`, { disabled: !save, size: 11 });
        if (save) button(game, ctx, px + pw - 66, y + 14, 30, 32, '✕', `deleteSlot:${i}`, { size: 11 });
      }
    }
    button(game, ctx, px + 24, py + ph - 48, 120, 30, 'Zurück', 'menu:pause', { size: 11 });
    return;
  }

  if (menu === 'help') {
    const pw = Math.min(680, w - 60);
    const ph = 476;
    const px = w / 2 - pw / 2;
    const py = h / 2 - ph / 2;
    panel(ctx, px, py, pw, ph);
    text(ctx, 'Steuerung', px + 28, py + 42, { size: 20, weight: 'bold', color: '#ffe1a0' });
    const rows = [
      ['A / D', 'Laufen'],
      ['Leertaste', 'Springen · Kreativ: fliegen'],
      ['S', 'Kreativ: sinken'],
      ['Linke Maus', 'Abbauen / Angreifen'],
      ['Rechte Maus', 'Block platzieren'],
      ['1 – 0 / Mausrad', 'Hotbar wählen'],
      ['E', 'Mit NPCs sprechen · Altar benutzen'],
      ['M', 'Survival / Kreativ umschalten'],
      ['P', 'PvP-Duell starten oder beenden'],
      ['F', 'Bauen & Rezepte'],
      ['I', 'Inventar / Kreativ-Palette'],
      ['H', 'Hilfe im Spiel'],
      ['Esc', 'Pause'],
    ];
    const half = Math.ceil(rows.length / 2);
    rows.forEach(([key, desc], i) => {
      const col = Math.floor(i / half);
      const row = i % half;
      const x = px + 28 + col * (pw / 2 - 14);
      const y = py + 78 + row * 30;
      text(ctx, key, x, y, { size: 11, color: '#8ae8d8', weight: 'bold' });
      text(ctx, desc, x + 122, y, { size: 11, color: '#ebe6d8' });
    });
    button(game, ctx, px + pw - 148, py + ph - 48, 120, 30, 'Zurück', 'menu:pause', { size: 11 });
    return;
  }

  if (menu === 'craft') {
    const pw = Math.min(820, w - 60);
    const ph = Math.min(560, h - 80);
    const px = w / 2 - pw / 2;
    const py = h / 2 - ph / 2;
    panel(ctx, px, py, pw, ph);
    text(ctx, 'Bauen & Rezepte', px + 26, py + 38, { size: 20, weight: 'bold', color: '#ffe1a0' });
    text(ctx, 'Klicke ein Rezept, um es herzustellen.', px + 26, py + 58, { size: 11, color: 'rgba(235,230,216,0.5)' });
    const cols = 2;
    const cw = (pw - 52 - 16) / cols;
    const ch = 46;
    RECIPES.forEach((recipe, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = px + 26 + col * (cw + 16);
      const y = py + 74 + row * (ch + 5);
      if (y + ch > py + ph - 52) return;
      const can = recipe.in.every((r) => game.player.inventory.some((s) => s && s.id === r.id && s.count >= r.count));
      const m = game.input.mouse;
      const hover = m.x >= x && m.x <= x + cw && m.y >= y && m.y <= y + ch;
      roundRect(ctx, x, y, cw, ch, 5);
      ctx.fillStyle = can ? (hover ? 'rgba(255,207,106,0.12)' : 'rgba(255,255,255,0.05)') : 'rgba(255,255,255,0.025)';
      ctx.fill();
      ctx.strokeStyle = can ? (hover ? 'rgba(255,207,106,0.55)' : 'rgba(255,255,255,0.14)') : 'rgba(255,255,255,0.05)';
      ctx.stroke();
      ctx.globalAlpha = can ? 1 : 0.4;
      icon(tex, recipe.out.id, ctx, x + 8, y + ch / 2 - 12, 24);
      text(ctx, itemName(recipe.out.id), x + 40, y + 19, { size: 11, weight: 'bold' });
      const cost = recipe.in.map((r) => `${r.count}× ${itemName(r.id)}`).join('  ');
      text(ctx, cost, x + 40, y + 33, { size: 9, color: 'rgba(235,230,216,0.55)' });
      if (recipe.out.count > 1) text(ctx, `+${recipe.out.count}`, x + cw - 10, y + 19, { size: 9, align: 'right', color: '#8ae8d8' });
      ctx.globalAlpha = 1;
      game.uiButtons.push({ x, y, w: cw, h: ch, action: `craft:${i}`, disabled: !can });
    });
    button(game, ctx, px + pw - 146, py + ph - 44, 120, 30, 'Schließen', 'menu:pause', { size: 11 });
    return;
  }

  if (menu === 'palette') {
    if (game.mode === 'creative') {
      const blocks = Object.entries(ITEMS).filter(([, d]) => d.kind === 'block');
      const cols = 8;
      const cell = 46;
      const gap = 8;
      const rows = Math.ceil(blocks.length / cols);
      const pw = Math.min(cols * (cell + gap) + 32, w - 60);
      const ph = rows * (cell + gap) + 132;
      const px = w / 2 - pw / 2;
      const py = h / 2 - ph / 2;
      panel(ctx, px, py, pw, ph);
      text(ctx, 'Kreativ-Palette', px + 24, py + 36, { size: 20, weight: 'bold', color: '#ffe1a0' });
      text(ctx, 'Klicke einen Block für den gewählten Hotbar-Slot.', px + 24, py + 56, {
        size: 10,
        color: 'rgba(235,230,216,0.5)',
      });
      blocks.forEach(([id, def], i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = px + 24 + col * (cell + gap);
        const y = py + 72 + row * (cell + gap);
        const m = game.input.mouse;
        const hover = m.x >= x && m.x <= x + cell && m.y >= y && m.y <= y + cell;
        roundRect(ctx, x, y, cell, cell, 5);
        ctx.fillStyle = hover ? 'rgba(255,207,106,0.16)' : 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = hover ? 'rgba(255,207,106,0.6)' : 'rgba(255,255,255,0.12)';
        ctx.stroke();
        icon(tex, id, ctx, x + 10, y + 10, 26);
        if (hover) text(ctx, def.name, x + cell / 2, y - 3, { size: 9, align: 'center', color: '#ffe1a0' });
        game.uiButtons.push({ x, y, w: cell, h: cell, action: `palette:${id}` });
      });
      button(game, ctx, px + pw - 146, py + ph - 42, 120, 30, 'Schließen', 'menu:pause', { size: 11 });
    } else {
      const cols = 10;
      const cell = 42;
      const gap = 6;
      const pw = Math.min(cols * (cell + gap) + 30, w - 60);
      const ph = 3 * (cell + gap) + 136;
      const px = w / 2 - pw / 2;
      const py = h / 2 - ph / 2;
      panel(ctx, px, py, pw, ph);
      text(ctx, 'Inventar', px + 24, py + 36, { size: 20, weight: 'bold', color: '#ffe1a0' });
      text(ctx, `Klicke einen Gegenstand, um ihn in Hotbar-Slot ${(game.player.selected + 1) % 10} zu legen.`, px + 24, py + 56, {
        size: 10,
        color: 'rgba(235,230,216,0.5)',
      });
      for (let i = 0; i < 30; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = px + 20 + col * (cell + gap);
        const y = py + 72 + row * (cell + gap);
        const slot = game.player.inventory[i];
        const isHotbar = i < 10;
        const isSelected = i === game.player.selected;
        const m = game.input.mouse;
        const hover = m.x >= x && m.x <= x + cell && m.y >= y && m.y <= y + cell;
        roundRect(ctx, x, y, cell, cell, 4);
        ctx.fillStyle = isSelected ? 'rgba(255,207,106,0.16)' : hover ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)';
        ctx.fill();
        ctx.strokeStyle = isSelected ? 'rgba(255,207,106,0.7)' : isHotbar ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.09)';
        ctx.stroke();
        if (slot) {
          icon(tex, slot.id, ctx, x + 8, y + 8, 26);
          if (slot.count > 1) text(ctx, String(slot.count), x + cell - 3, y + cell - 4, { size: 8, align: 'right', color: '#f0ead8' });
          if (hover) {
            const label = `${itemName(slot.id)}${slot.count > 1 ? ` × ${slot.count}` : ''}`;
            text(ctx, label, x + cell / 2, y - 4, { size: 9, align: 'center', color: '#ffe1a0' });
          }
          game.uiButtons.push({ x, y, w: cell, h: cell, action: `swap:${i}` });
        }
        if (isHotbar) text(ctx, String((i + 1) % 10), x + 3, y + 9, { size: 7, color: 'rgba(235,230,216,0.4)' });
      }
      text(ctx, 'F · Rezepte  ·  Hotbar-Slots sind die ersten zehn', px + 24, py + ph - 62, {
        size: 10,
        color: 'rgba(235,230,216,0.45)',
      });
      button(game, ctx, px + pw - 146, py + ph - 42, 120, 30, 'Schließen', 'menu:pause', { size: 11 });
    }
    return;
  }
}

// ------------------------------------------------------------------ Titel & Tod
export function drawTitleScreen(ctx, game, tex, w, h) {
  const cx = w / 2;
  const titleY = h * 0.31;

  // Emblem
  const eye = tex.mobs.bossEye;
  const emblemSize = 96;
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.translate(cx, titleY - 84);
  ctx.drawImage(eye, -emblemSize / 2, -emblemSize / 2, emblemSize, emblemSize);
  ctx.restore();

  spacedText(ctx, 'TERRAKERN', cx, titleY, Math.min(72, w / 12), '#f4ecd8', Math.max(4, w / 160));
  text(ctx, 'Ein Sandbox-Abenteuer in einer endlosen Welt', cx, titleY + 28, {
    size: 13,
    align: 'center',
    color: 'rgba(235,230,216,0.6)',
  });

  const bw = 280;
  const bx = cx - bw / 2;
  let by = titleY + 70;
  if (!game.titleHelp) {
    button(game, ctx, bx, by, bw, 42, 'Neue Welt', 'newWorld', { primary: true, size: 15 });
    by += 54;
    button(game, ctx, bx, by, bw, 42, 'Fortsetzen', 'continueWorld', { disabled: !game.hasSave(), size: 15 });
    by += 54;
    button(game, ctx, bx, by, bw, 42, 'Steuerung', 'titleHelp', { size: 15 });
  }

  text(ctx, 'Welten werden lokal im Browser gespeichert.', cx, h - 36, {
    size: 10,
    align: 'center',
    color: 'rgba(235,230,216,0.35)',
  });

  if (game.titleHelp) drawHelpOverlay(ctx, game, w, h);
}

function drawHelpOverlay(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(5,7,14,0.8)';
  ctx.fillRect(0, 0, w, h);
  const pw = Math.min(620, w - 60);
  const ph = 440;
  const px = w / 2 - pw / 2;
  const py = h / 2 - ph / 2;
  panel(ctx, px, py, pw, ph);
  text(ctx, 'So spielst du', px + 28, py + 42, { size: 20, weight: 'bold', color: '#ffe1a0' });
  const rows = [
    ['A / D', 'Laufen'],
    ['Leertaste', 'Springen · in Kreativ fliegen'],
    ['S', 'In Kreativ sinken'],
    ['Linke Maus', 'Abbauen oder angreifen'],
    ['Rechte Maus', 'Block platzieren'],
    ['1–0 / Mausrad', 'Hotbar'],
    ['E', 'NPCs ansprechen · Altar'],
    ['M', 'Survival / Kreativ'],
    ['P', 'PvP-Duell'],
    ['F / I', 'Rezepte / Inventar'],
    ['Esc', 'Pause & Speichern'],
  ];
  rows.forEach(([k, d], i) => {
    const y = py + 80 + i * 27;
    text(ctx, k, px + 30, y, { size: 12, color: '#8ae8d8', weight: 'bold' });
    text(ctx, d, px + 172, y, { size: 12 });
  });
  button(game, ctx, px + pw - 146, py + ph - 48, 120, 30, 'Zurück', 'titleHelpClose', { size: 11 });
}

export function drawDeathScreen(ctx, game, tex, w, h) {
  ctx.fillStyle = 'rgba(40,4,10,0.6)';
  ctx.fillRect(0, 0, w, h);
  const pw = 420;
  const ph = 220;
  const px = w / 2 - pw / 2;
  const py = h / 2 - ph / 2;
  panel(ctx, px, py, pw, ph, { fill: 'rgba(20,8,12,0.94)', border: 'rgba(255,90,110,0.35)' });
  text(ctx, 'Du bist gestorben', px + pw / 2, py + 52, { size: 24, align: 'center', weight: 'bold', color: '#ff8a9a' });
  text(ctx, `Level ${game.player.level} · ${game.deathReason || 'Die Welt war zu stark.'}`, px + pw / 2, py + 78, {
    size: 11,
    align: 'center',
    color: 'rgba(235,230,216,0.55)',
  });
  button(game, ctx, px + 40, py + 108, pw - 80, 38, 'Wiederbeleben', 'respawn', { primary: true, size: 14 });
  button(game, ctx, px + 40, py + 156, pw - 80, 30, 'Zum Titelbildschirm', 'toTitle', { size: 11 });
}
