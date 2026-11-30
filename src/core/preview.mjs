import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDir, nowIso, readJson, writeJsonAtomic } from './util.mjs';
import { readRun } from './runs.mjs';
import { validateProof } from './sandbox.mjs';

const PREVIEW_SERVER = fileURLToPath(new URL('../preview/server.mjs', import.meta.url));

export function previewStateDir(config) {
  return path.join(config.dataDir, 'previews');
}

export function previewStateFile(config, id) {
  return path.join(previewStateDir(config), `${id}.json`);
}

export function previewLogFile(config, id) {
  return path.join(previewStateDir(config), `${id}.log`);
}

export function staticRootFor(config, run) {
  if (!run.result?.available) return null;
  const localBase = path.join(config.dataDir, run.result.path || '');
  const publishedBase = path.join(config.resultsDir, run.id, 'result');
  const bases = [localBase, publishedBase].filter((base, index, all) => all.indexOf(base) === index);
  for (const base of bases) {
    for (const relative of ['dist', '.']) {
      const candidate = path.join(base, relative);
      if (fs.existsSync(path.join(candidate, 'index.html'))) return candidate;
    }
  }
  return null;
}

function canListen(host, port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, host);
  });
}

async function nextPort(config, host) {
  ensureDir(previewStateDir(config), 0o700);
  const used = new Set();
  for (const file of fs.existsSync(previewStateDir(config)) ? fs.readdirSync(previewStateDir(config)) : []) {
    if (!file.endsWith('.json')) continue;
    try {
      const state = readJson(path.join(previewStateDir(config), file));
      if (state.state === 'running' && state.port) used.add(state.port);
    } catch {
      // Ignore stale state.
    }
  }
  for (let port = config.preview.portStart; port <= config.preview.portEnd; port += 1) {
    if (used.has(port)) continue;
    if (await canListen(host, port)) return port;
  }
  throw new Error(`Kein freier Vorschau-Port zwischen ${config.preview.portStart} und ${config.preview.portEnd}.`);
}

function healthUrl(host, port) {
  const target = host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host;
  return `http://${target}:${port}/__bench_health`;
}

async function isHealthy(host, port) {
  try {
    const response = await fetch(healthUrl(host, port), { signal: AbortSignal.timeout(1200) });
    return response.ok;
  } catch {
    return false;
  }
}

export function pidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function pidMatches(pid, runId) {
  try {
    const cmdline = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0');
    return cmdline.includes(PREVIEW_SERVER) && cmdline.includes(runId);
  } catch {
    return false;
  }
}

export async function previewStatus(config, id) {
  const file = previewStateFile(config, id);
  if (!fs.existsSync(file)) return { runId: id, state: 'stopped', pid: null, url: null };
  const state = readJson(file);
  if (state.state !== 'running') return state;
  if (!pidAlive(state.pid) || !pidMatches(state.pid, id)) {
    const next = { ...state, state: 'stopped', stoppedAt: nowIso(), reason: 'Prozess nicht mehr aktiv.' };
    writeJsonAtomic(file, next);
    return next;
  }
  const healthy = await isHealthy(state.host, state.port);
  if (!healthy) return { ...state, state: 'failed', reason: 'Healthcheck antwortet nicht.' };
  return state;
}

export async function startPreview(config, id, { host } = {}) {
  const proof = validateProof(config);
  if (!proof.valid) {
    throw new Error(`Vorschau gesperrt: ${proof.reasons.join(' ')} Zuerst "bench isolation probe" ausführen.`);
  }
  const run = readRun(config, id);
  const root = staticRootFor(config, run);
  if (!root) throw new Error('Dieser Lauf hat kein statisches Ergebnis (dist/index.html oder index.html).');
  const existing = await previewStatus(config, id);
  if (existing.state === 'running') return existing;
  if (existing.state === 'failed' && existing.pid) await stopPreview(config, id, { keepState: true }).catch(() => {});

  const bindHost = host || config.preview.host || config.hub.host;
  const port = await nextPort(config, bindHost);
  ensureDir(previewStateDir(config), 0o700);
  const log = previewLogFile(config, id);
  const logFd = fs.openSync(log, 'a', 0o600);
  const child = spawn(process.execPath, [PREVIEW_SERVER, '--root', root, '--host', bindHost, '--port', String(port), '--run', id], {
    detached: true,
    stdio: ['ignore', logFd, logFd],
    env: { PATH: '/usr/local/bin:/usr/bin:/bin', NODE_ENV: 'production' },
  });
  child.unref();
  fs.closeSync(logFd);
  const state = {
    runId: id,
    state: 'starting',
    pid: child.pid,
    port,
    host: bindHost,
    url: `http://${bindHost}:${port}/`,
    root,
    startedAt: nowIso(),
    log,
  };
  writeJsonAtomic(previewStateFile(config, id), state);
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (await isHealthy(bindHost, port)) {
      state.state = 'running';
      writeJsonAtomic(previewStateFile(config, id), state);
      return state;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
  const tail = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').slice(-1200) : '';
  const failed = { ...state, state: 'failed', stoppedAt: nowIso(), reason: 'Vorschau-Server startet nicht.', logTail: tail };
  writeJsonAtomic(previewStateFile(config, id), failed);
  throw new Error(`Vorschau startet nicht. Log: ${log}`);
}

export async function stopPreview(config, id, { keepState = false } = {}) {
  const file = previewStateFile(config, id);
  if (!fs.existsSync(file)) return { runId: id, state: 'stopped' };
  const state = readJson(file);
  if (state.pid && pidAlive(state.pid)) {
    try { process.kill(-state.pid, 'SIGTERM'); } catch { try { process.kill(state.pid, 'SIGTERM'); } catch { /* gone */ } }
    const deadline = Date.now() + 2500;
    while (Date.now() < deadline && pidAlive(state.pid)) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (pidAlive(state.pid)) {
      try { process.kill(-state.pid, 'SIGKILL'); } catch { try { process.kill(state.pid, 'SIGKILL'); } catch { /* gone */ } }
    }
  }
  const next = { ...state, state: keepState ? 'stopping' : 'stopped', stoppedAt: nowIso() };
  writeJsonAtomic(file, next);
  return next;
}

export async function listPreviews(config) {
  ensureDir(previewStateDir(config), 0o700);
  const results = [];
  for (const file of fs.readdirSync(previewStateDir(config))) {
    if (!file.endsWith('.json')) continue;
    const state = readJson(path.join(previewStateDir(config), file));
    results.push(await previewStatus(config, state.runId));
  }
  return results.sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')));
}
