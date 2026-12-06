import fs from 'node:fs';
import path from 'node:path';
import { hostName, nowIso, randomHex, readJson, runGit, sha256, slugify, withDirLock, writeJsonAtomic } from './util.mjs';
import { taskSnapshot } from './tasks.mjs';
import { RULES_MODE, rulesText, runnerPrompt as buildRunnerPrompt } from './rules.mjs';

export const RUN_SCHEMA_VERSION = 2;

const RUN_ID_PATTERN = /^[a-z0-9][a-z0-9-]{5,80}$/;
const STATUSES = new Set(['prepared', 'running', 'completed', 'failed', 'cancelled']);

export function assertRunId(id) {
  if (!RUN_ID_PATTERN.test(String(id || ''))) throw new Error(`Ungültige Lauf-ID: ${id}`);
  return id;
}

export function runsDir(config) {
  return path.join(config.dataDir, 'runs');
}

export function runDir(config, id) {
  assertRunId(id);
  return path.join(runsDir(config), id);
}

export function runFile(config, id) {
  return path.join(runDir(config, id), 'run.json');
}

export function makeRunId(date = new Date(), salt = randomHex(3)) {
  const stamp = date.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, '').replace('T', '-');
  return `${stamp.toLowerCase()}-${salt}`;
}

export function prepareRuns(config, options) {
  const taskFile = options.task;
  if (!taskFile) throw new Error('Bitte eine Aufgabe aus prompts/ angeben.');
  const model = String(options.model || '').trim();
  const provider = String(options.provider || '').trim();
  if (!model) throw new Error('Bitte ein Modell angeben.');
  if (!provider) throw new Error('Bitte einen Provider angeben.');
  const repeat = Number.parseInt(options.repeat ?? '1', 10);
  if (!Number.isInteger(repeat) || repeat < 1 || repeat > 20) {
    throw new Error('Wiederholungen müssen zwischen 1 und 20 liegen.');
  }
  const groupId = `${makeRunId(new Date(), randomHex(2))}-g`;
  const reasoning = normalizeReasoning(options.reasoning);
  const created = [];
  for (let index = 1; index <= repeat; index += 1) {
    created.push(createRun(config, {
      ...options,
      taskFile,
      groupId,
      repetition: { index, total: repeat },
      reasoning,
    }));
  }
  return created;
}

function normalizeReasoning(input) {
  if (!input) return [];
  const values = Array.isArray(input) ? input : String(input).split(',');
  return values
    .map((entry) => String(entry).trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.indexOf('=');
      if (separator === -1) return { id: entry, value: null, declared: false };
      return {
        id: entry.slice(0, separator).trim(),
        value: entry.slice(separator + 1).trim(),
        declared: true,
      };
    });
}

function createRun(config, options) {
  const id = uniqueRunId(config);
  const dir = runDir(config, id);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const snapshotPath = path.join(dir, 'task.md');
  const task = taskSnapshot(config.root, options.taskFile, snapshotPath);
  const workspace = path.join(dir, 'workspace');
  fs.mkdirSync(workspace, { recursive: true, mode: 0o700 });
  fs.copyFileSync(snapshotPath, path.join(workspace, 'AUFGABE.md'));
  fs.writeFileSync(path.join(workspace, 'REGELN.md'), `${rulesText(workspace)}\n`, { mode: 0o600 });

  const commit = runGit(['rev-parse', 'HEAD'], { cwd: config.root });
  const run = {
    schemaVersion: RUN_SCHEMA_VERSION,
    id,
    groupId: options.groupId || `${id}-g`,
    repetition: options.repetition || { index: 1, total: 1 },
    createdAt: nowIso(),
    updatedAt: nowIso(),
    status: 'prepared',
    task: {
      file: task.file,
      title: task.title,
      excerpt: task.excerpt,
      sha256: task.sha256,
      bytes: task.bytes,
      snapshot: 'task.md',
    },
    model: {
      provider: String(options.provider).trim(),
      providerInstanceId: options.providerInstanceId || null,
      model: String(options.model).trim().replace(/^\/+/, ''),
      label: options.label || null,
      harness: options.harness || 't3-code',
      reasoning: options.reasoning || [],
      runtimeMode: options.runtimeMode || 'inherit',
      allowedTools: splitList(options.tools),
      network: options.network || 'unspecified',
      verification: {
        status: options.verified ? 'verified' : 'declared',
        source: options.verified ? 't3-orchestrator-capabilities' : 'nutzerangabe',
        checkedAt: options.verified ? nowIso() : null,
      },
    },
    environment: {
      server: hostName(),
      platform: `${process.platform}/${process.arch}`,
      repoCommit: commit,
    },
    rules: {
      mode: RULES_MODE,
      workspace,
      text: rulesText(workspace),
      recordedAt: nowIso(),
    },
    ruleCheck: {
      status: 'unchecked',
      evidence: '',
      checkedAt: null,
      history: [],
    },
    runnerPrompt: buildRunnerPrompt({
      title: task.title,
      taskText: task.text,
      workspace,
    }),
    execution: {
      startedAt: null,
      endedAt: null,
      durationSeconds: null,
      summary: '',
      startInstructions: '',
      errors: [],
      logs: [],
      unknowns: [
        'Dauer und Kosten nicht erfasst, solange der Lauf nicht stattfand.',
        'Arbeitsverlauf des Modells nicht vorhanden.',
      ],
    },
    result: {
      available: false,
      kind: null,
      path: null,
      files: 0,
      bytes: 0,
      staticPreview: false,
    },
    findings: [],
    violations: [],
    evaluation: {
      coordinator: { score: null, rationale: '', history: [] },
      personal: { score: null, feedback: '', history: [] },
    },
    publication: {
      published: false,
      publishedAt: null,
      manifestSha256: null,
      note: null,
    },
    notes: options.note || '',
  };
  writeJsonAtomic(runFile(config, id), run);
  return run;
}

function splitList(value) {
  if (!value) return [];
  return String(value).split(',').map((entry) => entry.trim()).filter(Boolean);
}

function uniqueRunId(config) {  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = makeRunId();
    if (!fs.existsSync(runDir(config, id))) return id;
  }
  throw new Error('Keine freie Lauf-ID gefunden.');
}

function readLocalRun(config, id) {
  const file = runFile(config, id);
  if (!fs.existsSync(file)) throw new Error(`Lauf nicht gefunden: ${id}`);
  const run = readJson(file);
  if (run.schemaVersion !== RUN_SCHEMA_VERSION) {
    throw new Error(`Unbekannte Lauf-Schemaversion: ${run.schemaVersion}`);
  }
  run.ruleCheck ||= { status: 'unchecked', evidence: '', checkedAt: null, history: [] };
  run.rules ||= { mode: RULES_MODE, workspace: null, text: '', recordedAt: null };
  return run;
}

function personalFile(config, id) {
  return path.join(runDir(config, id), 'personal.json');
}

function withPersonalFeedback(config, run) {
  if (!RUN_ID_PATTERN.test(String(run.id || ''))) return run;
  const personal = readJson(personalFile(config, run.id), false);
  return personal ? { ...run, evaluation: { ...run.evaluation, personal } } : run;
}

export function readRun(config, id, { includePersonalFeedback = true } = {}) {
  const run = readLocalRun(config, id);
  return includePersonalFeedback ? withPersonalFeedback(config, run) : run;
}

export function readAvailableRun(config, id) {
  try {
    const run = readRun(config, id);
    return { ...run, _local: true, _published: Boolean(run.publication?.published) };
  } catch {
    assertRunId(id);
    const run = readJson(path.join(config.resultsDir, id, 'run.json'), false);
    return run ? { ...withPersonalFeedback(config, run), _local: false, _published: true } : null;
  }
}

export function updateRun(config, id, update) {
  const dir = runDir(config, id);
  return withDirLock(dir, () => {
    const run = readLocalRun(config, id);
    const next = typeof update === 'function' ? update(structuredClone(run)) : { ...run, ...update };
    next.updatedAt = nowIso();
    writeJsonAtomic(runFile(config, id), next);
    return next;
  });
}

export function setRunStatus(config, id, status, { reason, summary } = {}) {
  if (!STATUSES.has(status)) throw new Error(`Unbekannter Status: ${status}`);
  return updateRun(config, id, (run) => {
    run.status = status;
    if (status === 'running') run.execution.startedAt = run.execution.startedAt || nowIso();
    if (['completed', 'failed', 'cancelled'].includes(status)) {
      run.execution.endedAt = nowIso();
      const start = run.execution.startedAt ? new Date(run.execution.startedAt).getTime() : null;
      if (start) run.execution.durationSeconds = Math.max(0, Math.round((Date.now() - start) / 1000));
    }
    if (reason) run.notes = reason;
    if (summary) run.execution.summary = summary;
    return run;
  });
}

function evaluationEntry(field, kind, score, text) {
  return {
    score,
    [kind === 'coordinator' ? 'rationale' : 'feedback']: text,
    history: [...(field?.history || []), {
      score,
      text,
      at: nowIso(),
      source: kind === 'coordinator' ? 'coordinator' : 'persoenlich',
    }],
  };
}

export function evaluateRun(config, id, { kind, score, text }) {
  if (!['coordinator', 'personal'].includes(kind)) throw new Error('Bewertungsart muss coordinator oder personal sein.');
  const value = Number.parseInt(score, 10);
  if (!Number.isInteger(value) || value < 1 || value > 100) {
    throw new Error('Die Note muss eine ganze Zahl von 1 bis 100 sein.');
  }
  const clean = String(text || '').trim();
  if (kind === 'coordinator' && clean.length < 10) {
    throw new Error('Die Coordinator-Bewertung braucht eine Begründung mit mindestens 10 Zeichen.');
  }
  if (kind === 'personal' && (!fs.existsSync(runFile(config, id)) || fs.existsSync(personalFile(config, id)))) {
    return withDirLock(runDir(config, id), () => {
      const run = readAvailableRun(config, id);
      if (!run) throw new Error(`Lauf nicht gefunden: ${id}`);
      const personal = evaluationEntry(run.evaluation?.personal, kind, value, clean);
      writeJsonAtomic(personalFile(config, id), personal);
      return { ...run, evaluation: { ...run.evaluation, personal } };
    });
  }
  const run = updateRun(config, id, (run) => {
    run.evaluation[kind] = evaluationEntry(run.evaluation[kind], kind, value, clean);
    return run;
  });
  return withPersonalFeedback(config, run);
}

export function setRuleCheck(config, id, { verdict, evidence }) {
  if (!['passed', 'violated', 'unclear'].includes(verdict)) {
    throw new Error('Urteil muss passed, violated oder unclear sein.');
  }
  const text = String(evidence || '').trim();
  if (verdict !== 'passed' && text.length < 5) {
    throw new Error('Für violated oder unclear braucht die Regelprüfung eine Begründung.');
  }
  return updateRun(config, id, (run) => {
    const previous = run.ruleCheck || { status: 'unchecked', evidence: '', checkedAt: null, history: [] };
    run.ruleCheck = {
      status: verdict,
      evidence: text,
      checkedAt: nowIso(),
      history: [...(previous.history || []), { status: verdict, evidence: text, at: nowIso() }],
    };
    return run;
  });
}

export function setFindings(config, id, { findings, violations, unknowns }) {
  return updateRun(config, id, (run) => {
    if (Array.isArray(findings)) run.findings = findings.map((entry) => String(entry).trim()).filter(Boolean);
    if (Array.isArray(violations)) run.violations = violations.map((entry) => String(entry).trim()).filter(Boolean);
    if (Array.isArray(unknowns)) run.execution.unknowns = unknowns.map((entry) => String(entry).trim()).filter(Boolean);
    return run;
  });
}

export function listRuns(config, { includePublished = true, includePersonalFeedback = true } = {}) {
  const merged = new Map();
  if (includePublished) {
    const publishedRoot = config.resultsDir;
    if (fs.existsSync(publishedRoot)) {
      for (const entry of fs.readdirSync(publishedRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || !RUN_ID_PATTERN.test(entry.name)) continue;
        const file = path.join(publishedRoot, entry.name, 'run.json');
        if (!fs.existsSync(file)) continue;
        try {
          const run = readJson(file);
          merged.set(run.id, { ...run, _published: true, _local: false });
        } catch {
          // A broken published run must not take the hub down.
        }
      }
    }
  }
  if (fs.existsSync(runsDir(config))) {
    for (const entry of fs.readdirSync(runsDir(config), { withFileTypes: true })) {
      if (!entry.isDirectory() || !RUN_ID_PATTERN.test(entry.name)) continue;
      const file = path.join(runsDir(config), entry.name, 'run.json');
      if (!fs.existsSync(file)) continue;
      try {
        const run = readJson(file);
        const existing = merged.get(run.id);
        merged.set(run.id, { ...existing, ...run, _local: true, _published: Boolean(existing?._published || run.publication?.published) });
      } catch {
        // Keep the rest of the list usable.
      }
    }
  }
  const runs = [...merged.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return includePersonalFeedback ? runs.map((run) => withPersonalFeedback(config, run)) : runs;
}

export function importResult(config, id, sourceDir, options = {}) {
  const source = path.resolve(sourceDir);
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) {
    throw new Error(`Ergebnisordner nicht gefunden: ${source}`);
  }
  const target = path.join(runDir(config, id), 'result');
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(source, target, {
    recursive: true,
    filter: (file) => {
      const base = path.basename(file);
      return !['node_modules', '.git', '.DS_Store'].includes(base);
    },
  });
  const stats = directoryStats(target);
  const staticPreview = ['dist/index.html', 'index.html'].some((file) => fs.existsSync(path.join(target, file)));
  const kind = staticPreview ? 'static' : fs.existsSync(path.join(target, 'package.json')) ? 'dynamic' : 'unknown';
  const updated = updateRun(config, id, (run) => {
    run.result = { available: true, kind, path: path.relative(config.dataDir, target), files: stats.files, bytes: stats.bytes, staticPreview };
    if (options.summary) run.execution.summary = options.summary;
    if (options.startInstructions) run.execution.startInstructions = options.startInstructions;
    if (options.unknowns) run.execution.unknowns = options.unknowns;
    return run;
  });
  if (options.status) setRunStatus(config, id, options.status, { summary: options.summary });
  return { run: readRun(config, id), stats, kind, staticPreview };
}

export function directoryStats(dir) {
  let files = 0;
  let bytes = 0;
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += fs.statSync(full).size;
      }
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return { files, bytes };
}

export function summaryOf(run) {
  return {
    id: run.id,
    createdAt: run.createdAt,
    updatedAt: run.updatedAt,
    status: run.status,
    task: {
      file: run.task?.file,
      title: run.task?.title,
      excerpt: run.task?.excerpt || '',
      sha256: run.task?.sha256,
    },
    model: {
      provider: run.model?.provider,
      model: run.model?.model,
      label: run.model?.label,
      reasoning: run.model?.reasoning || [],
      harness: run.model?.harness,
      runtimeMode: run.model?.runtimeMode,
      verification: run.model?.verification,
    },
    repetition: run.repetition,
    server: run.environment?.server,
    scores: {
      coordinator: run.evaluation?.coordinator?.score ?? null,
      personal: run.evaluation?.personal?.score ?? null,
    },
    published: Boolean(run.publication?.published),
    local: Boolean(run._local),
    rules: run.rules?.mode || 'instruction-only',
    ruleCheck: run.ruleCheck?.status || 'unchecked',
  };
}

export function taskSlug(title) {
  return slugify(title, 'aufgabe');
}

export function checksumFile(file) {
  return sha256(fs.readFileSync(file));
}
