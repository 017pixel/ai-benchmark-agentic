// Tile-Registry. Jede Tile hat Eigenschaften für Kollision, Abbau und Optik.

export const T = {
  AIR: 0,
  DIRT: 1,
  GRASS: 2,
  STONE: 3,
  WOOD: 4,
  LEAVES: 5,
  SAND: 6,
  PLANKS: 7,
  GLASS: 8,
  TORCH: 9,
  COPPER: 10,
  IRON: 11,
  GOLD: 12,
  CRYSTAL: 13,
  BRICK: 14,
  SNOW: 15,
  CACTUS: 16,
  ALTAR: 17,
  DEEPSTONE: 18,
  HELLSTONE: 19,
};

// solid: blockiert Bewegung. hardness: Basis-Abbauzeit in Sekunden.
// drop: Item-ID, die beim Abbau fällt. light: Lichtstärke 0..15.
export const TILE_DEFS = {
  [T.AIR]: { name: 'Luft', solid: false, hardness: 0, color: '#000000' },
  [T.DIRT]: { name: 'Erde', solid: true, hardness: 0.45, drop: 'dirt', color: '#7a4a2b' },
  [T.GRASS]: { name: 'Gras', solid: true, hardness: 0.45, drop: 'dirt', color: '#5f8f3e' },
  [T.STONE]: { name: 'Stein', solid: true, hardness: 0.85, drop: 'stone', color: '#7d7d86' },
  [T.WOOD]: { name: 'Holz', solid: true, hardness: 0.7, drop: 'wood', color: '#8a5a2c', axeBonus: 2.2 },
  [T.LEAVES]: { name: 'Blätter', solid: false, hardness: 0.25, drop: null, color: '#3f7d38', axeBonus: 3 },
  [T.SAND]: { name: 'Sand', solid: true, hardness: 0.4, drop: 'sand', color: '#d8c07a' },
  [T.PLANKS]: { name: 'Bretter', solid: true, hardness: 0.55, drop: 'planks', color: '#b07a3e', axeBonus: 1.8 },
  [T.GLASS]: { name: 'Glas', solid: true, hardness: 0.3, drop: 'glass', color: '#a8d8e8' },
  [T.TORCH]: { name: 'Fackel', solid: false, hardness: 0.05, drop: 'torch', color: '#ffb35c', light: 13 },
  [T.COPPER]: { name: 'Kupfererz', solid: true, hardness: 1.1, drop: 'copper_ore', color: '#c47a4a' },
  [T.IRON]: { name: 'Eisenerz', solid: true, hardness: 1.5, drop: 'iron_ore', color: '#b8b0a8' },
  [T.GOLD]: { name: 'Golderz', solid: true, hardness: 1.9, drop: 'gold_ore', color: '#e8c14a' },
  [T.CRYSTAL]: { name: 'Kristall', solid: true, hardness: 2.1, drop: 'crystal', color: '#7ee8e0', light: 7 },
  [T.BRICK]: { name: 'Ziegel', solid: true, hardness: 1.2, drop: 'brick', color: '#9a5a4a' },
  [T.SNOW]: { name: 'Schnee', solid: true, hardness: 0.4, drop: 'snow', color: '#e8eef5' },
  [T.CACTUS]: { name: 'Kaktus', solid: true, hardness: 0.5, drop: 'cactus', color: '#4f8a4a', axeBonus: 1.4 },
  [T.ALTAR]: { name: 'Altar', solid: true, hardness: Infinity, drop: null, color: '#8a5ad8', light: 10 },
  [T.DEEPSTONE]: { name: 'Tiefstein', solid: true, hardness: 1.6, drop: 'deepstone', color: '#4a3a55' },
  [T.HELLSTONE]: { name: 'Glutstein', solid: true, hardness: 2.4, drop: 'hellstone', color: '#a83a2a', light: 6 },
};

export const isSolidTile = (id) => TILE_DEFS[id]?.solid ?? false;
export const isAirTile = (id) => id === T.AIR;
export const tileName = (id) => TILE_DEFS[id]?.name ?? '?';
export const tileColor = (id) => TILE_DEFS[id]?.color ?? '#888888';
export const tileLight = (id) => TILE_DEFS[id]?.light ?? 0;
