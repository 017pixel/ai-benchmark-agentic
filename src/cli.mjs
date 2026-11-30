import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadConfig, repoInfo, resolveHost } from './core/config.mjs';
import { listTasks } from './core/tasks.mjs';
import {
  evaluateRun,
  importResult,
  listRuns,
  prepareRuns,
  readRun,
  setFindings,
  setRuleCheck,
  setRunStatus,
  summaryOf,
} from './core/runs.mjs';
import { publishRun } from './core/publish.mjs';
import { listPreviews, previewStatus, startPreview, stopPreview } from './core/preview.mjs';
import { RULES_MODE } from './core/rules.mjs';
import { createHub, listenHub } from './hub/server.mjs';
import { formatBytes, formatDate, hostName, runGit } from './core/util.mjs';

const info = repoInfo();

function out(line = '') {
  process.stdout.write(`${line}\n`);
}

function fail(message, code = 1) {
  process.stderr.write(`Fehler: ${message}\n`);
  process.exitCode = code;
}

function table(rows, columns) {
  if (rows.length === 0) return '';
  const widths = columns.map((column) => Math.max(column.label.length, ...rows.map((row) => String(row[column.key] ?? '').length)));
  const header = columns.map((column, index) => column.label.padEnd(widths[index])).join('  ');
  const line = widths.map((width) => '─'.repeat(width)).join('  ');
  const body = rows.map((row) => columns.map((column, index) => String(row[column.key] ?? '').padEnd(widths[index])).join('  '));
  return [header, line, ...body].map((entry) => entry.trimEnd()).join('\n');
}

function gitState(root) {
  return {
    branch: runGit(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root }) || 'unbekannt',
    commit: runGit(['rev-parse', '--short', 'HEAD'], { cwd: root }) || 'unbekannt',
    dirty: Boolean(runGit(['status', '--porcelain'], { cwd: root })?.trim()),
    remote: runGit(['remote', 'get-url', 'origin'], { cwd: root }) || 'kein Remote',
  };
}

function doctor(config, { json = false } = {}) {
  const tasks = listTasks(config.root);
  const git = gitState(config.root);
  const checks = [
    { id: 'node', ok: Number(process.versions.node.split('.')[0]) >= 22, detail: `Node ${process.versions.node}` },
    { id: 'tasks', ok: tasks.length > 0, detail: `${tasks.length} Aufgaben` },
    { id: 'data', ok: canWriteDirectory(config.dataDir), detail: config.dataDir },
    { id: 'results', ok: canWriteDirectory(config.resultsDir), detail: config.resultsDir },
    { id: 'git', ok: git.commit !== 'unbekannt', detail: `${git.branch} · ${git.commit}${git.dirty ? ' · uncommitted' : ''}` },
    { id: 'hub-config', ok: true, detail: `${config.hub.host}:${config.hub.port}` },
  ];
  const result = {
    version: info.version,
    server: hostName(),
    git,
    tasks: tasks.length,
    rules: { mode: RULES_MODE, technical: false },
    checks,
  };
  if (json) {
    out(JSON.stringify(result, null, 2));
    return;
  }
  out(`${info.packageName} ${info.version}`);
  out(`Server: ${hostName()} · Node ${process.versions.node}`);
  out(`Git: ${git.branch} · ${git.commit}${git.dirty ? ' · uncommitted' : ''} · ${git.remote}`);
  out(`Aufgaben: ${tasks.length} · Daten: ${config.dataDir}`);
  out('');
  for (const check of checks) {
    out(`${check.ok ? '✓' : '×'} ${check.id.padEnd(20)} ${check.detail}`);
  }
  out('');
  out('Arbeitsregeln:              nur Anweisung, keine technische Isolation');
  out('Regelprüfung:               Coordinator prüft nach jedem Lauf');
}

function canWriteDirectory(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = path.join(dir, `.write-test-${process.pid}`);
    fs.writeFileSync(file, 'ok');
    fs.rmSync(file, { force: true });
    return true;
  } catch {
    return false;
  }
}

function tasksCommand(config, { json = false } = {}) {
  const tasks = listTasks(config.root);
  if (json) {
    out(JSON.stringify(tasks.map(({ text, ...rest }) => rest), null, 2));
    return;
  }
  out(table(tasks, [
    { key: 'file', label: 'Datei' },
    { key: 'title', label: 'Titel' },
    { key: 'sha256', label: 'SHA-256' },
  ]));
  out('');
  out(`${tasks.length} Aufgaben. Der Hash wird beim Vorbereiten eines Laufs gespeichert.`);
}

function prepareCommand(config, values) {
  const runs = prepareRuns(config, {
    task: values.task,
    provider: values.provider,
    providerInstanceId: values['provider-instance'],
    model: values.model,
    label: values.label,
    reasoning: values.reasoning,
    repeat: values.repeat,
    tools: values.tools,
    network: values.network,
    runtimeMode: values['runtime-mode'],
    verified: values.verified,
    note: values.note,
  });
  out(`Vorbereitet: ${runs.length} ${runs.length === 1 ? 'Lauf' : 'Läufe'}`);
  for (const run of runs) {
    out(`  ${run.id}  ${run.task.title} · ${run.model.provider}/${run.model.model} · Wiederholung ${run.repetition.index}/${run.repetition.total}`);
  }
  out('');
  out(`Aufgaben-Snapshot: ${runs[0].task.sha256}`);
  out('Nicht gestartet. Der Coordinator startet den Lauf im T3-Chat und prüft danach die Arbeitsregeln.');
}

function listCommand(config, { json = false } = {}) {
  const runs = listRuns(config);
  if (json) {
    out(JSON.stringify(runs.map(summaryOf), null, 2));
    return;
  }
  if (runs.length === 0) {
    out('Noch keine Läufe.');
    return;
  }
  const rows = runs.map((run) => ({
    id: run.id,
    task: run.task?.title || '–',
    model: `${run.model?.provider || '?'}/${run.model?.model || '?'}`,
    status: run.status,
    score: run.evaluation?.coordinator?.score ?? run.evaluation?.personal?.score ?? '–',
  }));
  out(table(rows, [
    { key: 'id', label: 'ID' },
    { key: 'task', label: 'Aufgabe' },
    { key: 'model', label: 'Modell' },
    { key: 'status', label: 'Status' },
    { key: 'score', label: 'Note' },
  ]).replace(/\s+$/, ''));
  out('');
  out(`${runs.length} Läufe.`);
}

function showCommand(config, id, { json = false } = {}) {
  const run = readRun(config, id);
  if (json) {
    out(JSON.stringify(run, null, 2));
    return;
  }
  out(`${run.id} · ${run.status}`);
  out(`${run.task.title}`);
  out(`${run.model.provider}/${run.model.model} · Reasoning ${run.model.reasoning.map((entry) => `${entry.id}${entry.value ? `=${entry.value}` : ''}`).join(', ') || 'unbekannt'} · Wiederholung ${run.repetition.index}/${run.repetition.total}`);
  out(`Erstellt: ${formatDate(run.createdAt)} · Server: ${run.environment.server}`);
  out(`Aufgabe: ${run.task.file} · SHA-256 ${run.task.sha256}`);
  out(`Regeln: ${run.rules?.workspace || 'unbekannt'} · nur Arbeitsanweisung, keine technische Isolation`);
  out(`Regelprüfung: ${run.ruleCheck?.status || 'unchecked'}${run.ruleCheck?.evidence ? ` · ${run.ruleCheck.evidence}` : ''}`);
  out(`Ergebnis: ${run.result.available ? `${run.result.files} Dateien · ${formatBytes(run.result.bytes)}` : 'nicht importiert'}`);
  out(`Coordinator: ${run.evaluation.coordinator.score ?? 'offen'}${run.evaluation.coordinator.rationale ? ` · ${run.evaluation.coordinator.rationale}` : ''}`);
  out(`Persönlich:  ${run.evaluation.personal.score ?? 'offen'}${run.evaluation.personal.feedback ? ` · ${run.evaluation.personal.feedback}` : ''}`);
  out(`Veröffentlicht: ${run.publication.published ? `ja · ${run.publication.publishedAt}` : 'nein'}`);
}

function importCommand(config, id, values) {
  if (!values.from) throw new Error('Bitte --from <ordner> angeben.');
  const result = importResult(config, id, values.from, {
    summary: values.summary,
    startInstructions: values.start,
    status: values.status || 'completed',
    unknowns: values.unknowns ? values.unknowns.split('|').map((entry) => entry.trim()).filter(Boolean) : undefined,
  });
  out(`Importiert: ${id}`);
  out(`  ${result.kind} · ${result.stats.files} Dateien · ${formatBytes(result.stats.bytes)}`);
  out(`  Statische Vorschau: ${result.staticPreview ? 'ja' : 'nein'}`);
  out(`  Status: ${result.run.status}`);
}

function publishCommand(config, id, values) {
  if (values.all) {
    const runs = listRuns(config).filter((run) => run.result?.available && !run.publication?.published);
    if (runs.length === 0) {
      out('Keine unveröffentlichten Läufe mit Ergebnis.');
      return;
    }
    for (const run of runs) publishOne(config, run.id, values);
    return;
  }
  if (!id) throw new Error('Bitte eine Lauf-ID oder --all angeben.');
  publishOne(config, id, values);
}

function publishOne(config, id, values) {
  try {
    const result = publishRun(config, id, { dryRun: Boolean(values['dry-run']) });
    if (result.dryRun) {
      out(`Prüfung ${id}: ${result.files} Dateien · ${formatBytes(result.bytes)} · keine Geheimnisse gefunden.`);
      out('Trockenlauf, nichts geschrieben.');
      return;
    }
    out(`Veröffentlicht ${id}: ${result.files} Dateien · ${formatBytes(result.bytes)}`);
    out(`  Manifest: ${result.manifest}`);
    out('Nächster Schritt: diff prüfen, committen und pushen.');
  } catch (error) {
    if (error.findings) {
      process.stderr.write(`Fehler: ${error.message}\n`);
      for (const finding of error.findings) {
        process.stderr.write(`  ${finding.file}:${finding.line || '-'} ${finding.rule} – ${finding.detail}\n`);
      }
      process.exitCode = 2;
      return;
    }
    throw error;
  }
}

function evaluationCommand(config, id, values, kind) {
  const run = evaluateRun(config, id, {
    kind,
    score: values.score,
    text: kind === 'coordinator' ? values.rationale : values.text,
  });
  out(`${kind === 'coordinator' ? 'Coordinator' : 'Persönlich'} ${run.evaluation[kind].score}/100 für ${id}`);
}

async function previewCommand(config, action, id, values) {
  const host = resolveHost(values.host || config.preview.host || config.hub.host);
  if (action === 'start') {
    if (!id) throw new Error('Bitte eine Lauf-ID angeben.');
    const state = await startPreview(config, id, { host });
    out(`Vorschau ${id}: ${state.url}`);
    out(`  PID ${state.pid} · Port ${state.port} · Log ${state.log}`);
    return;
  }
  if (action === 'stop') {
    if (!id) throw new Error('Bitte eine Lauf-ID angeben.');
    const state = await stopPreview(config, id);
    out(`Vorschau ${id}: ${state.state}`);
    return;
  }
  if (action === 'status') {
    if (!id) throw new Error('Bitte eine Lauf-ID angeben.');
    const state = await previewStatus(config, id);
    out(`${id}: ${state.state}${state.url ? ` · ${state.url}` : ''}${state.reason ? ` · ${state.reason}` : ''}`);
    return;
  }
  const previews = await listPreviews(config);
  if (previews.length === 0) {
    out('Keine Vorschauen.');
    return;
  }
  out(table(previews, [
    { key: 'runId', label: 'Lauf' },
    { key: 'state', label: 'Status' },
    { key: 'url', label: 'URL' },
    { key: 'pid', label: 'PID' },
  ]));
}

async function hubCommand(config, action, values) {
  const host = resolveHost(values.host || config.hub.host);
  const port = values.port ? Number.parseInt(values.port, 10) : config.hub.port;
  if (action === 'status' || action === 'url') {
    const checkHost = host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host;
    const url = `http://${checkHost}:${port}/`;
    if (action === 'url') {
      out(url);
      return;
    }
    try {
      const response = await fetch(`${url}healthz`, { signal: AbortSignal.timeout(2500) });
      const payload = await response.json();
      out(`Hub ${url} · ${response.status} · ${payload.runs} Läufe · Version ${payload.version}`);
    } catch (error) {
      out(`Hub ${url} nicht erreichbar: ${error.message}`);
      process.exitCode = 1;
    }
    return;
  }
  const hub = createHub(config, { host, port });
  try {
    await listenHub(hub);
  } catch (error) {
    if (error.code === 'EADDRINUSE') throw new Error(`Port ${port} auf ${host} ist belegt.`);
    throw error;
  }
  out(`Hub läuft auf ${hub.url}`);
  out('Beenden mit Ctrl+C.');
  await new Promise((resolve) => {
    const stop = () => {
      hub.server.close(() => resolve());
      setTimeout(resolve, 1500).unref();
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}

async function main(argv) {
  const [command = 'help', ...rest] = argv;
  const config = loadConfig();
  try {
    if (command === 'help' || command === '--help' || command === '-h') {
      printHelp();
      return;
    }
    if (command === 'version') {
      out(`${info.packageName} ${info.version}`);
      return;
    }
    if (command === 'doctor') {
      const { values } = parseArgs({ args: rest, options: { json: { type: 'boolean' } }, allowPositionals: true });
      doctor(config, { json: values.json });
      return;
    }
    if (command === 'tasks') {
      const { values } = parseArgs({ args: rest, options: { json: { type: 'boolean' } }, allowPositionals: true });
      tasksCommand(config, { json: values.json });
      return;
    }
    if (command === 'prepare') {
      const { values } = parseArgs({
        args: rest,
        options: {
          task: { type: 'string' },
          provider: { type: 'string' },
          model: { type: 'string' },
          label: { type: 'string' },
          reasoning: { type: 'string' },
          repeat: { type: 'string', default: '1' },
          tools: { type: 'string' },
          network: { type: 'string' },
          'runtime-mode': { type: 'string' },
          'provider-instance': { type: 'string' },
          verified: { type: 'boolean' },
          note: { type: 'string' },
        },
      });
      prepareCommand(config, values);
      return;
    }
    if (command === 'list') {
      const { values } = parseArgs({ args: rest, options: { json: { type: 'boolean' } }, allowPositionals: true });
      listCommand(config, { json: values.json });
      return;
    }
    if (command === 'show') {
      const { values, positionals } = parseArgs({ args: rest, options: { json: { type: 'boolean' } }, allowPositionals: true });
      if (!positionals[0]) throw new Error('Bitte eine Lauf-ID angeben.');
      showCommand(config, positionals[0], { json: values.json });
      return;
    }
    if (command === 'import') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: {
          from: { type: 'string' },
          summary: { type: 'string' },
          start: { type: 'string' },
          status: { type: 'string' },
          unknowns: { type: 'string' },
        },
        allowPositionals: true,
      });
      if (!positionals[0]) throw new Error('Bitte eine Lauf-ID angeben.');
      importCommand(config, positionals[0], values);
      return;
    }
    if (command === 'evaluate') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: { score: { type: 'string' }, rationale: { type: 'string' } },
        allowPositionals: true,
      });
      if (!positionals[0]) throw new Error('Bitte eine Lauf-ID angeben.');
      evaluationCommand(config, positionals[0], values, 'coordinator');
      return;
    }
    if (command === 'feedback') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: { score: { type: 'string' }, text: { type: 'string' } },
        allowPositionals: true,
      });
      if (!positionals[0]) throw new Error('Bitte eine Lauf-ID angeben.');
      evaluationCommand(config, positionals[0], values, 'personal');
      return;
    }
    if (command === 'status') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: { reason: { type: 'string' }, summary: { type: 'string' } },
        allowPositionals: true,
      });
      if (positionals.length < 2) throw new Error('Aufruf: bench status <id> <prepared|running|completed|failed|cancelled>');
      const run = setRunStatus(config, positionals[0], positionals[1], { reason: values.reason, summary: values.summary });
      out(`${run.id}: ${run.status}`);
      return;
    }
    if (command === 'findings') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: { findings: { type: 'string' }, violations: { type: 'string' }, unknowns: { type: 'string' } },
        allowPositionals: true,
      });
      if (!positionals[0]) throw new Error('Bitte eine Lauf-ID angeben.');
      const split = (value) => value ? value.split('|').map((entry) => entry.trim()).filter(Boolean) : undefined;
      const run = setFindings(config, positionals[0], {
        findings: split(values.findings),
        violations: split(values.violations),
        unknowns: split(values.unknowns),
      });
      out(`${run.id}: ${run.findings.length} Befunde, ${run.violations.length} Regelverstöße.`);
      return;
    }
    if (command === 'rules') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: { verdict: { type: 'string' }, evidence: { type: 'string' } },
        allowPositionals: true,
      });
      if (!positionals[0]) throw new Error('Bitte eine Lauf-ID angeben.');
      if (!values.verdict) throw new Error('Bitte --verdict passed|violated|unclear angeben.');
      const run = setRuleCheck(config, positionals[0], {
        verdict: values.verdict,
        evidence: values.evidence,
      });
      out(`${run.id}: Regelprüfung ${run.ruleCheck.status}${run.ruleCheck.evidence ? ` · ${run.ruleCheck.evidence}` : ''}`);
      return;
    }
    if (command === 'publish') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: { all: { type: 'boolean' }, 'dry-run': { type: 'boolean' } },
        allowPositionals: true,
      });
      publishCommand(config, positionals[0], values);
      return;
    }
    if (command === 'preview') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: { host: { type: 'string' } },
        allowPositionals: true,
      });
      const [action = 'list', id] = positionals;
      await previewCommand(config, action, id, values);
      return;
    }
    if (command === 'hub') {
      const { values, positionals } = parseArgs({
        args: rest,
        options: {
          host: { type: 'string' },
          port: { type: 'string' },
        },
        allowPositionals: true,
      });
      await hubCommand(config, positionals[0] || 'start', values);
      return;
    }
    throw new Error(`Unbekannter Befehl: ${command}`);
  } catch (error) {
    fail(error.message);
  }
}

function printHelp() {
  out(`Benchmark Agentic ${info.version}

Aufruf: bench <befehl> [optionen]

  doctor                  Umgebung und Konfiguration prüfen
  tasks                   Aufgaben in prompts/ auflisten
  prepare                 Lauf vorbereiten, ohne zu starten
  list                    Läufe auflisten
  show <id>               Lauf anzeigen
  import <id> --from DIR  Ergebnis übernehmen
  evaluate <id>           Coordinator-Note setzen
  feedback <id>           Persönliche Note setzen
  findings <id>           Befunde und Regelverstöße festhalten
  rules <id>              Regelprüfung festhalten
  status <id> <status>    Laufstatus setzen
  publish <id> | --all    Ergebnis prüfen und veröffentlichen
  preview start|stop|status|list
  hub [status|url]        Hub starten oder prüfen

Der Coordinator läuft im T3-Chat. Diese CLI startet keine Benchmarks.
Die Arbeitsregeln sind eine Anweisung an das Modell, keine technische Isolation.`);
}

export { main };
