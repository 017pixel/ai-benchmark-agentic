// Spielentitäten: Spieler, Monster, NPCs, PvP-Rivale, Boss, Projektile, Drops, Partikel.
import { aabb, clamp, hash2, lerp } from './util.js';
import { T, isSolidTile } from './tiles.js';
import { addItem, itemDef, maxStack, startingInventory } from './items.js';

export const approach = (v, target, maxDelta) => {
  if (v < target) return Math.min(v + maxDelta, target);
  if (v > target) return Math.max(v - maxDelta, target);
  return v;
};

// Kollisionsbewegung eines AABB gegen die Tile-Welt.
export function moveBody(world, body, dx, dy) {
  const res = { hitX: false, hitY: false, onGround: false };
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
  const sx = dx / steps;
  const sy = dy / steps;
  for (let s = 0; s < steps; s++) {
    // X
    if (sx !== 0) {
      body.x += sx;
      const ty0 = Math.floor(body.y / 16);
      const ty1 = Math.floor((body.y + body.h - 0.01) / 16);
      if (sx > 0) {
        const tx = Math.floor((body.x + body.w - 0.01) / 16);
        for (let ty = ty0; ty <= ty1; ty++) {
          if (world.isSolid(tx, ty)) {
            body.x = tx * 16 - body.w;
            res.hitX = true;
            break;
          }
        }
      } else {
        const tx = Math.floor(body.x / 16);
        for (let ty = ty0; ty <= ty1; ty++) {
          if (world.isSolid(tx, ty)) {
            body.x = (tx + 1) * 16;
            res.hitX = true;
            break;
          }
        }
      }
    }
    // Y
    if (sy !== 0) {
      body.y += sy;
      const tx0 = Math.floor(body.x / 16);
      const tx1 = Math.floor((body.x + body.w - 0.01) / 16);
      if (sy > 0) {
        const ty = Math.floor((body.y + body.h - 0.01) / 16);
        for (let tx = tx0; tx <= tx1; tx++) {
          if (world.isSolid(tx, ty)) {
            body.y = ty * 16 - body.h;
            res.hitY = true;
            res.onGround = true;
            break;
          }
        }
      } else {
        const ty = Math.floor(body.y / 16);
        for (let tx = tx0; tx <= tx1; tx++) {
          if (world.isSolid(tx, ty)) {
            body.y = (ty + 1) * 16;
            res.hitY = true;
            break;
          }
        }
      }
    }
  }
  return res;
}

export function xpNeeded(level) {
  return Math.floor(40 * Math.pow(level, 1.35));
}

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 14;
    this.h = 30;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.hp = 100;
    this.maxHp = 100;
    this.level = 1;
    this.xp = 0;
    this.onGround = false;
    this.animTime = 0;
    this.walkPhase = 0;
    this.jumpBuffer = 0;
    this.coyote = 0;
    this.invuln = 0;
    this.hurtFlash = 0;
    this.sinceDamage = 99;
    this.swingPhase = 0;
    this.acting = false;
    this.mineX = -1;
    this.mineY = -1;
    this.mineProgress = 0;
    this.attackCooldown = 0;
    this.placeCooldown = 0;
    this.inventory = startingInventory();
    this.selected = 0;
    this.dead = false;
    this.flying = false;
    this.stepTimer = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  update(game, dt) {
    const input = game.input;
    const creative = game.mode === 'creative';
    const left = input.down('KeyA') || input.down('ArrowLeft');
    const right = input.down('KeyD') || input.down('ArrowRight');
    const up = input.down('Space') || input.down('KeyW') || input.down('ArrowUp');
    const down = input.down('KeyS') || input.down('ArrowDown');
    const jumpPressed = input.pressed('Space') || input.pressed('KeyW') || input.pressed('ArrowUp');
    const move = (right ? 1 : 0) - (left ? 1 : 0);
    if (move !== 0) this.facing = move;
    this.animTime += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.sinceDamage += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.placeCooldown = Math.max(0, this.placeCooldown - dt);

    if (creative) {
      this.flying = true;
      this.vx = approach(this.vx, move * 230, 2600 * dt);
      const targetVy = (up ? -1 : 0) * 210 + (down ? 1 : 0) * 210;
      this.vy = approach(this.vy, targetVy, 3000 * dt);
    } else {
      this.flying = false;
      const accel = this.onGround ? 1700 : 950;
      if (move !== 0) this.vx = approach(this.vx, move * 138, accel * dt);
      else this.vx = approach(this.vx, 0, (this.onGround ? 2000 : 220) * dt);

      this.vy += 1280 * dt;
      if (this.vy > 920) this.vy = 920;

      if (jumpPressed) this.jumpBuffer = 0.12;
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      if (this.onGround) this.coyote = 0.1;
      else this.coyote = Math.max(0, this.coyote - dt);

      if (this.jumpBuffer > 0 && this.coyote > 0) {
        this.vy = -365;
        this.jumpBuffer = 0;
        this.coyote = 0;
        game.audio.play('jump');
        game.spawnDust(this.cx, this.y + this.h, 4);
      }
      if (!up && this.vy < -150) this.vy += 1500 * dt;

      // langsame Heilung
      if (this.sinceDamage > 6 && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 2.2 * dt);
      }
    }

    const fallSpeed = this.vy;
    const res = moveBody(game.world, this, this.vx * dt, this.vy * dt);
    if (res.hitX) this.vx = 0;
    if (res.hitY) {
      if (this.vy > 0) {
        if (fallSpeed > 780 && !creative) {
          const dmg = Math.round((fallSpeed - 700) / 18);
          if (dmg > 0) this.takeDamage(dmg, this.cx, game, true);
        }
        if (fallSpeed > 320) {
          game.audio.play('land');
          game.spawnDust(this.cx, this.y + this.h, 5);
        }
      }
      this.vy = 0;
    }
    this.onGround = res.onGround;

    // Schrittstaub
    if (this.onGround && Math.abs(this.vx) > 60) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.22;
        game.spawnDust(this.cx - this.facing * 4, this.y + this.h, 2);
      }
    }

    // Animation
    if (this.onGround && Math.abs(this.vx) > 12) this.walkPhase += Math.abs(this.vx) * dt * 0.085;
    else if (this.onGround) this.walkPhase = 0;

    if (this.acting) this.swingPhase = Math.min(1, this.swingPhase + dt * 4.5);
    else this.swingPhase = Math.max(0, this.swingPhase - dt * 6);
    if (this.swingPhase >= 1) this.swingPhase = 0;

    // Kreativ-Modus: keine Herzen, kein Schaden
    if (creative) this.hp = this.maxHp;

    if (this.y > 20000) this.takeDamage(999, this.cx, game, true);
  }

  takeDamage(amount, fromX, game, ignoreInvuln = false) {
    if (game.mode === 'creative' || this.dead) return;
    if (this.invuln > 0 && !ignoreInvuln) return;
    this.hp -= amount;
    this.invuln = 0.9;
    this.sinceDamage = 0;
    this.hurtFlash = 0.3;
    const dir = Math.sign(this.cx - fromX) || 1;
    this.vx += dir * 110;
    this.vy = Math.min(this.vy, -130);
    game.shake(6, 0.25);
    game.audio.play('hurt');
    game.floatText(this.cx, this.y - 4, `-${Math.round(amount)}`, '#ff6a7a');
    game.spawnBlood(this.cx, this.cy);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      game.onPlayerDeath();
    }
  }

  addXp(amount, game) {
    this.xp += amount;
    let need = xpNeeded(this.level);
    while (this.xp >= need) {
      this.xp -= need;
      this.level++;
      this.maxHp += 10;
      this.hp = Math.min(this.maxHp, this.hp + 30);
      game.onLevelUp(this.level);
      need = xpNeeded(this.level);
    }
  }

  selectedItem() {
    const slot = this.inventory[this.selected];
    return slot ? slot.id : null;
  }
}

// ------------------------------------------------------------------ Monster
export const MOB_DEFS = {
  slime: { name: 'Schleim', w: 20, h: 14, hp: 32, damage: 8, speed: 42, xp: 6 },
  zombie: { name: 'Zombie', w: 14, h: 30, hp: 52, damage: 12, speed: 56, xp: 9 },
  bat: { name: 'Fledermaus', w: 16, h: 10, hp: 20, damage: 6, speed: 95, xp: 6 },
  demonEye: { name: 'Dämonenauge', w: 18, h: 12, hp: 30, damage: 9, speed: 78, xp: 8 },
  skeleton: { name: 'Skelett', w: 14, h: 30, hp: 66, damage: 14, speed: 48, xp: 12 },
};

export class Mob {
  constructor(type, x, y) {
    const def = MOB_DEFS[type];
    this.type = type;
    this.def = def;
    this.x = x;
    this.y = y;
    this.w = def.w;
    this.h = def.h;
    this.vx = 0;
    this.vy = 0;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.facing = -1;
    this.onGround = false;
    this.timer = Math.random() * 1.5;
    this.attackCd = 0;
    this.hurt = 0;
    this.dead = false;
    this.animTime = Math.random() * 8;
    this.jumpCd = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  update(game, dt) {
    const p = game.player;
    const dx = p.cx - this.cx;
    const dy = p.cy - this.cy;
    const dist = Math.hypot(dx, dy);
    const dir = Math.sign(dx) || 1;
    this.animTime += dt;
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.hurt = Math.max(0, this.hurt - dt * 5);
    this.jumpCd = Math.max(0, this.jumpCd - dt);

    if (dist > 70 * 16) {
      this.dead = true;
      return;
    }

    let gravity = true;
    switch (this.type) {
      case 'slime': {
        this.timer -= dt;
        if (this.onGround) {
          this.vx = approach(this.vx, 0, 500 * dt);
          if (this.timer <= 0 && dist < 34 * 16) {
            this.timer = 1.1 + Math.random() * 0.7;
            this.vy = -285;
            this.vx = dir * 85;
            this.facing = dir;
          }
        }
        break;
      }
      case 'zombie':
      case 'skeleton': {
        if (dist < 42 * 16 && Math.abs(dy) < 12 * 16) {
          this.facing = dir;
          this.vx = approach(this.vx, dir * this.def.speed, 500 * dt);
          if (this.onGround && Math.abs(this.vx) < this.def.speed * 0.5) this.vy = -320;
        } else {
          this.vx = approach(this.vx, 0, 400 * dt);
        }
        break;
      }
      case 'bat': {
        gravity = false;
        this.vx = approach(this.vx, dir * this.def.speed, 300 * dt);
        this.vy = approach(this.vy, Math.sign(dy) * 50 + Math.sin(this.animTime * 5) * 70, 300 * dt);
        break;
      }
      case 'demonEye': {
        gravity = false;
        this.vx = approach(this.vx, dir * this.def.speed, 220 * dt);
        this.vy = approach(this.vy, Math.sign(dy) * 60 + Math.cos(this.animTime * 3) * 50, 260 * dt);
        break;
      }
    }

    if (gravity) this.vy += 1150 * dt;
    if (this.vy > 800) this.vy = 800;
    const res = moveBody(game.world, this, this.vx * dt, this.vy * dt);
    if (res.hitX) {
      this.vx = 0;
      if (this.onGround && this.jumpCd <= 0) {
        this.vy = -300;
        this.jumpCd = 0.5;
      }
    }
    if (res.hitY) this.vy = 0;
    this.onGround = res.onGround;

    // Kontaktschaden
    if (aabb(this, p) && this.attackCd <= 0) {
      p.takeDamage(this.def.damage, this.cx, game);
      this.attackCd = 1;
    }
  }

  takeDamage(dmg, dirX, game) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hurt = 1;
    this.vx += Math.sign(dirX) * 110;
    this.vy = -120;
    game.floatText(this.cx, this.y - 2, `${Math.round(dmg)}`, '#ffe8a0');
    game.spawnHit(this.cx, this.cy);
    if (this.hp <= 0) {
      this.dead = true;
      game.onMobKilled(this);
    }
  }
}

// ------------------------------------------------------------------ NPC
export const NPC_DATA = {
  guide: {
    name: 'Gerald',
    title: 'Der Guide',
    shirt: '#4a8a6a',
    pants: '#2f4a3a',
    hair: '#6a4a2a',
    skin: '#e8b98a',
    hat: null,
  },
  merchant: {
    name: 'Mira',
    title: 'Händlerin',
    shirt: '#a85a6a',
    pants: '#4a2a3a',
    hair: '#c85a3a',
    skin: '#e8b98a',
    hat: 'bandana',
  },
  smith: {
    name: 'Bruno',
    title: 'Schmied',
    shirt: '#6a5a4a',
    pants: '#3a322a',
    hair: '#3a3a3a',
    skin: '#c8946a',
    hat: 'helmet',
  },
};

export class Npc {
  constructor(id, x, y) {
    this.id = id;
    this.data = NPC_DATA[id];
    this.x = x;
    this.y = y;
    this.w = 14;
    this.h = 30;
    this.homeX = x;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.animTime = Math.random() * 8;
    this.walkPhase = 0;
    this.timer = 2;
    this.talking = false;
    this.name = this.data.name;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  update(game, dt) {
    this.animTime += dt;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 2 + Math.random() * 3;
      this.dir = Math.random() > 0.45 ? (Math.random() > 0.5 ? 1 : -1) : 0;
    }
    if (this.talking) this.dir = 0;
    const away = this.x - this.homeX;
    if (Math.abs(away) > 70 && this.dir && Math.sign(away) === Math.sign(this.dir)) this.dir = 0;
    this.vx = approach(this.vx, (this.dir || 0) * 22, 200 * dt);
    if (this.dir) this.facing = this.dir;
    this.vy += 1100 * dt;
    const res = moveBody(game.world, this, this.vx * dt, this.vy * dt);
    if (res.hitX) {
      this.vx = 0;
      this.dir *= -1;
      if (this.onGround) this.vy = -280;
    }
    if (res.hitY) this.vy = 0;
    this.onGround = res.onGround;
    if (Math.abs(this.vx) > 4) this.walkPhase += Math.abs(this.vx) * dt * 0.1;
    else this.walkPhase = 0;
  }
}

// ------------------------------------------------------------------ PvP-Rivale
export class Rival {
  constructor(x, y, level = 1) {
    this.x = x;
    this.y = y;
    this.w = 14;
    this.h = 30;
    this.vx = 0;
    this.vy = 0;
    this.maxHp = 70 + level * 24;
    this.hp = this.maxHp;
    this.facing = -1;
    this.onGround = false;
    this.animTime = 0;
    this.walkPhase = 0;
    this.attackCd = 0.8;
    this.hurt = 0;
    this.dead = false;
    this.swing = 0;
    this.respawn = 0;
    this.name = 'Rivale';
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  update(game, dt) {
    const p = game.player;
    this.animTime += dt;
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.hurt = Math.max(0, this.hurt - dt * 4);
    this.swing = Math.max(0, this.swing - dt * 4);
    const dx = p.cx - this.cx;
    const dy = p.cy - this.cy;
    const dist = Math.abs(dx);
    const dir = Math.sign(dx) || 1;
    this.facing = dir;

    if (dist > 26) this.vx = approach(this.vx, dir * (110 + Math.min(60, Math.abs(dx) * 0.2)), 900 * dt);
    else this.vx = approach(this.vx, 0, 1200 * dt);

    this.vy += 1250 * dt;
    if (this.onGround && (dy < -10 || Math.abs(this.vx) < 10)) this.vy = -340;
    if (this.vy > 800) this.vy = 800;
    const res = moveBody(game.world, this, this.vx * dt, this.vy * dt);
    if (res.hitX && this.onGround) this.vy = -330;
    if (res.hitX) this.vx = 0;
    if (res.hitY) this.vy = 0;
    this.onGround = res.onGround;
    if (this.onGround && Math.abs(this.vx) > 8) this.walkPhase += Math.abs(this.vx) * dt * 0.09;

    if (dist < 38 && Math.abs(dy) < 34 && this.attackCd <= 0) {
      this.attackCd = 1.15;
      this.swing = 1;
      p.takeDamage(9 + Math.floor(game.player.level * 1.5), this.cx, game);
      game.audio.play('swing');
    }
  }

  takeDamage(dmg, dirX, game) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hurt = 1;
    this.vx += Math.sign(dirX) * 130;
    this.vy = -150;
    game.floatText(this.cx, this.y - 4, `${Math.round(dmg)}`, '#ffb0b0');
    game.spawnHit(this.cx, this.cy);
    if (this.hp <= 0) {
      this.dead = true;
      game.onRivalKilled();
    }
  }
}

// ------------------------------------------------------------------ Boss
export class Boss {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 68;
    this.h = 58;
    this.maxHp = 520;
    this.hp = this.maxHp;
    this.animTime = 0;
    this.state = 'hover';
    this.stateT = 1.4;
    this.phase = 1;
    this.dashVx = 0;
    this.dashVy = 0;
    this.chargeX = 0;
    this.chargeY = 0;
    this.touchCd = 0;
    this.shootCd = 2;
    this.minionCd = 3;
    this.hurt = 0;
    this.dead = false;
    this.name = 'Das Auge des Sturms';
    this.blink = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  update(game, dt) {
    if (this.dead) return;
    this.animTime += dt;
    this.hurt = Math.max(0, this.hurt - dt * 5);
    this.touchCd = Math.max(0, this.touchCd - dt);
    this.shootCd -= dt;
    this.minionCd -= dt;
    this.phase = this.hp < this.maxHp * 0.3 ? 3 : this.hp < this.maxHp * 0.6 ? 2 : 1;
    const p = game.player;
    const dx = p.cx - this.cx;
    const dy = p.cy - this.cy;
    const dist = Math.hypot(dx, dy);
    this.stateT -= dt;

    switch (this.state) {
      case 'hover': {
        const tx = p.cx + Math.sin(this.animTime * 0.8) * 100 - this.w / 2;
        const ty = p.cy - 85 + Math.sin(this.animTime * 1.6) * 26 - this.h / 2;
        this.x = lerp(this.x, tx, Math.min(1, dt * 1.7));
        this.y = lerp(this.y, ty, Math.min(1, dt * 1.7));
        if (this.stateT <= 0) {
          this.state = 'telegraph';
          this.stateT = 0.65;
          this.chargeX = dx;
          this.chargeY = dy;
        }
        break;
      }
      case 'telegraph': {
        this.x += Math.sin(this.animTime * 70) * 1.4;
        if (this.stateT <= 0) {
          const len = Math.hypot(this.chargeX, this.chargeY) || 1;
          const speed = 430 + this.phase * 70;
          this.dashVx = (this.chargeX / len) * speed;
          this.dashVy = (this.chargeY / len) * speed;
          this.state = 'dash';
          this.stateT = 0.55;
          game.audio.play('bossHit');
        }
        break;
      }
      case 'dash': {
        this.x += this.dashVx * dt;
        this.y += this.dashVy * dt;
        if (aabb(this, p) && this.touchCd <= 0) {
          p.takeDamage(16, this.cx, game);
          this.touchCd = 0.9;
        }
        if (Math.random() < 0.5) game.spawnBossTrail(this.cx + (Math.random() - 0.5) * 50, this.cy + (Math.random() - 0.5) * 40);
        if (this.stateT <= 0) {
          this.state = 'recover';
          this.stateT = 0.75;
        }
        break;
      }
      case 'recover': {
        this.y += Math.sin(this.animTime * 4) * 0.6;
        if (this.stateT <= 0) {
          this.state = 'hover';
          this.stateT = 1.5 - this.phase * 0.25;
        }
        break;
      }
    }

    if (this.state !== 'dash' && aabb(this, p) && this.touchCd <= 0) {
      p.takeDamage(12, this.cx, game);
      this.touchCd = 1;
    }

    // Projektile
    if (this.phase >= 2 && this.shootCd <= 0 && this.state === 'hover') {
      this.shootCd = this.phase === 3 ? 1.5 : 2.4;
      const base = Math.atan2(dy, dx);
      for (let i = -1; i <= 1; i++) {
        const a = base + i * 0.24;
        game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 200, Math.sin(a) * 200, 10, 'bossOrb'));
      }
      game.audio.play('bossHit');
    }

    // Diener in Phase 3
    if (this.phase === 3 && this.minionCd <= 0) {
      this.minionCd = 9;
      game.spawnMob('demonEye', this.cx + (Math.random() < 0.5 ? -60 : 60), this.cy - 30);
    }

    // Blinzeln
    this.blink -= dt;
    if (this.blink < -3 && Math.random() < dt * 0.6) this.blink = 0.22;

    // Aus solidem Gelände herausschieben (der Boss durchdringt Wände, soll aber nicht darin verschwinden)
    let guard = 0;
    while (game.world.isSolidPx(this.cx, this.cy) && guard < 40) {
      this.y -= 8;
      guard++;
    }

    // Wenn der Spieler weit weg ist, nachziehen
    if (dist > 60 * 16) {
      this.x = p.cx - this.w / 2;
      this.y = p.cy - 200;
    }
  }

  takeDamage(dmg, game) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hurt = 1;
    game.floatText(this.cx, this.y - 8, `${Math.round(dmg)}`, '#e8c8ff');
    game.spawnHit(this.cx, this.cy, '#c88aff');
    game.audio.play('bossHit');
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      game.onBossDefeated(this);
    }
  }
}

// ------------------------------------------------------------------ Projektile
export class Projectile {
  constructor(x, y, vx, vy, damage, kind = 'bossOrb') {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.kind = kind;
    this.life = 4;
    this.dead = false;
    this.animTime = 0;
  }

  update(game, dt) {
    this.animTime += dt;
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (game.world.isSolidPx(this.x, this.y)) {
      this.dead = true;
      game.spawnParticles(this.x, this.y, '#b06aff', 6, 60);
      return;
    }
    const p = game.player;
    const box = { x: p.x, y: p.y, w: p.w, h: p.h };
    if (aabb({ x: this.x - 5, y: this.y - 5, w: 10, h: 10 }, box)) {
      p.takeDamage(this.damage, this.x, game);
      this.dead = true;
      game.spawnParticles(this.x, this.y, '#b06aff', 8, 90);
    }
  }
}

// ------------------------------------------------------------------ Drops
export class Drop {
  constructor(x, y, itemId, count = 1) {
    this.x = x;
    this.y = y;
    this.w = 8;
    this.h = 8;
    this.itemId = itemId;
    this.count = count;
    this.vx = (Math.random() - 0.5) * 120;
    this.vy = -140 - Math.random() * 80;
    this.life = 300;
    this.pickupDelay = 0.35;
    this.bob = Math.random() * Math.PI * 2;
    this.dead = false;
    this.onGround = false;
  }

  update(game, dt) {
    this.pickupDelay = Math.max(0, this.pickupDelay - dt);
    this.bob += dt * 4;
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      return;
    }
    const p = game.player;
    const dx = p.cx - (this.x + 4);
    const dy = p.cy - (this.y + 4);
    const dist = Math.hypot(dx, dy);
    if (this.pickupDelay <= 0 && dist < 64) {
      const pull = 520 * dt;
      this.vx += (dx / (dist || 1)) * pull * 3;
      this.vy += (dy / (dist || 1)) * pull * 3;
      if (dist < 14) {
        const left = addItem(p.inventory, this.itemId, this.count);
        if (left < this.count) {
          const got = this.count - left;
          game.audio.play('pickup');
          game.floatText(p.cx, p.y - 6, `+${got} ${itemDef(this.itemId).name}`, '#e8e0a0');
          game.onItemCollected(this.itemId, got);
          this.count = left;
          if (left <= 0) this.dead = true;
        }
        return;
      }
    }
    this.vy += 900 * dt;
    const res = moveBody(game.world, this, this.vx * dt, this.vy * dt);
    if (res.hitX) this.vx *= -0.4;
    if (res.hitY) {
      this.vy *= -0.25;
      if (Math.abs(this.vy) < 30) this.vy = 0;
      this.vx *= 0.7;
      this.onGround = res.onGround;
    }
  }
}

// ------------------------------------------------------------------ Partikel & Text
export class Particle {
  constructor(x, y, vx, vy, color, life, size = 2, gravity = 400, fade = true) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.gravity = gravity;
    this.fade = fade;
    this.dead = false;
  }

  update(game, dt) {
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      return;
    }
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.gravity > 0 && game.world.isSolidPx(this.x, this.y)) {
      this.vy *= -0.3;
      this.vx *= 0.6;
      this.y -= 2;
    }
  }
}

export class FloatText {
  constructor(x, y, text, color = '#ffffff') {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.9;
    this.maxLife = 0.9;
    this.dead = false;
  }

  update(game, dt) {
    this.life -= dt;
    this.y -= 26 * dt;
    if (this.life <= 0) this.dead = true;
  }
}
