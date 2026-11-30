import assert from 'node:assert/strict';
import test from 'node:test';
import { createHub, listenHub } from '../src/hub/server.mjs';
import { prepareRuns, updateRun } from '../src/core/runs.mjs';
import { testConfig, cleanup } from './helpers.mjs';

const { root, config } = testConfig();
let hub;
let base;
let run;

test.before(async () => {
  run = prepareRuns(config, {
    task: 'pixel-portraits.md',
    provider: 'opencode',
    model: 'opencode-go/deepseek-v4.1-flash',
    repeat: 1,
  })[0];
  updateRun(config, run.id, (item) => {
    item.task.title = 'Titel <img src=x onerror=alert(1)>';
    return item;
  });
  hub = createHub(config, { host: '127.0.0.1', port: 0 });
  await listenHub(hub);
  base = `http://127.0.0.1:${hub.server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => hub.server.close(resolve));
  cleanup(root);
});

test('Hub liefert Übersicht, Detail und Health', async () => {
  const health = await fetch(`${base}/healthz`).then((response) => response.json());
  assert.equal(health.ok, true);
  assert.equal(health.runs, 1);
  const overview = await fetch(`${base}/`).then((response) => response.text());
  assert.match(overview, /Benchmark/);
  assert.match(overview, /Ausführung gesperrt/);
  assert.match(overview, /result-card/);
  assert.match(overview, /card-excerpt/);
  assert.match(overview, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(overview, /<img src=x/);
  const detail = await fetch(`${base}/runs/${run.id}`).then((response) => response.text());
  assert.match(detail, /Pixelporträts|Titel/);
  assert.match(detail, /Nicht gestartet/);
  const isolation = await fetch(`${base}/isolation`).then((response) => response.text());
  assert.match(isolation, /T3-Delegation/);
  assert.match(isolation, /nicht isoliert/);
});

test('CSRF-Schutz blockiert Vorschau-Aufrufe ohne Token', async () => {
  const response = await fetch(`${base}/api/preview/20260101-000000-abcdef/start`, { method: 'POST' });
  assert.equal(response.status, 403);
  const missing = await fetch(`${base}/runs/20260101-000000-abcdef`);
  assert.equal(missing.status, 404);
});

test('Assets und Sicherheitsheader sind gesetzt', async () => {
  const response = await fetch(`${base}/assets/hub.css`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const blocked = await fetch(`${base}/assets/../run.json`);
  assert.equal(blocked.status, 404);
  const nosniff = await fetch(`${base}/`);
  assert.equal(nosniff.headers.get('x-content-type-options'), 'nosniff');
});
