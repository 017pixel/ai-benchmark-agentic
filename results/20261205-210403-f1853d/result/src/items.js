// Items, Inventar-Helfer und Rezepte.
import { T } from './tiles.js';

// kind: block | tool | material | special
export const ITEMS = {
  dirt: { name: 'Erde', kind: 'block', tile: T.DIRT, color: '#7a4a2b' },
  stone: { name: 'Stein', kind: 'block', tile: T.STONE, color: '#7d7d86' },
  wood: { name: 'Holz', kind: 'block', tile: T.WOOD, color: '#8a5a2c' },
  sand: { name: 'Sand', kind: 'block', tile: T.SAND, color: '#d8c07a' },
  planks: { name: 'Bretter', kind: 'block', tile: T.PLANKS, color: '#b07a3e' },
  glass: { name: 'Glas', kind: 'block', tile: T.GLASS, color: '#a8d8e8' },
  torch: { name: 'Fackel', kind: 'block', tile: T.TORCH, color: '#ffb35c' },
  brick: { name: 'Ziegel', kind: 'block', tile: T.BRICK, color: '#9a5a4a' },
  snow: { name: 'Schnee', kind: 'block', tile: T.SNOW, color: '#e8eef5' },
  cactus: { name: 'Kaktus', kind: 'block', tile: T.CACTUS, color: '#4f8a4a' },
  deepstone: { name: 'Tiefstein', kind: 'block', tile: T.DEEPSTONE, color: '#4a3a55' },
  hellstone: { name: 'Glutstein', kind: 'block', tile: T.HELLSTONE, color: '#a83a2a' },

  gel: { name: 'Schleimgel', kind: 'material', color: '#7ed06a' },
  copper_ore: { name: 'Kupfererz', kind: 'material', color: '#c47a4a' },
  iron_ore: { name: 'Eisenerz', kind: 'material', color: '#b8b0a8' },
  gold_ore: { name: 'Golderz', kind: 'material', color: '#e8c14a' },
  crystal: { name: 'Kristall', kind: 'material', color: '#7ee8e0' },
  watcher_heart: { name: 'Auge des Sturms', kind: 'special', color: '#b06aff' },

  pickaxe_copper: { name: 'Kupfer-Spitzhacke', kind: 'tool', tool: 'pickaxe', power: 1.4, damage: 7, color: '#c47a4a' },
  pickaxe_iron: { name: 'Eisen-Spitzhacke', kind: 'tool', tool: 'pickaxe', power: 2.2, damage: 11, color: '#cfc8c0' },
  pickaxe_gold: { name: 'Gold-Spitzhacke', kind: 'tool', tool: 'pickaxe', power: 3.2, damage: 15, color: '#e8c14a' },
  axe_copper: { name: 'Kupfer-Axt', kind: 'tool', tool: 'axe', power: 1.6, damage: 9, color: '#c47a4a' },
  axe_iron: { name: 'Eisen-Axt', kind: 'tool', tool: 'axe', power: 2.6, damage: 14, color: '#cfc8c0' },
  sword_copper: { name: 'Kupfer-Schwert', kind: 'tool', tool: 'sword', damage: 16, color: '#c47a4a' },
  sword_iron: { name: 'Eisen-Schwert', kind: 'tool', tool: 'sword', damage: 26, color: '#cfc8c0' },
  sword_gold: { name: 'Gold-Schwert', kind: 'tool', tool: 'sword', damage: 40, color: '#e8c14a' },
  sword_crystal: { name: 'Kristallklinge', kind: 'tool', tool: 'sword', damage: 55, color: '#7ee8e0' },
  sword_watcher: { name: 'Wächterklinge', kind: 'tool', tool: 'sword', damage: 72, color: '#b06aff' },
};

export const itemDef = (id) => ITEMS[id] || { name: id, kind: 'material', color: '#999999' };
export const maxStack = (id) => (itemDef(id).kind === 'tool' ? 1 : 999);

export function itemName(id) {
  return itemDef(id).name;
}

export function itemColor(id) {
  return itemDef(id).color || '#999999';
}

// Inventar: Array von { id, count } | null
export function emptyInventory(size = 10) {
  return new Array(size).fill(null);
}

export function addItem(inv, id, count = 1) {
  const max = maxStack(id);
  // erst vorhandene Stapel füllen
  for (let i = 0; i < inv.length && count > 0; i++) {
    const slot = inv[i];
    if (slot && slot.id === id && slot.count < max) {
      const add = Math.min(max - slot.count, count);
      slot.count += add;
      count -= add;
    }
  }
  for (let i = 0; i < inv.length && count > 0; i++) {
    if (!inv[i]) {
      const add = Math.min(max, count);
      inv[i] = { id, count: add };
      count -= add;
    }
  }
  return count; // Rest, der nicht passte
}

export function countItem(inv, id) {
  let n = 0;
  for (const slot of inv) if (slot && slot.id === id) n += slot.count;
  return n;
}

export function removeItem(inv, id, count = 1) {
  for (let i = 0; i < inv.length && count > 0; i++) {
    const slot = inv[i];
    if (slot && slot.id === id) {
      const take = Math.min(slot.count, count);
      slot.count -= take;
      count -= take;
      if (slot.count <= 0) inv[i] = null;
    }
  }
  return count === 0;
}

export function hasItems(inv, reqs) {
  return reqs.every((r) => countItem(inv, r.id) >= r.count);
}

export function consumeItems(inv, reqs) {
  if (!hasItems(inv, reqs)) return false;
  for (const r of reqs) removeItem(inv, r.id, r.count);
  return true;
}

export const RECIPES = [
  { out: { id: 'planks', count: 4 }, in: [{ id: 'wood', count: 1 }] },
  { out: { id: 'torch', count: 4 }, in: [{ id: 'wood', count: 1 }, { id: 'gel', count: 1 }] },
  { out: { id: 'glass', count: 1 }, in: [{ id: 'sand', count: 2 }] },
  { out: { id: 'brick', count: 2 }, in: [{ id: 'stone', count: 2 }] },
  { out: { id: 'pickaxe_copper', count: 1 }, in: [{ id: 'copper_ore', count: 8 }, { id: 'wood', count: 2 }] },
  { out: { id: 'sword_copper', count: 1 }, in: [{ id: 'copper_ore', count: 6 }, { id: 'wood', count: 1 }] },
  { out: { id: 'axe_copper', count: 1 }, in: [{ id: 'copper_ore', count: 5 }, { id: 'wood', count: 2 }] },
  { out: { id: 'pickaxe_iron', count: 1 }, in: [{ id: 'iron_ore', count: 10 }, { id: 'wood', count: 2 }] },
  { out: { id: 'sword_iron', count: 1 }, in: [{ id: 'iron_ore', count: 8 }, { id: 'wood', count: 1 }] },
  { out: { id: 'axe_iron', count: 1 }, in: [{ id: 'iron_ore', count: 6 }, { id: 'wood', count: 2 }] },
  { out: { id: 'pickaxe_gold', count: 1 }, in: [{ id: 'gold_ore', count: 12 }, { id: 'wood', count: 3 }] },
  { out: { id: 'sword_gold', count: 1 }, in: [{ id: 'gold_ore', count: 10 }, { id: 'wood', count: 2 }] },
  { out: { id: 'sword_crystal', count: 1 }, in: [{ id: 'crystal', count: 6 }, { id: 'gold_ore', count: 4 }] },
  { out: { id: 'sword_watcher', count: 1 }, in: [{ id: 'watcher_heart', count: 1 }, { id: 'crystal', count: 4 }] },
];

export function startingInventory() {
  const inv = emptyInventory(30);
  inv[0] = { id: 'pickaxe_copper', count: 1 };
  inv[1] = { id: 'sword_copper', count: 1 };
  inv[2] = { id: 'axe_copper', count: 1 };
  inv[3] = { id: 'torch', count: 10 };
  return inv;
}
