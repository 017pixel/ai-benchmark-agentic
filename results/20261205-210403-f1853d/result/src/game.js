// Zentrale Spiellogik: Zustand, Steuerung, Kampf, Quests, Dialoge, Speichern.
import { World } from './world.js';
import { clamp, lerp, aabb } from './util.js';
import { T, TILE_DEFS, isSolidTile, tileColor } from './tiles.js';
import {
  ITEMS,
  itemDef,
  itemName,
  addItem,
  RECIPES,
  hasItems,
  consumeItems,
  countItem,
} from './items.js';
import {
  Player,
  Mob,
  Npc,
  Rival,
  Boss,
  Projectile,
  Drop,
  Particle,
  FloatText,
  MOB_DEFS,
  NPC_DATA,
  xpNeeded,
} from './entities.js';
import { getSlots, saveToSlot, loadFromSlot, deleteSlot, slotSummary } from './save.js';

const CYCLE = 480; // Sekunden pro Tag
const START_PHASE = 0.08;
const STEP = 1 / 60;

export class Game {
  constructor(canvas, input, audio, renderer) {
    this.canvas = canvas;
    this.input = input;
    this.audio = audio;
    this.renderer = renderer;

    this.state = 'title';
    this.menu = null;
    this.dialogue = null;
    this.titleHelp = false;
    this.titleTime = 0;
    this.uiButtons = [];

    this.slots = getSlots();
    this.currentSlot = this.slots.lastSlot ?? 0;

    this.camera = { x: 0, y: 0, shakeX: 0, shakeY: 0, shakeTime: 0, shakeDur: 1, shakeMag: 0 };

    this.mode = 'survival';
    this.pvp = false;
    this.pvpKills = 0;
    this.pvpDeaths = 0;

    this.world = null;
    this.player = null;
    this.mobs = [];
    this.npcs = [];
    this.drops = [];
    this.particles = [];
    this.projectiles = [];
    this.floatTexts = [];
    this.boss = null;
    this.rival = null;
    this.rivalRespawn = 0;

    this.time = 0;
    this.dayPhase = START_PHASE;
    this.dayFactor = 1;
    this.isNight = false;
    this.dayCount = 1;
    this.playTime = 0;
    this.autosaveTimer = 0;

    this.toasts = [];
    this.mineTarget = null;
    this.mouseWorld = { x: 0, y: 0 };
    this.spawnTimer = 0;
    this.spawnPoint = { x: 0, y: 0 };
    this.deathReason = '';
    this.prompt = null;
    this.interactNpc = null;
    this.nearAltar = false;
    this.clickGuard = 0;
    this.chipTimer = 0;

    this.bossDefeated = false;
    this.stats = { kills: 0, mined: 0, placed: 0 };
    this.questProgress = {};
    this.questsDone = new Set();
    this.quests = [
      { id: 'wood', text: 'Sammle 10 Holz', goal: 10, type: 'collect', item: 'wood' },
      { id: 'slime', text: 'Besiege 3 Schleime', goal: 3, type: 'kill', mob: 'slime' },
      { id: 'build', text: 'Platziere 8 Blöcke', goal: 8, type: 'place' },
      { id: 'boss', text: 'Besiege das Auge des Sturms', goal: 1, type: 'boss' },
    ];
  }

  // ================================================================ Update
  update(dt) {
    this.syncCursor();
    if (this.state === 'title') {
      this.titleTime += dt;
      this.handleTitleInput();
      this.handleUiClicks();
      return;
    }
    this.updateToasts(dt);
    this.handleUiClicks();

    if (this.dialogue) {
      this.updateDialogue(dt);
      return;
    }
    if (this.menu) {
      if (this.input.pressed('Escape')) this.backMenu();
      return;
    }
    if (this.input.pressed('Escape')) {
      this.openMenu('pause');
      return;
    }
    if (this.state === 'dead') return;

    this.handleHotkeys();
    if (this.menu || this.dialogue) return;
    this.updatePlaying(dt);
  }

  syncCursor() {
    const hide = this.state === 'playing' && !this.menu && !this.dialogue;
    const cursor = hide ? 'none' : 'default';
    if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor;
  }

  handleTitleInput() {
    if (this.input.pressed('Escape')) this.titleHelp = false;
    if (this.input.pressed('Enter')) {
      if (this.hasSave()) this.continueWorld();
      else this.newWorld();
    }
  }

  handleHotkeys() {
    const input = this.input;
    if (input.pressed('KeyM')) this.toggleMode();
    if (input.pressed('KeyP')) this.togglePvp();
    if (input.pressed('KeyF')) this.openMenu('craft');
    if (input.pressed('KeyI')) this.openMenu('palette');
    if (input.pressed('KeyH')) this.openMenu('help');
    if (input.pressed('KeyE')) this.interact();
    for (let i = 0; i < 10; i++) {
      if (input.pressed('Digit' + ((i + 1) % 10))) this.player.selected = i;
    }
    if (input.mouse.wheel) {
      this.player.selected = (this.player.selected + input.mouse.wheel + 10) % 10;
    }
  }

  updatePlaying(dt) {
    this.clickGuard = Math.max(0, this.clickGuard - dt);
    this.updateTime(dt);
    this.playTime += dt;
    this.updateCamera(dt);
    this.updateMouseWorld();
    this.player.update(this, dt);
    if (this.player.y > 20000 && this.mode === 'creative') {
      this.player.x = this.spawnPoint.x;
      this.player.y = this.spawnPoint.y;
      this.player.vy = 0;
      this.toast('Zurück zum Startpunkt teleportiert.');
    }
    this.updateMining(dt);
    this.updateMobs(dt);
    this.updateNpcs(dt);
    this.updateBoss(dt);
    this.updateRival(dt);
    this.updateProjectiles(dt);
    this.updateDrops(dt);
    this.updateParticles(dt);
    this.updateSpawner(dt);
    this.updatePrompts();
    this.updateAutosave(dt);
  }

  updateTime(dt) {
    this.time += dt;
    this.dayPhase = (this.time / CYCLE + START_PHASE) % 1;
    const s = Math.sin(this.dayPhase * Math.PI * 2);
    this.dayFactor = clamp(s * 1.8 + 0.25, 0, 1);
    this.isNight = this.dayFactor < 0.35;
    this.dayCount = Math.floor((this.time + START_PHASE * CYCLE) / CYCLE) + 1;
  }

  updateCamera(dt) {
    const p = this.player;
    if (!p) return;
    const targetX = p.cx + p.facing * 12;
    const targetY = p.cy - 10;
    const k = Math.min(1, dt * 7);
    this.camera.x = lerp(this.camera.x, targetX, k);
    this.camera.y = lerp(this.camera.y, targetY, k);
    const cam = this.camera;
    if (cam.shakeTime > 0) {
      cam.shakeTime = Math.max(0, cam.shakeTime - dt);
      const m = cam.shakeMag * (cam.shakeTime / cam.shakeDur);
      cam.shakeX = (Math.random() * 2 - 1) * m;
      cam.shakeY = (Math.random() * 2 - 1) * m;
      if (cam.shakeTime <= 0) {
        cam.shakeX = 0;
        cam.shakeY = 0;
        cam.shakeMag = 0;
      }
    }
  }

  updateMouseWorld() {
    const zoom = this.renderer.zoom;
    this.mouseWorld.x = (this.input.mouse.x - this.renderer.w / 2) / zoom + this.camera.x;
    this.mouseWorld.y = (this.input.mouse.y - this.renderer.h / 2) / zoom + this.camera.y;
  }

  shake(mag, dur) {
    const cam = this.camera;
    if (mag >= cam.shakeMag || cam.shakeTime <= 0) {
      cam.shakeMag = mag;
      cam.shakeTime = dur;
      cam.shakeDur = dur;
    }
  }

  // ================================================================ Aktionen
  openMenu(name) {
    this.menu = name;
    if (name === 'save' || name === 'load') this.slots = getSlots();
    this.audio.play('click');
  }

  backMenu() {
    if (!this.menu) return;
    if (this.menu === 'pause') this.menu = null;
    else this.menu = 'pause';
    this.audio.play('click');
  }

  handleUiClicks() {
    if (!this.input.mousePressed(0)) return;
    const mx = this.input.mouse.x;
    const my = this.input.mouse.y;
    for (let i = this.uiButtons.length - 1; i >= 0; i--) {
      const b = this.uiButtons[i];
      if (b.disabled) continue;
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        this.clickGuard = 0.15;
        this.handleAction(b.action);
        return;
      }
    }
  }

  handleAction(action) {
    this.audio.play('click');
    if (action === 'resume') this.menu = null;
    else if (action === 'menu:pause') this.menu = 'pause';
    else if (action.startsWith('menu:')) this.openMenu(action.slice(5));
    else if (action === 'toggleMute') {
      this.audio.muted = !this.audio.muted;
      this.toast(this.audio.muted ? 'Ton ausgeschaltet.' : 'Ton eingeschaltet.');
    } else if (action === 'toTitle') this.toTitle();
    else if (action.startsWith('saveSlot:')) this.saveWorld(Number(action.split(':')[1]));
    else if (action.startsWith('loadSlot:')) this.loadWorld(Number(action.split(':')[1]));
    else if (action.startsWith('deleteSlot:')) {
      deleteSlot(Number(action.split(':')[1]));
      this.slots = getSlots();
      this.toast('Spielstand gelöscht.');
    } else if (action.startsWith('craft:')) this.craft(Number(action.split(':')[1]));
    else if (action.startsWith('palette:')) {
      const id = action.slice(8);
      if (this.mode === 'creative') {
        this.player.inventory[this.player.selected] = { id, count: 999 };
        this.menu = null;
        this.toast(`${itemName(id)} ausgewählt.`);
      }
    } else if (action.startsWith('swap:')) {
      const idx = Number(action.split(':')[1]);
      const inv = this.player.inventory;
      const tmp = inv[idx];
      inv[idx] = inv[this.player.selected];
      inv[this.player.selected] = tmp;
      this.menu = null;
      this.toast('Gegenstand in die Hotbar gelegt.');
    } else if (action === 'newWorld') this.newWorld();
    else if (action === 'continueWorld') this.continueWorld();
    else if (action === 'titleHelp') this.titleHelp = true;
    else if (action === 'titleHelpClose') this.titleHelp = false;
    else if (action === 'respawn') this.respawn();
  }

  craft(index) {
    const recipe = RECIPES[index];
    if (!recipe) return;
    if (!hasItems(this.player.inventory, recipe.in)) {
      this.toast('Dir fehlen Materialien.', '#ff8a9a');
      return;
    }
    consumeItems(this.player.inventory, recipe.in);
    addItem(this.player.inventory, recipe.out.id, recipe.out.count);
    this.audio.play('craft');
    this.toast(`${itemName(recipe.out.id)} hergestellt.`, '#8ae8d8');
  }

  toggleMode() {
    const wasCreative = this.mode === 'creative';
    this.mode = wasCreative ? 'survival' : 'creative';
    if (!wasCreative) {
      this.savedHp = this.player.hp;
    } else {
      this.player.hp = Math.min(this.player.maxHp, this.savedHp ?? this.player.hp);
    }
    this.audio.play('click');
    if (this.mode === 'creative') {
      this.toast('Kreativmodus · Fliegen, keine Herzen, kein Schaden', '#8ae8d8');
    } else {
      this.toast('Überlebensmodus · Herzen und Schaden sind zurück', '#ffb0a0');
    }
    if (this.player) this.player.vx = 0;
  }

  togglePvp() {
    this.pvp = !this.pvp;
    this.audio.play('pvp');
    if (this.pvp) {
      this.pvpKills = 0;
      this.pvpDeaths = 0;
      this.spawnRival(true);
      this.toast('PvP-Duell gestartet! Der Rivale fordert dich.', '#ffb0b0');
    } else {
      this.rival = null;
      this.toast('PvP-Duell beendet.', '#ebe6d8');
    }
  }

  spawnRival(force = false) {
    const p = this.player;
    if (!p) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    const tx = Math.floor(p.cx / 16) + side * (7 + Math.floor(Math.random() * 4));
    const spot = this.world.findSpawn(tx, Math.floor(p.cy / 16), 40) || this.world.findSpawn(tx, this.world.surfaceY(tx), 40);
    let x = p.x;
    let y = p.y;
    if (spot) {
      x = spot.x - 7;
      y = spot.y - 30;
    }
    this.rival = new Rival(x, y, this.player.level + Math.floor(this.pvpKills / 2));
    this.rivalRespawn = 0;
    if (force) this.spawnParticles(this.rival.cx, this.rival.cy, '#ff6a8a', 14, 100);
  }

  interact() {
    if (this.interactNpc) {
      this.openDialogue(this.interactNpc);
      return;
    }
    if (this.nearAltar) {
      this.summonBoss();
    }
  }

  openDialogue(npc) {
    const pages = this.npcDialogue(npc);
    npc.talking = true;
    this.dialogue = { npc, pages, page: 0, chars: 0 };
    this.audio.play('npc');
  }

  updateDialogue(dt) {
    const d = this.dialogue;
    if (!d) return;
    const full = d.pages[d.page] || '';
    d.chars = Math.min(full.length, d.chars + dt * 55);
    const advance = this.input.pressed('KeyE') || this.input.pressed('Space') || this.input.mousePressed(0);
    if (this.input.pressed('Escape')) {
      this.closeDialogue();
      return;
    }
    if (!advance) return;
    if (d.chars < full.length) {
      d.chars = full.length;
    } else if (d.page < d.pages.length - 1) {
      d.page++;
      d.chars = 0;
      this.audio.play('npc');
    } else {
      this.closeDialogue();
    }
  }

  closeDialogue() {
    if (this.dialogue) this.dialogue.npc.talking = false;
    this.dialogue = null;
  }

  npcDialogue(npc) {
    const guide = [
      'Willkommen in Terrakern! Ich bin Gerald, dein Guide. Diese Welt ist endlos – du kannst in jede Richtung laufen, graben und bauen.',
      'Bewegung: A und D. Springen: Leertaste. Linke Maus baut ab, rechte Maus setzt Blöcke. Die Hotbar wählst du mit 1–0 oder dem Mausrad.',
      'Drücke M für den Moduswechsel. Im Überleben hast du Herzen und nimmst Schaden. Im Kreativmodus fliegst du, brichst Blöcke sofort und bist unverwundbar.',
      'Monster kommen besonders nachts und in den Höhlen. Mit deinem Schwert wehrst du dich. Unter der Erde findest du Erze für bessere Werkzeuge.',
      'Gespeichert wird in deinem Browser: Escape öffnet die Pause mit Speichern und Laden. Im Westen steht ein Altar – dort wartet eine Prüfung, wenn du bereit bist.',
    ];
    const merchant = [
      'Hallo! Ich bin Mira. Ich handele mit allem, was glänzt – auch wenn ich dir gerade nichts verkaufe.',
      'F öffnet das Bau- und Rezeptmenü. Aus Holz, Erz und Gel baust du dir bessere Spitzhacken, Äxte und Schwerter.',
      'Im Kreativmodus öffnest du mit I die Block-Palette. Im Überleben zeigt dir I dein Inventar.',
      'P startet ein PvP-Duell gegen einen Rivalen. Ein guter Test für dein Schwert!',
    ];
    const smith = [
      'Ich bin Bruno, Schmied. Herzen sind dein Leben – im Überleben zählt jeder Treffer.',
      'Werkzeuge: Die Spitzhacke bricht Stein und Erz, die Axt ist bei Holz deutlich schneller. Ein Schwert trifft Monster im Bogen vor dir.',
      'Wenn du mutig bist: Der Altar dort drüben ruft das Auge des Sturms. Es greift aus der Luft an, schießt und wird mit jedem Lebenspunkt wütender.',
      'Erfahrung bekommst du fürs Kämpfen und Graben. Jede Stufe macht dich zäher und stärker.',
    ];
    let pages = npc.id === 'guide' ? guide : npc.id === 'merchant' ? merchant : smith;
    if (npc.id === 'guide' && this.bossDefeated) pages = pages.concat('Du hast das Auge des Sturms bezwungen? Ich wusste, dass in dir etwas Besonderes steckt!');
    if (npc.id === 'smith' && this.bossDefeated) pages = pages.concat('Das Auge ist besiegt? Respekt. Meine Werkstatt steht dir jederzeit offen.');
    return pages;
  }

  summonBoss() {
    if (this.boss && !this.boss.dead) {
      this.toast('Das Auge des Sturms ist bereits hier!', '#ff8a9a');
      return;
    }
    const altar = this.world.altar;
    this.boss = new Boss(altar.x * 16 - 34, (altar.y - 14) * 16);
    this.audio.play('summon');
    this.toast('Das Auge des Sturms erwacht!', '#e0c0ff');
    this.shake(10, 0.6);
  }

  // ================================================================ Bauen & Kampf
  findMineTarget() {
    const p = this.player;
    const m = this.mouseWorld;
    const dx = m.x - p.cx;
    const dy = m.y - p.cy;
    const dist = Math.hypot(dx, dy);
    const range = 5.5 * 16;
    if (dist > range + 8) return null;
    const steps = Math.max(1, Math.ceil(dist / 4));
    for (let i = 1; i <= steps; i++) {
      const x = p.cx + (dx * i) / steps;
      const y = p.cy + (dy * i) / steps;
      const tx = Math.floor(x / 16);
      const ty = Math.floor(y / 16);
      const id = this.world.getTile(tx, ty);
      if (id !== T.AIR) {
        const def = TILE_DEFS[id];
        return { x: tx, y: ty, id, mineable: def.hardness !== Infinity, progress: 0 };
      }
    }
    return null;
  }

  updateMining(dt) {
    const input = this.input;
    const p = this.player;
    this.updateMouseWorld();
    this.mineTarget = this.findMineTarget();

    const slot = p.inventory[p.selected];
    const def = slot ? itemDef(slot.id) : null;
    const isSword = def && def.tool === 'sword';
    const tool = def && def.kind === 'tool' ? def : null;

    if (input.mouseDown(0) && this.clickGuard <= 0) {
      const aimDir = Math.sign(this.mouseWorld.x - p.cx);
      if (aimDir) p.facing = aimDir;
      if (isSword) {
        this.tryAttack(def);
      } else if (this.mineTarget && this.mineTarget.mineable) {
        this.mineTick(dt, tool);
      } else if (!this.mineTarget) {
        this.tryAttack(def || { damage: 3 });
      }
    } else {
      p.mineProgress = 0;
      p.mineX = -1;
      p.mineY = -1;
      if (!input.mouseDown(0)) p.acting = false;
    }

    if (this.mineTarget) {
      this.mineTarget.progress = p.mineX === this.mineTarget.x && p.mineY === this.mineTarget.y ? p.mineProgress : 0;
    }

    if (input.mouseDown(2) && p.placeCooldown <= 0) this.tryPlace();
  }

  mineTick(dt, tool) {
    const target = this.mineTarget;
    const p = this.player;
    if (p.mineX !== target.x || p.mineY !== target.y) {
      p.mineX = target.x;
      p.mineY = target.y;
      p.mineProgress = 0;
    }
    p.acting = true;
    const def = TILE_DEFS[target.id];

    if (this.mode === 'creative') {
      this.breakTile(target.x, target.y, target.id);
      p.mineProgress = 0;
      p.mineX = -1;
      p.mineY = -1;
      return;
    }

    let power = 0.4;
    if (tool) {
      power = tool.power || 0.8;
      if (tool.tool === 'axe' && def.axeBonus) power *= def.axeBonus;
      if (tool.tool === 'pickaxe' && def.axeBonus) power *= 0.65;
      if (tool.tool === 'sword') power = 0.25;
    }
    p.mineProgress += (dt * power) / def.hardness;
    this.audio.play('mine');
    this.chipTimer -= dt;
    if (this.chipTimer <= 0) {
      this.chipTimer = 0.12;
      this.spawnParticles(target.x * 16 + 8, target.y * 16 + 8, def.color, 2, 40, { gravity: 420, size: 2 });
    }
    if (p.mineProgress >= 1) {
      this.breakTile(target.x, target.y, target.id);
      p.mineProgress = 0;
      p.mineX = -1;
      p.mineY = -1;
    }
  }

  breakTile(tx, ty, id) {
    this.world.setTile(tx, ty, T.AIR);
    const def = TILE_DEFS[id];
    this.spawnParticles(tx * 16 + 8, ty * 16 + 8, def.color, 8, 90, { gravity: 500, size: 2 });
    this.audio.play('break');
    this.stats.mined++;
    if (this.mode === 'survival') {
      if (def.drop) this.spawnDrop(tx * 16 + 8, ty * 16 + 8, def.drop, 1);
      this.player.addXp(0.5, this);
    }
  }

  canPlaceAt(tx, ty) {
    const p = this.player;
    if (!p) return false;
    const id = this.world.getTile(tx, ty);
    if (id !== T.AIR) return false;
    const dist = Math.hypot(tx * 16 + 8 - p.cx, ty * 16 + 8 - p.cy);
    if (dist > 5.5 * 16) return false;
    const tileBox = { x: tx * 16, y: ty * 16, w: 16, h: 16 };
    if (aabb(tileBox, p)) return false;
    for (const mob of this.mobs) if (!mob.dead && aabb(tileBox, mob)) return false;
    if (this.rival && !this.rival.dead && aabb(tileBox, this.rival)) return false;
    return (
      this.world.isSolid(tx - 1, ty) ||
      this.world.isSolid(tx + 1, ty) ||
      this.world.isSolid(tx, ty - 1) ||
      this.world.isSolid(tx, ty + 1) ||
      this.world.getWall(tx, ty) !== T.AIR
    );
  }

  tryPlace() {
    const p = this.player;
    const slot = p.inventory[p.selected];
    if (!slot) return;
    const def = itemDef(slot.id);
    if (def.kind !== 'block') return;
    const tx = Math.floor(this.mouseWorld.x / 16);
    const ty = Math.floor(this.mouseWorld.y / 16);
    if (!this.canPlaceAt(tx, ty)) return;
    const color = def.color;
    this.world.setTile(tx, ty, def.tile);
    if (this.mode === 'survival') {
      slot.count--;
      if (slot.count <= 0) p.inventory[p.selected] = null;
    }
    p.placeCooldown = 0.1;
    p.acting = true;
    p.swingPhase = 0;
    this.audio.play('place');
    this.spawnParticles(tx * 16 + 8, ty * 16 + 8, color, 4, 60, { gravity: 300, size: 2 });
    this.stats.placed++;
    this.advanceQuests('place', 1);
  }

  tryAttack(def) {
    const p = this.player;
    if (p.attackCooldown > 0) return;
    const dmgBase = def.damage ?? 4;
    const dmg = dmgBase * (1 + (p.level - 1) * 0.06);
    p.attackCooldown = def.tool === 'sword' ? 0.38 : 0.5;
    p.acting = true;
    p.swingPhase = 0;
    this.audio.play('swing');
    const dir = p.facing;
    const box = { x: dir > 0 ? p.x + p.w - 2 : p.x - 40, y: p.y - 22, w: 44, h: p.h + 26 };
    let hit = false;
    for (const mob of this.mobs) {
      if (!mob.dead && aabb(box, mob)) {
        mob.takeDamage(dmg, dir, this);
        hit = true;
      }
    }
    if (this.rival && !this.rival.dead && aabb(box, this.rival)) {
      this.rival.takeDamage(dmg, dir, this);
      hit = true;
    }
    if (this.boss && !this.boss.dead && aabb(box, this.boss)) {
      this.boss.takeDamage(dmg, this);
      hit = true;
    }
    if (hit) {
      this.audio.play('hit');
      this.shake(3, 0.12);
    }
  }

  // ================================================================ Welt-Objekte
  updateMobs(dt) {
    for (const mob of this.mobs) {
      if (mob.dead) continue;
      mob.update(this, dt);
      if (!this.isNight && (mob.type === 'zombie' || mob.type === 'demonEye')) {
        const surf = this.world.surfaceY(Math.floor(mob.cx / 16)) * 16;
        if (mob.cy < surf + 8 * 16) {
          mob.dead = true;
          this.spawnParticles(mob.cx, mob.cy, '#9a9a9a', 8, 60);
        }
      }
    }
    this.mobs = this.mobs.filter((m) => !m.dead);
  }

  updateNpcs(dt) {
    for (const npc of this.npcs) {
      npc.update(this, dt);
      if (npc.homeY === undefined) npc.homeY = npc.y;
      if (npc.y > npc.homeY + 420 || Math.abs(npc.x - npc.homeX) > 420) {
        npc.x = npc.homeX;
        npc.y = npc.homeY;
        npc.vx = 0;
        npc.vy = 0;
      }
    }
  }

  updateBoss(dt) {
    if (!this.boss) return;
    if (this.boss.dead) {
      this.boss = null;
      return;
    }
    this.boss.update(this, dt);
  }

  updateRival(dt) {
    if (!this.pvp) {
      this.rival = null;
      return;
    }
    if (!this.rival) {
      this.spawnRival();
      return;
    }
    if (this.rival.dead) {
      this.rivalRespawn -= dt;
      if (this.rivalRespawn <= 0) {
        this.rival = null;
        this.spawnRival();
      }
      return;
    }
    if (Math.abs(this.rival.x - this.player.x) > 2000 || Math.abs(this.rival.y - this.player.y) > 2000) {
      this.rival = null;
      this.spawnRival();
      return;
    }
    this.rival.update(this, dt);
  }

  updateProjectiles(dt) {
    for (const pr of this.projectiles) pr.update(this, dt);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  updateDrops(dt) {
    for (const d of this.drops) d.update(this, dt);
    this.drops = this.drops.filter((d) => !d.dead);
  }

  updateParticles(dt) {
    for (const p of this.particles) p.update(this, dt);
    this.particles = this.particles.filter((p) => !p.dead);
    for (const ft of this.floatTexts) ft.update(this, dt);
    this.floatTexts = this.floatTexts.filter((f) => !f.dead);
  }

  updateSpawner(dt) {
    this.cleanupTimer = (this.cleanupTimer || 0) + dt;
    if (this.cleanupTimer > 5) {
      this.cleanupTimer = 0;
      this.world.evictFar(this.player.cx, this.player.cy, 300);
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = 1.6;
    const cap = 10;
    if (this.mobs.length >= cap) return;
    const p = this.player;
    const side = Math.random() < 0.5 ? -1 : 1;
    const dist = (20 + Math.random() * 18) * 16;
    const tx = Math.floor((p.cx + side * dist) / 16);
    const underground = p.cy > (this.world.surfaceY(Math.floor(p.cx / 16)) + 7) * 16;

    let type;
    if (underground) {
      const r = Math.random();
      type = r < 0.42 ? 'bat' : r < 0.72 ? 'skeleton' : 'slime';
    } else if (this.isNight) {
      type = Math.random() < 0.52 ? 'zombie' : 'demonEye';
    } else {
      type = 'slime';
    }

    const def = MOB_DEFS[type];
    if (type === 'bat' || type === 'demonEye') {
      const ty = Math.floor(p.cy / 16) + Math.floor((Math.random() - 0.5) * 14);
      const air = this.world.findAir(tx, ty, 10);
      if (air) this.spawnMob(type, air.x, air.y);
    } else {
      const startY = underground ? Math.floor(p.cy / 16) : Math.min(Math.floor(p.cy / 16), this.world.surfaceY(tx));
      const spot = this.world.findSpawn(tx, startY, 45);
      if (spot) this.spawnMob(type, spot.x, spot.y - def.h);
    }
  }

  spawnMob(type, x, y) {
    const def = MOB_DEFS[type];
    const mob = new Mob(type, x - def.w / 2, y);
    this.mobs.push(mob);
    return mob;
  }

  updatePrompts() {
    this.prompt = null;
    this.interactNpc = null;
    this.nearAltar = false;
    const p = this.player;
    let best = null;
    let bestDist = 60;
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.cx - p.cx, npc.cy - p.cy);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    if (best) {
      this.interactNpc = best;
      this.prompt = `E · Mit ${NPC_DATA[best.id].name} sprechen`;
      return;
    }
    const altar = this.world.altar;
    const ax = altar.x * 16 + 8;
    const ay = altar.y * 16 + 8;
    if (Math.hypot(ax - p.cx, ay - p.cy) < 80) {
      this.nearAltar = true;
      this.prompt = 'E · Altar benutzen';
    }
  }

  // ================================================================ Effekte
  spawnParticles(x, y, color, count = 6, speed = 80, opts = {}) {
    if (this.particles.length > 500) return;
    const gravity = opts.gravity ?? 400;
    const size = opts.size ?? 2;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.9);
      this.particles.push(
        new Particle(
          x + (Math.random() - 0.5) * 6,
          y + (Math.random() - 0.5) * 6,
          Math.cos(ang) * sp,
          Math.sin(ang) * sp - speed * 0.25,
          color,
          0.5 + Math.random() * 0.6,
          size,
          gravity
        )
      );
    }
  }

  spawnDust(x, y, count = 3) {
    this.spawnParticles(x, y, 'rgba(190,180,160,0.8)', count, 36, { gravity: -20, size: 2 });
  }

  spawnBlood(x, y) {
    this.spawnParticles(x, y, '#c84a5a', 7, 100, { gravity: 600, size: 2 });
  }

  spawnHit(x, y, color = '#ffd8a0') {
    this.spawnParticles(x, y, color, 6, 120, { gravity: 200, size: 2 });
  }

  spawnBossTrail(x, y) {
    this.particles.push(new Particle(x, y, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, '#b06aff', 0.5, 2, 0));
  }

  spawnDrop(x, y, itemId, count = 1) {
    if (this.drops.length > 120) this.drops.shift();
    this.drops.push(new Drop(x, y, itemId, count));
  }

  floatText(x, y, str, color) {
    if (this.floatTexts.length > 50) this.floatTexts.shift();
    this.floatTexts.push(new FloatText(x, y, str, color));
  }

  toast(str, color = '#ebe6d8') {
    this.toasts.push({ text: str, color, life: 3.4 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  updateToasts(dt) {
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
  }

  // ================================================================ Ereignisse
  onMobKilled(mob) {
    this.stats.kills++;
    const def = MOB_DEFS[mob.type];
    this.player.addXp(def.xp, this);
    if (mob.type === 'slime') this.spawnDrop(mob.cx, mob.cy, 'gel', 1 + Math.floor(Math.random() * 2));
    if (mob.type === 'zombie') this.spawnDrop(mob.cx, mob.cy, Math.random() < 0.5 ? 'torch' : 'copper_ore', 1);
    if (mob.type === 'bat') this.spawnDrop(mob.cx, mob.cy, 'gel', 1);
    if (mob.type === 'demonEye') this.spawnDrop(mob.cx, mob.cy, 'copper_ore', 1);
    if (mob.type === 'skeleton') this.spawnDrop(mob.cx, mob.cy, 'iron_ore', 1);
    this.spawnParticles(mob.cx, mob.cy, '#c84a5a', 10, 100);
    this.advanceQuests('kill', mob.type);
  }

  onRivalKilled() {
    this.pvpKills++;
    this.spawnParticles(this.rival.cx, this.rival.cy, '#c84a5a', 18, 130);
    this.rivalRespawn = 3;
    this.toast(`Rivale besiegt! ${this.pvpKills} : ${this.pvpDeaths}`, '#ffb0b0');
    this.player.addXp(20, this);
    this.audio.play('hit');
  }

  onBossDefeated(boss) {
    this.bossDefeated = true;
    this.audio.play('bossDown');
    this.shake(16, 1);
    for (let i = 0; i < 8; i++) {
      this.spawnParticles(boss.cx + (Math.random() - 0.5) * 60, boss.cy + (Math.random() - 0.5) * 50, i % 2 ? '#b06aff' : '#ff8ac8', 18, 160, { gravity: 40, size: 3 });
    }
    this.spawnDrop(boss.cx - 14, boss.cy, 'watcher_heart', 1);
    this.spawnDrop(boss.cx, boss.cy, 'gold_ore', 12);
    this.spawnDrop(boss.cx + 14, boss.cy, 'crystal', 5);
    this.player.addXp(180, this);
    this.advanceQuests('boss', 1);
    this.toast('Das Auge des Sturms ist besiegt!', '#e0c0ff');
    this.boss = null;
  }

  onPlayerDeath() {
    this.state = 'dead';
    this.deathReason = 'Die Welt war zu stark.';
    this.audio.play('death');
    this.shake(10, 0.5);
    if (this.pvp) this.pvpDeaths++;
    this.dialogue = null;
    this.menu = null;
    this.player.acting = false;
  }

  respawn() {
    const p = this.player;
    p.dead = false;
    p.hp = p.maxHp;
    p.x = this.spawnPoint.x;
    p.y = this.spawnPoint.y;
    p.vx = 0;
    p.vy = 0;
    p.invuln = 2;
    this.state = 'playing';
    this.menu = null;
    this.dialogue = null;
    this.boss = null;
    this.camera.x = p.cx;
    this.camera.y = p.cy;
    this.toast('Wiederbelebt.');
  }

  onLevelUp(level) {
    this.audio.play('levelup');
    this.toast(`Level ${level}! Mehr Leben und Stärke.`, '#8ae8d8');
    this.spawnParticles(this.player.cx, this.player.cy, '#8ae8d8', 22, 120, { gravity: 80, size: 2 });
  }

  onItemCollected(itemId, count) {
    for (const q of this.quests) {
      if (q.type === 'collect' && q.item === itemId) {
        this.questProgress[q.id] = Math.max(this.questProgress[q.id] || 0, countItem(this.player.inventory, itemId));
      }
    }
    this.checkQuests();
  }

  advanceQuests(kind, value) {
    for (const q of this.quests) {
      if (this.questsDone.has(q.id)) continue;
      if (kind === 'kill' && q.type === 'kill' && q.mob === value) this.questProgress[q.id] = (this.questProgress[q.id] || 0) + 1;
      if (kind === 'place' && q.type === 'place') this.questProgress[q.id] = (this.questProgress[q.id] || 0) + value;
      if (kind === 'boss' && q.type === 'boss') this.questProgress[q.id] = 1;
    }
    this.checkQuests();
  }

  checkQuests() {
    for (const q of this.quests) {
      if (this.questsDone.has(q.id)) continue;
      if ((this.questProgress[q.id] || 0) >= q.goal) {
        this.questsDone.add(q.id);
        this.grantQuestReward(q);
      }
    }
  }

  grantQuestReward(q) {
    const inv = this.player.inventory;
    let msg = '';
    if (q.id === 'wood') {
      addItem(inv, 'torch', 5);
      this.player.addXp(15, this);
      msg = 'Auftrag erfüllt: 5 Fackeln erhalten!';
    } else if (q.id === 'slime') {
      addItem(inv, 'gel', 5);
      this.player.addXp(25, this);
      msg = 'Auftrag erfüllt: 5 Schleimgel erhalten!';
    } else if (q.id === 'build') {
      addItem(inv, 'planks', 10);
      this.player.addXp(25, this);
      msg = 'Auftrag erfüllt: 10 Bretter erhalten!';
    } else if (q.id === 'boss') {
      addItem(inv, 'gold_ore', 20);
      this.player.addXp(120, this);
      msg = 'Auftrag erfüllt: Das Auge ist besiegt!';
    }
    this.audio.play('levelup');
    this.toast(msg, '#ffcf6a');
  }

  activeQuest() {
    for (const q of this.quests) {
      if (this.questsDone.has(q.id)) continue;
      return { text: q.text, progress: this.questProgress[q.id] || 0, goal: q.goal };
    }
    return null;
  }

  biomeName() {
    const tx = Math.floor(this.player.cx / 16);
    const b = this.world.biomeAt(tx);
    return b === 'desert' ? 'Wüste' : b === 'snow' ? 'Schneeland' : 'Wald';
  }

  // ================================================================ Welt starten
  defaultNpcs() {
    const gy = this.world.villageY * 16;
    return [
      new Npc('guide', -3 * 16 + 8 - 7, gy - 30),
      new Npc('merchant', 7 * 16 + 8 - 7, gy - 30),
      new Npc('smith', 19 * 16 + 8 - 7, gy - 30),
    ];
  }

  resetRunState() {
    this.mobs = [];
    this.drops = [];
    this.particles = [];
    this.projectiles = [];
    this.floatTexts = [];
    this.boss = null;
    this.rival = null;
    this.pvp = false;
    this.pvpKills = 0;
    this.pvpDeaths = 0;
    this.dialogue = null;
    this.menu = null;
    this.titleHelp = false;
    this.prompt = null;
    this.mineTarget = null;
    this.spawnTimer = 0;
    this.cleanupTimer = 0;
    this.autosaveTimer = 0;
    this.toasts = [];
    this.camera.shakeTime = 0;
    this.camera.shakeMag = 0;
    this.camera.shakeX = 0;
    this.camera.shakeY = 0;
    this.clickGuard = 0;
  }

  setupNewWorld(seed, slot) {
    this.resetRunState();
    this.world = new World(seed);
    const spawnTX = this.world.spawnX;
    const px = spawnTX * 16 + 8 - 7;
    const py = this.world.surfaceY(spawnTX) * 16 - 30;
    this.player = new Player(px, py);
    this.spawnPoint = { x: px, y: py };
    this.world.ensureArea(px, py, 2);
    this.npcs = this.defaultNpcs();
    this.time = 40;
    this.updateTime(0);
    this.mode = 'survival';
    this.questProgress = {};
    this.questsDone = new Set();
    this.bossDefeated = false;
    this.stats = { kills: 0, mined: 0, placed: 0 };
    this.playTime = 0;
    this.currentSlot = slot;
    this.camera.x = this.player.cx;
    this.camera.y = this.player.cy;
    this.state = 'playing';
    this.slots = getSlots();
    this.toast('Willkommen in Terrakern! Sprich im Dorf mit den NPCs.', '#ffcf6a');
  }

  newWorld() {
    const slot = this.slots.slots.findIndex((s) => !s);
    const useSlot = slot === -1 ? -1 : slot;
    const seed = Math.floor(Math.random() * 2 ** 31);
    this.setupNewWorld(seed, useSlot);
    if (useSlot === -1) this.toast('Kein freier Speicherslot – speichere über die Pause manuell.', '#ff8a9a');
  }

  continueWorld() {
    const last = this.slots.lastSlot ?? 0;
    let data = loadFromSlot(last);
    let slot = last;
    if (!data) {
      for (let i = 0; i < 3; i++) {
        data = loadFromSlot(i);
        if (data) {
          slot = i;
          break;
        }
      }
    }
    if (!data) {
      this.newWorld();
      return;
    }
    this.loadWorld(slot);
  }

  loadWorld(slot) {
    const data = loadFromSlot(slot);
    if (!data) {
      this.toast('Dieser Slot ist leer.', '#ff8a9a');
      return;
    }
    this.applySave(data);
    this.currentSlot = slot;
    this.slots = getSlots();
    this.toast('Welt geladen.', '#8ae8d8');
  }

  applySave(data) {
    this.resetRunState();
    this.world = new World(data.seed);
    this.world.loadMods(data.world?.modifications || []);
    this.time = data.time || 0;
    this.updateTime(0);
    this.mode = data.mode === 'creative' ? 'creative' : 'survival';

    const p = new Player(0, 0);
    const pd = data.player || {};
    p.x = pd.x ?? this.world.spawnX * 16;
    p.y = pd.y ?? this.world.surfaceY(this.world.spawnX) * 16 - 30;
    p.hp = pd.hp ?? 100;
    p.maxHp = pd.maxHp ?? 100;
    p.level = pd.level ?? 1;
    p.xp = pd.xp ?? 0;
    p.selected = pd.selected ?? 0;
    if (Array.isArray(pd.inventory)) {
      p.inventory = pd.inventory.slice(0, 30).map((s) => (s && s.id ? { id: s.id, count: s.count ?? 1 } : null));
      while (p.inventory.length < 30) p.inventory.push(null);
    }
    p.dead = false;
    this.player = p;
    this.spawnPoint = { x: p.x, y: p.y };
    this.world.ensureArea(p.x, p.y, 2);

    this.npcs = Array.isArray(data.npcs) && data.npcs.length
      ? data.npcs.map((n) => new Npc(n.id, n.x, n.y))
      : this.defaultNpcs();
    this.questProgress = data.quests?.progress || {};
    this.questsDone = new Set(data.quests?.done || []);
    this.bossDefeated = !!data.bossDefeated;
    this.pvpKills = data.pvp?.kills || 0;
    this.pvpDeaths = data.pvp?.deaths || 0;
    this.stats = data.stats || { kills: 0, mined: 0, placed: 0 };
    this.playTime = data.playTime || 0;

    this.camera.x = p.cx;
    this.camera.y = p.cy;
    this.state = 'playing';
    this.menu = null;
    this.dialogue = null;
  }

  serializeWorld() {
    return {
      version: 1,
      name: `Terrakern ${this.world.seed.toString(36).toUpperCase().slice(0, 4)}`,
      savedAt: Date.now(),
      seed: this.world.seed,
      playTime: this.playTime,
      time: this.time,
      mode: this.mode,
      player: {
        x: this.player.x,
        y: this.player.y,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        level: this.player.level,
        xp: this.player.xp,
        selected: this.player.selected,
        inventory: this.player.inventory,
      },
      world: { modifications: this.world.serializeMods() },
      quests: { progress: this.questProgress, done: [...this.questsDone] },
      bossDefeated: this.bossDefeated,
      pvp: { kills: this.pvpKills, deaths: this.pvpDeaths },
      stats: this.stats,
      npcs: this.npcs.map((n) => ({ id: n.id, x: n.x, y: n.y })),
    };
  }

  saveWorld(slot, silent = false) {
    if (!this.world || !this.player || slot < 0) return false;
    const data = this.serializeWorld();
    const ok = saveToSlot(slot, data);
    this.currentSlot = slot;
    this.slots = getSlots();
    if (!silent) this.toast(ok ? `Welt in Slot ${slot + 1} gespeichert.` : 'Speichern fehlgeschlagen!', ok ? '#8ae8d8' : '#ff8a9a');
    return ok;
  }

  updateAutosave(dt) {
    if (this.currentSlot < 0) return;
    this.autosaveTimer += dt;
    if (this.autosaveTimer >= 30) {
      this.autosaveTimer = 0;
      this.saveWorld(this.currentSlot, true);
    }
  }

  saveOnExit() {
    if (this.world && this.player && this.currentSlot >= 0 && this.state !== 'title') {
      this.saveWorld(this.currentSlot, true);
    }
  }

  toTitle() {
    if (this.world && this.player && this.currentSlot >= 0) this.saveWorld(this.currentSlot, true);
    this.state = 'title';
    this.menu = null;
    this.dialogue = null;
    this.titleHelp = false;
    this.slots = getSlots();
    this.currentSlot = this.slots.lastSlot ?? 0;
  }

  hasSave() {
    return this.slots.slots.some(Boolean);
  }

  slotSummary(save) {
    return slotSummary(save);
  }
}
