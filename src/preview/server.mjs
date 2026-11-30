import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';

const MIME = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.hdr': 'application/octet-stream',
  '.exr': 'application/octet-stream',
  '.ktx2': 'application/octet-stream',
}));

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const { values } = parseArgs({
  options: {
    root: { type: 'string' },
    host: { type: 'string', default: '127.0.0.1' },
    port: { type: 'string' },
    run: { type: 'string' },
  },
});

if (!values.root || !values.port || !values.run) {
  console.error('Aufruf: preview/server.mjs --root <ordner> --host <host> --port <port> --run <id>');
  process.exit(64);
}
const root = fs.realpathSync(path.resolve(values.root));
if (!fs.statSync(root).isDirectory()) {
  console.error('Wurzel ist kein Verzeichnis.');
  process.exit(65);
}
const port = Number.parseInt(values.port, 10);
const runId = values.run;

function send(res, status, body, headers = {}) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': buffer.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': CSP,
    ...headers,
  });
  res.end(buffer);
}

function resolveFile(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.split('/').includes('..')) return null;
  let relative = decoded.replace(/^\/+/, '');
  if (relative === '') relative = 'index.html';
  let candidate = path.resolve(root, relative);
  if (!candidate.startsWith(`${root}${path.sep}`) && candidate !== root) return null;
  const tryFiles = [candidate];
  if (!path.extname(candidate)) tryFiles.push(path.resolve(root, 'index.html'));
  for (const file of tryFiles) {
    try {
      const stat = fs.lstatSync(file);
      if (!stat.isFile()) continue;
      const real = fs.realpathSync(file);
      if (!real.startsWith(`${root}${path.sep}`)) continue;
      return real;
    } catch {
      // Try the SPA fallback.
    }
  }
  return null;
}

const server = http.createServer((req, res) => {
  if (req.url === '/__bench_health') {
    send(res, 200, JSON.stringify({ ok: true, run: runId, pid: process.pid }), { 'Content-Type': 'application/json; charset=utf-8' });
    return;
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    send(res, 405, 'Methode nicht erlaubt.', { Allow: 'GET, HEAD' });
    return;
  }
  let pathname;
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    send(res, 400, 'Ungültige Anfrage.');
    return;
  }
  const file = resolveFile(pathname);
  if (!file) {
    send(res, 404, 'Nicht gefunden.');
    return;
  }
  const stat = fs.statSync(file);
  const mime = MIME.get(path.extname(file).toLowerCase()) || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': stat.size,
    'Cache-Control': 'no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': CSP,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(file).pipe(res);
});

server.on('error', (error) => {
  console.error(`[preview] ${error.code || error.message}`);
  process.exit(error.code === 'EADDRINUSE' ? 98 : 1);
});

server.listen(port, values.host, () => {
  console.log(`[preview] ${runId} auf http://${values.host}:${port}/ (root: ${root})`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
