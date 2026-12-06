import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureDir, isInside, sha256, writeJsonAtomic } from './util.mjs';
import { directoryStats, listRuns, readRun, summaryOf } from './runs.mjs';

const SECRET_PATTERNS = [
  { id: 'private-key', pattern: /-----BEGIN (?:RSA |EC |OPENSSH |PGP |DSA )?PRIVATE KEY-----/ },
  { id: 'github-token', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/ },
  { id: 'github-fine-grained', pattern: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { id: 'openai-style-key', pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { id: 'aws-access-key', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: 'slack-token', pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: 'google-api-key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: 'jwt', pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  { id: 'tailscale-key', pattern: /\btskey-[A-Za-z0-9_-]{10,}\b/ },
  { id: 'bearer-token', pattern: /authorization:\s*bearer\s+[A-Za-z0-9._~+/-]{20,}/i },
  { id: 'assigned-secret', pattern: /(?:api[_-]?key|secret|token|password|passwd|pwd)\s*[:=]\s*['"][^'"\n]{12,}['"]/i },
];

const SECRET_NAMES = [
  /^\.env$/i,
  /^\.env\.(?!example$)/i,
  /^id_(?:rsa|dsa|ecdsa|ed25519)$/i,
  /^\.npmrc$/i,
  /^\.pypirc$/i,
  /^credentials(?:\.json)?$/i,
  /^service-account.*\.json$/i,
  /^.*\.pem$/i,
  /^.*\.key$/i,
];

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  '.data',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.vite',
  'coverage',
  '.cache',
  '.turbo',
]);

const EXCLUDED_FILES = new Set(['.DS_Store']);

export function scanPublish(tree, limits) {
  const findings = [];
  const files = [];
  let bytes = 0;
  walk(tree, tree, (file, relative) => {
    const base = path.basename(file);
    if (SECRET_NAMES.some((pattern) => pattern.test(base))) {
      findings.push({ file: relative, rule: 'secret-filename', detail: 'Dateiname deutet auf Zugangsdaten hin.' });
      return;
    }
    const size = fs.lstatSync(file).size;
    if (size > limits.maxFileBytes) {
      findings.push({ file: relative, rule: 'file-too-large', detail: `Einzeldatei größer als ${limits.maxFileBytes} Bytes.` });
      return;
    }
    files.push({ file, relative, size });
    bytes += size;
    if (size <= 1024 * 1024) scanFile(file, relative, findings);
  });
  if (files.length > limits.maxFiles) {
    findings.push({ file: '.', rule: 'too-many-files', detail: `Mehr als ${limits.maxFiles} Dateien.` });
  }
  if (bytes > limits.maxBytes) {
    findings.push({ file: '.', rule: 'too-many-bytes', detail: `Mehr als ${limits.maxBytes} Bytes.` });
  }
  return { findings, files, bytes };
}

function walk(root, current, visit) {
  const entries = fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(current, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`Symbolische Links sind im veröffentlichten Ergebnis nicht erlaubt: ${path.relative(root, full)}`);
    }
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      walk(root, full, visit);
    } else if (entry.isFile()) {
      if (EXCLUDED_FILES.has(entry.name)) continue;
      visit(full, path.relative(root, full).split(path.sep).join('/'));
    }
  }
}

function scanFile(file, relative, findings) {
  const buffer = fs.readFileSync(file);
  if (buffer.includes(0)) return;
  const text = buffer.toString('utf8');
  const lines = text.split(/\r?\n/);
  for (const rule of SECRET_PATTERNS) {
    for (let index = 0; index < lines.length; index += 1) {
      if (rule.pattern.test(lines[index])) {
        findings.push({ file: relative, rule: rule.id, line: index + 1, detail: 'Möglicher Geheimniswert gefunden. Inhalt wird nicht ausgegeben.' });
        break;
      }
    }
  }
}

function replacePaths(value, pairs) {
  if (typeof value === 'string') {
    return pairs.reduce((text, [from, to]) => (from ? text.replaceAll(from, to) : text), value);
  }
  if (Array.isArray(value)) return value.map((entry) => replacePaths(entry, pairs));
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) value[key] = replacePaths(entry, pairs);
  }
  return value;
}

export function publishRun(config, id, { dryRun = false } = {}) {
  const run = readRun(config, id, { includePersonalFeedback: false });
  if (!run.result?.available) throw new Error('Der Lauf hat noch kein importiertes Ergebnis.');
  const localResult = path.join(config.dataDir, run.result.path || '');
  if (!isInside(config.dataDir, localResult) || !fs.existsSync(localResult)) {
    throw new Error('Ergebnisordner fehlt oder liegt außerhalb des Datenverzeichnisses.');
  }
  const scan = scanPublish(localResult, config.publish);
  if (scan.findings.length > 0) {
    const error = new Error('Veröffentlichung gestoppt: mögliche Geheimnisse oder Grenzverletzungen gefunden.');
    error.findings = scan.findings;
    throw error;
  }
  if (scan.files.length === 0) {
    throw new Error('Keine veröffentlichbaren Dateien. Build-Ordner wie dist/ werden nicht ins Repository übernommen.');
  }
  const target = path.join(config.resultsDir, id);
  if (dryRun) {
    return { dryRun: true, target, files: scan.files.length, bytes: scan.bytes, findings: scan.findings };
  }
  ensureDir(target, 0o755);
  fs.rmSync(path.join(target, 'result'), { recursive: true, force: true });
  for (const entry of scan.files) {
    const destination = path.join(target, 'result', entry.relative);
    ensureDir(path.dirname(destination), 0o755);
    fs.copyFileSync(entry.file, destination);
    fs.chmodSync(destination, 0o644);
  }
  fs.copyFileSync(path.join(config.dataDir, 'runs', id, 'task.md'), path.join(target, 'task.md'));
  const publishedRun = structuredClone(run);
  publishedRun.runnerPrompt = null;
  publishedRun.rules = {
    mode: run.rules?.mode || 'instruction-only',
    workspace: 'workspace',
    recordedAt: run.rules?.recordedAt || null,
  };
  replacePaths(publishedRun, [[config.root, '.'], [os.homedir(), '~']]);
  publishedRun.result = { ...publishedRun.result, path: 'result', publishedPath: true };
  publishedRun.publication = {
    published: true,
    publishedAt: new Date().toISOString(),
    manifestSha256: null,
    note: run.publication?.note || null,
  };
  const manifest = {
    schemaVersion: 1,
    runId: id,
    generatedAt: new Date().toISOString(),
    files: scan.files.map((entry) => ({ path: entry.relative, bytes: entry.size, sha256: sha256(fs.readFileSync(entry.file)) })),
    bytes: scan.bytes,
  };
  writeJsonAtomic(path.join(target, 'manifest.json'), manifest, 0o644);
  const runFile = path.join(target, 'run.json');
  writeJsonAtomic(runFile, publishedRun, 0o644);
  publishedRun.publication.manifestSha256 = sha256(fs.readFileSync(path.join(target, 'manifest.json')));
  writeJsonAtomic(runFile, publishedRun, 0o644);
  const local = readRun(config, id, { includePersonalFeedback: false });
  local.publication = publishedRun.publication;
  writeJsonAtomic(path.join(config.dataDir, 'runs', id, 'run.json'), local, 0o600);
  writeResultsIndex(config);
  return { target, files: scan.files.length, bytes: scan.bytes, manifest: publishedRun.publication.manifestSha256 };
}

export function writeResultsIndex(config) {
  ensureDir(config.resultsDir, 0o755);
  const runs = listRuns(config, { includePublished: true, includePersonalFeedback: false })
    .filter((run) => run.publication?.published)
    .map((run) => {
      const { local, ...summary } = summaryOf(run);
      return summary;
    });
  writeJsonAtomic(path.join(config.resultsDir, 'index.json'), {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    runs,
  }, 0o644);
  return runs;
}

export function resultStats(config, id) {
  const run = readRun(config, id);
  if (!run.result?.available) return null;
  const dir = path.join(config.dataDir, run.result.path || '');
  if (!fs.existsSync(dir)) return null;
  return directoryStats(dir);
}
