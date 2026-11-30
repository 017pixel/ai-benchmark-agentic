import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function envInt(name) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return undefined;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : undefined;
}

export function loadConfig(overrides = {}) {
  const base = readJson(path.join(REPO_ROOT, 'config', 'bench.config.json'));
  const config = {
    ...base,
    root: REPO_ROOT,
    dataDir: process.env.BENCH_DATA_DIR || path.join(REPO_ROOT, '.data'),
    resultsDir: process.env.BENCH_RESULTS_DIR || path.join(REPO_ROOT, 'results'),
    hub: {
      ...base.hub,
      host: process.env.BENCH_HUB_HOST || base.hub.host,
      port: envInt('BENCH_HUB_PORT') ?? base.hub.port,
    },
    preview: {
      ...base.preview,
      host: process.env.BENCH_PREVIEW_HOST || process.env.BENCH_HUB_HOST || null,
    },
    sandbox: { ...base.sandbox },
  };
  return {
    ...config,
    ...overrides,
    hub: { ...config.hub, ...(overrides.hub || {}) },
    preview: { ...config.preview, ...(overrides.preview || {}) },
    publish: { ...config.publish, ...(overrides.publish || {}) },
    sandbox: { ...config.sandbox, ...(overrides.sandbox || {}) },
  };
}

export function resolveHost(value) {
  if (!value || value === 'tailscale') {
    try {
      const out = execFileSync('tailscale', ['ip', '-4'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 3000,
      });
      const ip = out.split('\n').map((line) => line.trim()).find(Boolean);
      if (ip) return ip;
    } catch {
      // Tailscale is optional outside the fleet.
    }
    return '127.0.0.1';
  }
  return value;
}

export function repoInfo() {
  return {
    root: REPO_ROOT,
    packageName: readJson(path.join(REPO_ROOT, 'package.json')).name,
    version: readJson(path.join(REPO_ROOT, 'package.json')).version,
  };
}
