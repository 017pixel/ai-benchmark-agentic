// Welten in localStorage speichern und laden.
const STORAGE_KEY = 'terrakern.worlds.v1';

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { slots: [null, null, null], lastSlot: 0 };
    const data = JSON.parse(raw);
    return {
      slots: Array.isArray(data.slots) ? [data.slots[0] || null, data.slots[1] || null, data.slots[2] || null] : [null, null, null],
      lastSlot: Number.isInteger(data.lastSlot) ? data.lastSlot : 0,
    };
  } catch {
    return { slots: [null, null, null], lastSlot: 0 };
  }
}

function writeAll(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.warn('Speichern fehlgeschlagen', err);
    return false;
  }
}

export function getSlots() {
  return readAll();
}

export function saveToSlot(slot, saveData) {
  const all = readAll();
  all.slots[slot] = saveData;
  all.lastSlot = slot;
  return writeAll(all);
}

export function loadFromSlot(slot) {
  const all = readAll();
  return all.slots[slot] || null;
}

export function deleteSlot(slot) {
  const all = readAll();
  all.slots[slot] = null;
  if (all.lastSlot === slot) all.lastSlot = 0;
  writeAll(all);
}

export function getLastSlot() {
  return readAll().lastSlot;
}

export function hasAnySave() {
  return readAll().slots.some(Boolean);
}

export function slotSummary(save) {
  if (!save) return null;
  const date = new Date(save.savedAt || Date.now());
  const d = date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const t = date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return `${save.name || 'Welt'} · ${d} ${t} · Level ${save.player?.level ?? 1}`;
}
