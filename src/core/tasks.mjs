import fs from 'node:fs';
import path from 'node:path';
import { sha256 } from './util.mjs';

const IGNORED = new Set(['QUELLE.txt', 'LICENSE-original.txt', 'README.md']);

export function listTasks(root) {
  const promptDir = path.join(root, 'prompts');
  if (!fs.existsSync(promptDir)) return [];
  return fs
    .readdirSync(promptDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !IGNORED.has(entry.name))
    .map((entry) => readTask(root, entry.name))
    .sort((a, b) => a.file.localeCompare(b.file, 'de'));
}

export function readTask(root, fileOrName) {
  const promptDir = path.join(root, 'prompts');
  const name = path.basename(String(fileOrName));
  const file = path.join(promptDir, name);
  if (!fs.existsSync(file)) throw new Error(`Aufgabe nicht gefunden: ${name}`);
  const bytes = fs.readFileSync(file);
  const text = bytes.toString('utf8');
  return {
    file: name,
    title: titleOf(text, name),
    excerpt: excerptOf(text),
    sha256: sha256(bytes),
    bytes: bytes.length,
    text,
  };
}

function excerptOf(text, length = 220) {
  const plain = String(text || '')
    .replace(/^#{1,6}\s+.*$/gm, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= length) return plain;
  return `${plain.slice(0, length).replace(/\s+\S*$/, '')}…`;
}

function titleOf(text, fileName) {
  const heading = text.match(/^#\s+(.+)$/m);
  const fallback = fileName.replace(/\.md$/i, '').replaceAll('_', ' ');
  if (!heading) return fallback;
  const title = heading[1].trim();
  const generic = /^(aufgabe|höchste qualitätsanforderungen|benchmark|prompt)$/i;
  if (generic.test(title)) return fallback;
  return title;
}

export function taskSnapshot(root, fileOrName, destination) {
  const task = readTask(root, fileOrName);
  fs.copyFileSync(path.join(root, 'prompts', task.file), destination);
  return task;
}
