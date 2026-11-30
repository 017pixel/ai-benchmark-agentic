import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function nowIso() {
  return new Date().toISOString();
}

export function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function shortHash(data, length = 12) {
  return sha256(data).slice(0, length);
}

export function randomHex(bytes = 4) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function slugify(value, fallback = 'eintrag') {
  const slug = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || fallback;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unbekannt';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDate(iso) {
  if (!iso) return 'unbekannt';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unbekannt';
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function hostName() {
  return os.hostname();
}

export function ensureDir(dir, mode = 0o700) {
  fs.mkdirSync(dir, { recursive: true, mode });
  return dir;
}

export function isInside(parent, child) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function safeJoin(root, unsafe) {
  const clean = String(unsafe || '').replaceAll('\\', '/');
  if (clean.includes('\0')) throw new Error('Ungültiger Pfad.');
  const decoded = decodeURIComponent(clean);
  const target = path.resolve(root, `.${path.posix.sep}${decoded}`);
  if (!isInside(root, target)) throw new Error('Pfad verlässt das Ergebnisverzeichnis.');
  return target;
}

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== null) return fallback;
    throw error;
  }
}

export function writeJsonAtomic(file, value, mode = 0o600) {
  ensureDir(path.dirname(file));
  const temporary = `${file}.${process.pid}.${randomHex(4)}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode });
  fs.renameSync(temporary, file);
  return file;
}

export function writeTextAtomic(file, value, mode = 0o600) {
  ensureDir(path.dirname(file));
  const temporary = `${file}.${process.pid}.${randomHex(4)}.tmp`;
  fs.writeFileSync(temporary, value, { mode });
  fs.renameSync(temporary, file);
  return file;
}

export function withDirLock(dir, fn, { retries = 40, waitMs = 25 } = {}) {
  const lock = `${dir}.lock`;
  ensureDir(path.dirname(lock));
  let acquired = false;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      fs.mkdirSync(lock, { mode: 0o700 });
      acquired = true;
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const age = Date.now() - fs.statSync(lock).mtimeMs;
      if (age > 30_000) {
        fs.rmSync(lock, { recursive: true, force: true });
        continue;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, waitMs);
    }
  }
  if (!acquired) throw new Error(`Sperre für ${dir} konnte nicht gesetzt werden.`);
  try {
    return fn();
  } finally {
    fs.rmSync(lock, { recursive: true, force: true });
  }
}

export function runGit(args, { cwd, timeout = 5000 } = {}) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout,
    }).trim();
  } catch {
    return null;
  }
}

export function compareIsoDesc(a, b) {
  return String(b || '').localeCompare(String(a || ''));
}
