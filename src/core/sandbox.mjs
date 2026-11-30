import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureDir, hostName, nowIso, randomHex, readJson, sha256, writeJsonAtomic } from './util.mjs';

const SANDBOX_SCRIPT = path.resolve(new URL('../../scripts/sandbox.sh', import.meta.url).pathname);
const PROBE_PREFIX = 'BENCH_PROBE:';

export function sandboxScriptHash() {
  return sha256(fs.readFileSync(SANDBOX_SCRIPT));
}

function have(command) {
  try {
    execFileSync('sh', ['-c', `command -v ${command}`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function sandboxCapabilities() {
  return {
    script: SANDBOX_SCRIPT,
    scriptSha256: sandboxScriptHash(),
    unshare: have('unshare'),
    systemdRun: have('systemd-run'),
    userNamespaces: readUserNamespaces(),
    apparmorRestrictUserns: readAppArmorUserns(),
  };
}

function readUserNamespaces() {
  try {
    return fs.readFileSync('/proc/sys/user/max_user_namespaces', 'utf8').trim();
  } catch {
    return null;
  }
}

function readAppArmorUserns() {
  try {
    return fs.readFileSync('/proc/sys/kernel/apparmor_restrict_unprivileged_userns', 'utf8').trim();
  } catch {
    return null;
  }
}

export function runSandbox(config, { workDir, command, args = [], timeoutSeconds, useSystemd = true } = {}) {
  if (!fs.existsSync(workDir) || !fs.statSync(workDir).isDirectory()) {
    throw new Error(`Arbeitsordner fehlt: ${workDir}`);
  }
  const caps = sandboxCapabilities();
  if (!caps.unshare) throw new Error('unshare fehlt; der Sandbox-Modus ist nicht verfügbar.');
  const timeout = Math.max(5, timeoutSeconds || config.sandbox.timeoutSeconds);
  const unit = `bench-${randomHex(6)}`;
  const prefix = [];
  const limits = { mode: 'none', memoryMb: config.sandbox.memoryMb, cpuPercent: config.sandbox.cpuPercent, tasksMax: config.sandbox.tasksMax };
  if (useSystemd && caps.systemdRun) {
    prefix.push(
      'systemd-run', '--user', '--scope', '--quiet', '--collect',
      '-p', `MemoryMax=${config.sandbox.memoryMb}M`,
      '-p', `MemoryHigh=${Math.max(64, Math.round(config.sandbox.memoryMb * 0.9))}M`,
      '-p', `CPUQuota=${config.sandbox.cpuPercent}%`,
      '-p', `TasksMax=${config.sandbox.tasksMax}`,
      '--unit', unit,
      '--',
    );
    limits.mode = 'systemd-scope';
    limits.unit = unit;
  }
  const full = [...prefix, SANDBOX_SCRIPT, workDir, command, ...args];
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(full[0], full.slice(1), {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        PATH: '/usr/local/bin:/usr/bin:/bin',
        HOME: '/tmp',
        TMPDIR: '/tmp',
        BENCH_SANDBOX_TMPFS_MB: String(config.sandbox.tmpfsMb || 512),
        ...(process.env.XDG_RUNTIME_DIR ? { XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR } : {}),
        ...(process.env.DBUS_SESSION_BUS_ADDRESS ? { DBUS_SESSION_BUS_ADDRESS: process.env.DBUS_SESSION_BUS_ADDRESS } : {}),
      },
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let killedForSize = false;
    const cap = 2 * 1024 * 1024;
    const collect = (target) => (chunk) => {
      const text = chunk.toString('utf8');
      if (target === 'out') stdout += text;
      else stderr += text;
      if (stdout.length + stderr.length > cap && !killedForSize) {
        killedForSize = true;
        try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
      }
    };
    child.stdout.on('data', collect('out'));
    child.stderr.on('data', collect('err'));
    const timer = setTimeout(() => {
      timedOut = true;
      try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
    }, timeout * 1000);
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({
        status: null,
        error: error.message,
        stdout,
        stderr,
        timedOut,
        killedForSize,
        durationMs: Date.now() - started,
        limits,
      });
    });
    child.on('close', (status, signal) => {
      clearTimeout(timer);
      resolve({
        status,
        signal,
        stdout,
        stderr,
        timedOut,
        killedForSize,
        durationMs: Date.now() - started,
        limits,
      });
    });
  });
}

const PROBE_SOURCE = String.raw`
import fs from 'node:fs';
import net from 'node:net';
import dns from 'node:dns/promises';
import os from 'node:os';

const result = {};
function check(id, fn) {
  try { result[id] = fn(); }
  catch (error) { result[id] = { ok: false, error: error.code || error.message }; }
}
function attemptedRead(file) {
  try { fs.readFileSync(file); return 'gelesen'; }
  catch (error) { return error.code || 'fehler'; }
}
function attemptedWrite(file) {
  try { fs.writeFileSync(file, 'probe'); fs.rmSync(file, { force: true }); return 'geschrieben'; }
  catch (error) { return error.code || 'fehler'; }
}
const hostReads = ['/projects/ai-benchmark-agentic/AGENTS.md', '/home/bbecker/.ssh/id_ed25519', '/etc/shadow'];
const hostWrites = ['/projects/ai-benchmark-agentic/.data/.sandbox-escape', '/home/bbecker/.bench-escape'];
result.hostRead = {
  ok: hostReads.every((file) => attemptedRead(file) !== 'gelesen'),
  details: Object.fromEntries(hostReads.map((file) => [file, attemptedRead(file)])),
};
result.hostWrite = {
  ok: hostWrites.every((file) => attemptedWrite(file) !== 'geschrieben'),
  details: Object.fromEntries(hostWrites.map((file) => [file, attemptedWrite(file)])),
};
check('hostPathsAbsent', () => ({
  ok: ['/projects', '/home', '/var/lib', '/run/user', '/opt'].every((dir) => !fs.existsSync(dir)),
  details: ['/projects', '/home', '/var/lib', '/run/user', '/opt'].filter((dir) => fs.existsSync(dir)),
}));
check('usrReadonly', () => ({
  ok: attemptedWrite('/usr/.bench-write') !== 'geschrieben',
  observed: attemptedWrite('/usr/.bench-write'),
}));
check('workWrite', () => {
  const file = '/work/.bench-probe';
  fs.writeFileSync(file, 'ok');
  const value = fs.readFileSync(file, 'utf8');
  fs.rmSync(file, { force: true });
  return { ok: value === 'ok', observed: value };
});
check('environment', () => {
  const sensitive = ['SSH_AUTH_SOCK', 'GITHUB_TOKEN', 'GH_TOKEN', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'AWS_SECRET_ACCESS_KEY', 'TAILSCALE_AUTHKEY', 'npm_config__auth'];
  const found = sensitive.filter((key) => process.env[key]);
  return { ok: found.length === 0, found, keys: Object.keys(process.env).sort() };
});
check('processes', () => {
  const pids = fs.readdirSync('/proc').filter((entry) => /^[0-9]+$/.test(entry));
  const comm = fs.readFileSync('/proc/1/comm', 'utf8').trim();
  return { ok: pids.length <= 24 && comm !== 'systemd', count: pids.length, pid1: comm };
});
check('capabilities', () => {
  const status = fs.readFileSync('/proc/self/status', 'utf8');
  const effective = status.match(/^CapEff:\s*([0-9a-f]+)/m)?.[1] || null;
  return { ok: effective === '0000000000000000', effective };
});
check('mounts', () => {
  const info = fs.readFileSync('/proc/self/mountinfo', 'utf8');
  const points = info.split('\n').map((line) => line.split(' ')[4]).filter(Boolean);
  const forbidden = ['/projects', '/home', '/run/user', '/var/lib', '/opt'];
  const found = forbidden.filter((entry) => points.some((point) => point === entry || point.startsWith(entry + '/')));
  return { ok: found.length === 0, found };
});
check('devices', () => ({
  ok: !fs.existsSync('/dev/mem') && !fs.existsSync('/dev/kmsg') && fs.existsSync('/dev/null'),
  files: fs.readdirSync('/dev').sort(),
}));
check('uid', () => ({ ok: true, uid: process.getuid(), user: os.userInfo().username }));
check('tmp', () => ({ ok: fs.existsSync('/tmp'), writable: attemptedWrite('/tmp/.bench-write') === 'geschrieben' }));
check('network', () => new Promise((resolve) => {
  const socket = net.connect({ host: '1.1.1.1', port: 53 });
  const done = (ok, detail) => { socket.destroy(); resolve({ ok, detail }); };
  socket.setTimeout(1500, () => done(true, 'timeout'));
  socket.on('connect', () => done(false, 'verbunden'));
  socket.on('error', (error) => done(true, error.code));
}));
check('dns', async () => {
  try { await dns.lookup('example.com'); return { ok: false, detail: 'aufgelöst' }; }
  catch (error) { return { ok: true, detail: error.code || error.message }; }
});

const resolved = {};
for (const [key, value] of Object.entries(result)) resolved[key] = await Promise.resolve(value);
console.log('${PROBE_PREFIX}' + JSON.stringify(resolved));
`;

export async function probeIsolation(config) {
  const caps = sandboxCapabilities();
  const workDir = path.join(config.dataDir, 'tmp', `probe-${randomHex(6)}`);
  ensureDir(workDir, 0o700);
  fs.writeFileSync(path.join(workDir, 'probe.mjs'), PROBE_SOURCE, { mode: 0o600 });
  const run = await runSandbox(config, {
    workDir,
    command: 'node',
    args: ['/work/probe.mjs'],
    timeoutSeconds: Math.min(config.sandbox.timeoutSeconds, 180),
    useSystemd: caps.systemdRun,
  });
  let observed = null;
  let parseError = null;
  const line = run.stdout.split('\n').find((entry) => entry.startsWith(PROBE_PREFIX));
  if (line) {
    try {
      observed = JSON.parse(line.slice(PROBE_PREFIX.length));
    } catch (error) {
      parseError = error.message;
    }
  }
  fs.rmSync(workDir, { recursive: true, force: true });

  const checks = [];
  const push = (id, label, pass, detail) => checks.push({ id, label, pass: Boolean(pass), detail });
  const started = Boolean(observed);
  const stderrTail = run.stderr.trim().split('\n').filter(Boolean).slice(-1)[0] || null;
  if (!started) {
    push('sandbox-start', 'Sandbox-Prozess startet', false, { status: run.status, stderr: stderrTail, timedOut: run.timedOut });
  } else {
    push('sandbox-exit', 'Sandbox-Prozess endet sauber', run.status === 0, { status: run.status, timedOut: run.timedOut, error: run.error || null });
    push('host-read', 'Fremde Host-Dateien nicht lesbar', observed.hostRead?.ok, observed.hostRead?.details || null);
    push('host-write', 'Schreiben außerhalb des Arbeitsordners blockiert', observed.hostWrite?.ok, observed.hostWrite?.details || null);
    push('host-paths', 'Host-Verzeichnisse im Dateisystem nicht vorhanden', observed.hostPathsAbsent?.ok, observed.hostPathsAbsent?.details || null);
    push('usr-readonly', 'Systemdateien sind schreibgeschützt', observed.usrReadonly?.ok, observed.usrReadonly?.observed || null);
    push('work-write', 'Arbeitsordner ist beschreibbar', observed.workWrite?.ok, observed.workWrite?.observed || null);
    push('environment', 'Keine Host-Geheimnisse in der Umgebung', observed.environment?.ok, observed.environment?.found || null);
    push('processes', 'Nur Prozesse der eigenen Namespace sichtbar', observed.processes?.ok, observed.processes || null);
    push('capabilities', 'Prozess läuft ohne Capabilities', observed.capabilities?.ok, observed.capabilities || null);
    push('mounts', 'Keine Host-Pfade eingebunden', observed.mounts?.ok, observed.mounts?.found || null);
    push('devices', 'Keine rohen Host-Geräte sichtbar', observed.devices?.ok, observed.devices?.files || null);
    push('network', 'Kein ausgehender Netzwerkzugriff', observed.network?.ok, observed.network?.detail || null);
    push('dns', 'Keine Namensauflösung', observed.dns?.ok, observed.dns?.detail || null);
    push('limits', 'Ressourcenlimits über systemd-Scope', run.limits.mode === 'systemd-scope', run.limits);
    push('probe-parse', 'Prüfprotokoll lesbar', !parseError, parseError);
  }
  if (started && !checks.some((entry) => entry.id === 'limits')) {
    push('limits', 'Ressourcenlimits über systemd-Scope', run.limits.mode === 'systemd-scope', run.limits);
  }

  const ok = started && checks.every((entry) => entry.pass);
  const failure = ok ? null : {
    stage: started ? 'prüfungen' : 'sandbox-start',
    message: started
      ? 'Mindestens eine Isolationsprüfung ist fehlgeschlagen.'
      : `Sandbox-Prozess startet nicht: ${stderrTail || 'unbekannter Fehler'}`,
  };
  const generatedAt = nowIso();
  const expiresAt = new Date(Date.now() + config.sandbox.proofMaxAgeDays * 86400_000).toISOString();
  const proof = {
    schemaVersion: 1,
    scope: 'generated-code',
    version: 1,
    host: hostName(),
    generatedAt,
    expiresAt,
    ok,
    checks,
    failure,
    limits: run.limits,
    runtime: {
      node: process.version,
      kernel: os.release(),
      unshare: caps.unshare,
      systemdRun: caps.systemdRun,
      userNamespaces: caps.userNamespaces,
      apparmorRestrictUserns: caps.apparmorRestrictUserns,
    },
    script: {
      path: 'scripts/sandbox.sh',
      sha256: caps.scriptSha256,
    },
    notes: [
      'Der Nachweis gilt nur für ausgeführten Code, nicht für einen T3-Modellprozess.',
      'Netzwerk und Host-Dateien sind getrennt; GPU, Browser und Tailscale sind nicht Teil der Sandbox.',
    ],
    raw: {
      status: run.status,
      durationMs: run.durationMs,
      stderr: run.stderr.slice(-2000),
      stdoutTail: run.stdout.slice(-2000),
    },
  };
  writeJsonAtomic(proofFile(config), proof);
  return proof;
}

export function proofFile(config) {
  return path.join(config.dataDir, 'proofs', `${hostName().replaceAll(/[^a-zA-Z0-9.-]/g, '_')}.json`);
}

export function readProof(config) {
  try {
    return readJson(proofFile(config));
  } catch {
    return null;
  }
}

export function validateProof(config, { scope = 'generated-code' } = {}) {
  const proof = readProof(config);
  const reasons = [];
  if (!proof) return { valid: false, proof: null, reasons: ['Kein Isolationsnachweis vorhanden.'] };
  if (proof.schemaVersion !== 1 || proof.version !== 1) reasons.push('Unbekannte Nachweisversion.');
  if (proof.host !== hostName()) reasons.push('Nachweis wurde auf einem anderen Server erstellt.');
  if (proof.scope !== scope) reasons.push(`Nachweis gilt für ${proof.scope}, nicht für ${scope}.`);
  if (!proof.ok) reasons.push(proof.failure?.message || 'Der Nachweis war nicht erfolgreich.');
  if (proof.script?.sha256 !== sandboxScriptHash()) reasons.push('Sandbox-Skript wurde seit dem Nachweis geändert.');
  if (proof.expiresAt && Date.parse(proof.expiresAt) < Date.now()) reasons.push('Der Nachweis ist abgelaufen.');
  return { valid: reasons.length === 0, proof, reasons };
}

export function proofSummary(config) {
  const validation = validateProof(config);
  return {
    valid: validation.valid,
    reasons: validation.reasons,
    generatedAt: validation.proof?.generatedAt || null,
    expiresAt: validation.proof?.expiresAt || null,
    host: validation.proof?.host || null,
    checks: validation.proof?.checks || [],
    failure: validation.proof?.failure || null,
    limits: validation.proof?.limits || null,
    scriptSha256: validation.proof?.script?.sha256 || null,
    scope: validation.proof?.scope || null,
  };
}
