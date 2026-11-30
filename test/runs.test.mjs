import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { evaluateRun, importResult, listRuns, prepareRuns, readRun, setFindings, setRuleCheck, setRunStatus } from '../src/core/runs.mjs';
import { testConfig, cleanup, writeStaticResult } from './helpers.mjs';

const { root, config } = testConfig();
test.after(() => cleanup(root));

function prepare(overrides = {}) {
  return prepareRuns(config, {
    task: 'pixel-portraits.md',
    provider: 'opencode',
    model: 'opencode-go/deepseek-v4.1-flash',
    reasoning: 'variant=max',
    repeat: 1,
    tools: 'shell,edit',
    network: 'off',
    runtimeMode: 'full-access',
    verified: true,
    ...overrides,
  });
}

test('Lauf wird mit Snapshot, Gruppe und Arbeitsregeln vorbereitet', () => {
  const runs = prepare({ repeat: 3 });
  assert.equal(runs.length, 3);
  assert.equal(new Set(runs.map((run) => run.id)).size, 3);
  assert.equal(new Set(runs.map((run) => run.groupId)).size, 1);
  assert.deepEqual(runs.map((run) => run.repetition.index), [1, 2, 3]);
  for (const run of runs) {
    assert.equal(run.status, 'prepared');
    assert.equal(run.rules.mode, 'instruction-only');
    assert.equal(run.ruleCheck.status, 'unchecked');
    assert.match(run.rules.text, /nur in deinem Laufordner/i);
    assert.match(run.runnerPrompt, /Benchmark-Lauf/);
    assert.equal(run.model.verification.status, 'verified');
    const snapshot = fs.readFileSync(path.join(config.dataDir, 'runs', run.id, 'task.md'));
    assert.equal(run.task.sha256, crypto.createHash('sha256').update(snapshot).digest('hex'));
  }
});

test('ungültige Werte werden abgelehnt', () => {
  assert.throws(() => prepare({ model: '' }), /Modell/);
  assert.throws(() => prepare({ repeat: '0' }), /Wiederholungen/);
  assert.throws(() => prepare({ task: '../AGENTS.md' }), /Aufgabe nicht gefunden/);
});

test('Noten bleiben getrennt und werden historisiert', () => {
  const [run] = prepare();
  evaluateRun(config, run.id, { kind: 'coordinator', score: 71, text: 'Belegte Umsetzung, offene Punkte bei Details.' });
  evaluateRun(config, run.id, { kind: 'personal', score: 88, text: 'Gefällt mir.' });
  evaluateRun(config, run.id, { kind: 'coordinator', score: 74, text: 'Nach Prüfung leicht angehoben.' });
  const updated = readRun(config, run.id);
  assert.equal(updated.evaluation.coordinator.score, 74);
  assert.equal(updated.evaluation.personal.score, 88);
  assert.equal(updated.evaluation.coordinator.history.length, 2);
  assert.equal(updated.evaluation.personal.history.length, 1);
  assert.throws(() => evaluateRun(config, run.id, { kind: 'coordinator', score: 101, text: 'x' }), /1 bis 100/);
  assert.throws(() => evaluateRun(config, run.id, { kind: 'coordinator', score: 50, text: 'kurz' }), /Begründung/);
});

test('Import erkennt statische Ergebnisse, Status und Befunde', () => {
  const [run] = prepare();
  const resultDir = writeStaticResult(path.join(root, 'result'));
  const imported = importResult(config, run.id, resultDir, { summary: 'Test', status: 'completed' });
  assert.equal(imported.kind, 'static');
  assert.equal(imported.staticPreview, true);
  const updated = readRun(config, run.id);
  assert.equal(updated.status, 'completed');
  assert.equal(updated.result.available, true);
  assert.equal(updated.execution.summary, 'Test');
  setFindings(config, run.id, { findings: ['eins', 'zwei'], violations: ['regel'] });
  const withFindings = readRun(config, run.id);
  assert.deepEqual(withFindings.findings, ['eins', 'zwei']);
  assert.deepEqual(withFindings.violations, ['regel']);
});

test('Regelprüfung braucht Begründung und wird historisiert', () => {
  const [run] = prepare();
  assert.throws(() => setRuleCheck(config, run.id, { verdict: 'violated', evidence: '' }), /Begründung/);
  assert.throws(() => setRuleCheck(config, run.id, { verdict: 'ok', evidence: 'x' }), /Urteil/);
  setRuleCheck(config, run.id, { verdict: 'passed', evidence: 'Nur im Arbeitsordner geschrieben.' });
  setRuleCheck(config, run.id, { verdict: 'violated', evidence: 'Datei außerhalb des Ordners geändert.' });
  const checked = readRun(config, run.id);
  assert.equal(checked.ruleCheck.status, 'violated');
  assert.equal(checked.ruleCheck.history.length, 2);
  assert.equal(listRuns(config).find((entry) => entry.id === run.id).ruleCheck.status, 'violated');
});

test('Statuswechsel setzt Dauer nur bei Start', () => {
  const [run] = prepare();
  setRunStatus(config, run.id, 'running');
  const running = readRun(config, run.id);
  assert.ok(running.execution.startedAt);
  setRunStatus(config, run.id, 'failed', { reason: 'Testfehler' });
  const failed = readRun(config, run.id);
  assert.equal(failed.status, 'failed');
  assert.equal(failed.notes, 'Testfehler');
  assert.ok(failed.execution.endedAt);
});

test('Liste führt lokale und veröffentlichte Läufe zusammen', () => {
  const runs = listRuns(config);
  assert.ok(runs.length >= 4);
  assert.ok(runs.every((run) => run.id));
});
