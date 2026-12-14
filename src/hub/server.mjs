import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repoInfo, resolveHost } from '../core/config.mjs';
import { evaluateRun, listRuns, readAvailableRun } from '../core/runs.mjs';
import { previewStatus, startPreview, stopPreview } from '../core/preview.mjs';
import { renderError, renderOverview, renderRun } from './render.mjs';

const ASSETS = fileURLToPath(new URL('./assets', import.meta.url));
// A running 0.3 hub still reads hub.css from disk until the service is restarted.
const ASSET_FILES = new Set(['hub.css', 'hub-layout.css', 'hub.js', 'run-filters.js']);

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
  const run = readAvailableRun(config, id);
  return run && { ...run, taskText: readTaskText(config, run) };
}

function originRejected(req) {
  const origin = req.headers.origin;
  // Opaque origins (Origin: null) occur in sandboxed preview browsers
  // that send no Sec-Fetch headers. The per-process token remains the
  // CSRF defence for those; a readable foreign Origin is still rejected.
  if (!origin || origin === 'null') return false;
  try {
    return new URL(origin).host !== req.headers.host;
  } catch {
    return true;
  }
}

async function readForm(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 32_768) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

async function saveFeedback(req, res, { config, run, token, url, version, preview }) {
  const type = req.headers['content-type']?.split(';')[0];
  if (type !== 'application/x-www-form-urlencoded') {
    sendHtml(res, 415, renderError({ title: 'Ungültiges Formular', message: 'Öffne den Lauf erneut.', version }));
    return;
  }
  const form = await readForm(req);
  if (!form) {
    sendHtml(res, 413, renderError({ title: 'Bewertung zu lang', message: 'Begrenze die Begründung auf 2.000 Zeichen.', version }));
    return;
  }
  if (form.get('token') !== token) {
    sendHtml(res, 403, renderError({ title: 'Formular abgelaufen', message: 'Öffne den Lauf erneut und speichere die Bewertung noch einmal.', version }));
    return;
  }
  if (originRejected(req)) {
    sendHtml(res, 403, renderError({ title: 'Ungültiger Aufruf', message: 'Öffne den Lauf erneut.', version }));
    return;
  }

  const score = form.get('score') || '';
  const text = (form.get('feedback') || '').trim();
  let error;
  if (!/^\d{1,3}$/.test(score) || Number(score) < 1 || Number(score) > 100) {
    error = 'Gib eine ganze Zahl von 1 bis 100 ein.';
  } else if (!text || text.length > 2000) {
    error = 'Gib eine Begründung mit höchstens 2.000 Zeichen ein.';
  }
  let status = 422;
  if (!error) {
    try {
      evaluateRun(config, run.id, { kind: 'personal', score, text });
    } catch (writeError) {
      console.error(`[hub] Bewertung für ${run.id}: ${writeError.message}`);
      status = 500;
      error = 'Die Bewertung konnte nicht gespeichert werden. Versuche es erneut.';
    }
  }
  if (error) {
    sendHtml(res, status, renderRun({
      run, preview, query: url.searchParams, token, version, feedbackForm: { score, text, error },
    }));
    return;
  }

  url.searchParams.set('feedback', 'saved');
  res.writeHead(303, headers({
    Location: `/runs/${encodeURIComponent(run.id)}${url.search}#bewertung`,
    'Cache-Control': 'no-store',
  }));
  res.end();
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
        if (req.headers['x-bench-token'] !== token || originRejected(req)) {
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
      const feedbackMatch = pathname.match(/^\/runs\/([a-z0-9-]+)\/feedback$/);
      if (pathname.startsWith('/runs/')) {
        const id = feedbackMatch ? feedbackMatch[1] : decodeURIComponent(pathname.slice('/runs/'.length));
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
        if (feedbackMatch) {
          if (req.method !== 'POST') {
            sendHtml(res, 405, renderError({ title: 'Methode nicht erlaubt', message: 'Bewerte den Lauf über das Formular.', version: info.version }), { Allow: 'POST' });
          } else {
            await saveFeedback(req, res, { config, run, token, url, version: info.version, preview });
          }
          return;
        }
        sendHtml(res, 200, renderRun({ run, preview, query: url.searchParams, token, version: info.version }));
        return;
      }
      if (pathname === '/') {
        const runs = listRuns(config);
        sendHtml(res, 200, renderOverview({
          runs,
          query: url.searchParams,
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
