import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repoInfo, resolveHost } from '../core/config.mjs';
import { listRuns, readRun } from '../core/runs.mjs';
import { listTasks } from '../core/tasks.mjs';
import { previewStatus, startPreview, stopPreview } from '../core/preview.mjs';
import { proofSummary, sandboxCapabilities } from '../core/sandbox.mjs';
import { T3_DELEGATION } from '../core/t3.mjs';
import { renderError, renderIsolation, renderOverview, renderRun } from './render.mjs';

const ASSETS = fileURLToPath(new URL('./assets', import.meta.url));
const ASSET_FILES = new Set(['hub.css', 'hub.js']);

function headers(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': [
      "default-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
    ].join('; '),
    ...extra,
  };
}

function sendHtml(res, status, html, extra = {}) {
  const body = Buffer.from(html);
  res.writeHead(status, headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    ...extra,
  }));
  res.end(body);
}

function sendJson(res, status, value) {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
  }));
  res.end(body);
}

function readTaskText(config, run) {
  const safeId = path.basename(String(run.id || ''));
  const candidates = [
    path.join(config.dataDir, 'runs', safeId, 'task.md'),
    path.join(config.resultsDir, safeId, 'task.md'),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  }
  return '';
}

function loadRun(config, id) {
  if (!/^[a-z0-9][a-z0-9-]{5,80}$/.test(id)) return null;
  try {
    const run = readRun(config, id);
    return { ...run, taskText: readTaskText(config, run), _local: true, _published: Boolean(run.publication?.published) };
  } catch {
    const file = path.join(config.resultsDir, id, 'run.json');
    if (!fs.existsSync(file)) return null;
    const run = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { ...run, taskText: readTaskText(config, run), _local: false, _published: true };
  }
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === req.headers.host;
  } catch {
    return false;
  }
}

export function createHub(config, { host, port, token = crypto.randomBytes(24).toString('hex') } = {}) {
  const bindHost = host || resolveHost(config.hub.host);
  const bindPort = port || config.hub.port;
  const info = repoInfo();
  const previewHost = bindHost === '0.0.0.0' || bindHost === '::' ? '127.0.0.1' : bindHost;

  const server = http.createServer(async (req, res) => {
    const started = Date.now();
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    try {
      if (pathname === '/healthz') {
        sendJson(res, 200, {
          ok: true,
          version: info.version,
          host: bindHost,
          runs: listRuns(config).length,
          time: new Date().toISOString(),
        });
        return;
      }
      if (pathname.startsWith('/assets/')) {
        const name = pathname.slice('/assets/'.length);
        if (!ASSET_FILES.has(name)) {
          sendJson(res, 404, { error: 'Nicht gefunden.' });
          return;
        }
        const file = path.join(ASSETS, name);
        const body = fs.readFileSync(file);
        res.writeHead(200, headers({
          'Content-Type': name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
          'Content-Length': body.length,
          'Cache-Control': 'no-store',
        }));
        res.end(body);
        return;
      }
      if (pathname === '/isolation') {
        sendHtml(res, 200, renderIsolation({
          proof: proofSummary(config),
          capabilities: sandboxCapabilities(),
          t3: T3_DELEGATION,
          token,
          version: info.version,
        }));
        return;
      }
      if (pathname === '/api/runs') {
        sendJson(res, 200, { runs: listRuns(config) });
        return;
      }
      const previewMatch = pathname.match(/^\/api\/preview\/([a-z0-9-]+)(?:\/(start|stop))?$/);
      if (previewMatch) {
        const id = previewMatch[1];
        const action = previewMatch[2] || null;
        if (req.method === 'GET' && !action) {
          sendJson(res, 200, await previewStatus(config, id));
          return;
        }
        if (req.method !== 'POST' || !action) {
          sendJson(res, 405, { error: 'Methode nicht erlaubt.' });
          return;
        }
        if (req.headers['x-bench-token'] !== token || !originAllowed(req)) {
          sendJson(res, 403, { error: 'Ungültiger Aufruf.' });
          return;
        }
        try {
          if (action === 'start') {
            const state = await startPreview(config, id, { host: previewHost });
            sendJson(res, 200, { ok: true, ...state });
          } else {
            const state = await stopPreview(config, id);
            sendJson(res, 200, { ok: true, ...state });
          }
        } catch (error) {
          sendJson(res, 409, { error: error.message });
        }
        return;
      }
      if (pathname.startsWith('/runs/')) {
        const id = decodeURIComponent(pathname.slice('/runs/'.length));
        if (!/^[a-z0-9][a-z0-9-]{5,80}$/.test(id)) {
          sendHtml(res, 404, renderError({ title: 'Nicht gefunden', message: 'Dieser Lauf existiert nicht.', token, version: info.version }));
          return;
        }
        const run = loadRun(config, id);
        if (!run) {
          sendHtml(res, 404, renderError({ title: 'Nicht gefunden', message: 'Dieser Lauf existiert nicht.', token, version: info.version }));
          return;
        }
        const preview = await previewStatus(config, id).catch(() => null);
        sendHtml(res, 200, renderRun({ run, preview, proof: proofSummary(config), token, version: info.version }));
        return;
      }
      if (pathname === '/') {
        const runs = listRuns(config);
        const tasks = listTasks(config.root);
        sendHtml(res, 200, renderOverview({
          runs,
          tasks,
          query: {
            task: url.searchParams.get('task') || '',
            model: url.searchParams.get('model') || '',
            status: url.searchParams.get('status') || '',
          },
          token,
          version: info.version,
        }));
        return;
      }
      sendHtml(res, 404, renderError({ title: 'Nicht gefunden', message: 'Diese Seite gibt es nicht.', token, version: info.version }));
    } catch (error) {
      console.error(`[hub] ${req.method} ${pathname} ${error.stack || error.message}`);
      if (pathname.startsWith('/api/')) sendJson(res, 500, { error: 'Interner Fehler.' });
      else sendHtml(res, 500, renderError({ title: 'Fehler', message: 'Die Anfrage konnte nicht verarbeitet werden.', token, version: info.version }));
    } finally {
      if (process.env.BENCH_HUB_LOG !== '0') {
        console.log(`[hub] ${req.method} ${pathname} ${Date.now() - started}ms`);
      }
    }
  });

  return { server, host: bindHost, port: bindPort, token, url: `http://${bindHost}:${bindPort}/` };
}

export function listenHub(hub) {
  return new Promise((resolve, reject) => {
    hub.server.once('error', reject);
    hub.server.listen(hub.port, hub.host, () => {
      hub.server.off('error', reject);
      resolve(hub);
    });
  });
}
