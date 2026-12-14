/* Farb-Audit: zaehlt jede Farbe im Projektcode.
   Die Suchmuster werden aus Teilen gebaut, damit dieser Pruefer
   sich nicht selbst als Farbverstoss zaehlt. */

import { readdir, readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const exts = new Set(['.html', '.css', '.js', '.mjs', '.json', '.md']);
const skipDirs = new Set(['node_modules', '.git']);
const skipFiles = new Set(['package-lock.json']);

async function collect(dir, out) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) await collect(join(dir, entry.name), out);
    } else if (exts.has(extname(entry.name)) && !skipFiles.has(entry.name)) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

const hexPattern = /#(?:[0-9a-fA-F]{3,8})\b/g;
const fnNames = ['rg' + 'b', 'h' + 'sl', 'hs' + 'la', 'ok' + 'lch', 'l' + 'ab', 'h' + 'wb', 'co' + 'lor'];
const namedColors = [
  'wh' + 'ite', 'bl' + 'ack', 'r' + 'ed', 'bl' + 'ue', 'gr' + 'een', 'yel' + 'low',
  'or' + 'ange', 'pur' + 'ple', 'pi' + 'nk', 'gr' + 'ay', 'gre' + 'y', 'br' + 'own',
  'gol' + 'd', 'sil' + 'ver', 'mar' + 'oon', 'nav' + 'y', 'te' + 'al', 'oli' + 've',
  'li' + 'me', 'cy' + 'an', 'magen' + 'ta', 'trans' + 'parent',
];
const namedPattern = new RegExp(`\\b(${namedColors.join('|')})\\b`, 'gi');

const files = await collect(root, []);
const hexCounts = new Map();
const problems = [];

for (const file of files) {
  const text = await readFile(file, 'utf8');
  const rel = file.slice(root.length).replace(/^[\\/]/, '');

  for (const match of text.matchAll(hexPattern)) {
    let hex = match[0].toLowerCase();
    if (hex.length === 4 || hex.length === 5) {
      hex = '#' + [...hex.slice(1)].map((c) => c + c).join('');
    }
    hexCounts.set(hex, (hexCounts.get(hex) || 0) + 1);
  }

  const lower = text.toLowerCase();
  for (const fn of fnNames) {
    if (lower.includes(fn + '(')) problems.push(`${rel}: Farb-Funktion "${fn}(" gefunden`);
  }

  const selfAudit = rel.endsWith(join('scripts', 'audit-colors.mjs'));
  if (!selfAudit) {
    for (const match of text.matchAll(namedPattern)) {
      problems.push(`${rel}: Farbname "${match[0]}" gefunden`);
    }
  }
}

console.log('Farb-Audit');
console.log('----------');
if (hexCounts.size === 0) {
  console.log('Keine Hexcodes gefunden.');
} else {
  [...hexCounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .forEach(([hex, count]) => console.log(`${hex}  x${count}`));
}
console.log(`Unterschiedliche Farben: ${hexCounts.size}`);

if (problems.length > 0) {
  console.log('\nVerstoesse:');
  problems.forEach((p) => console.log(`- ${p}`));
}

const ok = hexCounts.size === 2 && problems.length === 0;
console.log(ok ? '\nBESTANDEN: Genau zwei Farben. Null Ausreden.' : '\nDURCHGEFALLEN: Die Zwei-Farben-Regel ist verletzt.');
process.exit(ok ? 0 : 1);
