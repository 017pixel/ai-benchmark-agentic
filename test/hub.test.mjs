import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createHub, listenHub } from '../src/hub/server.mjs';
import { writeResultsIndex } from '../src/core/publish.mjs';
import { prepareRuns, readAvailableRun, updateRun } from '../src/core/runs.mjs';
import { testConfig, cleanup } from './helpers.mjs';

const { root, config } = testConfig();
let hub;
let base;
let run;
let otherReasoning;

test.before(async () => {
  run = prepareRuns(config, {
    task: 'pixel-portraits.md',
    provider: 'opencode',
    model: 'opencode-go/deepseek-v4.1-flash',
    reasoning: 'variant=max',
    repeat: 1,
  })[0];
  updateRun(config, run.id, (item) => {
    item.task.title = 'Titel <img src=x onerror=alert(1)>';
    item.evaluation.coordinator.score = 83;
    return item;
  });
  otherReasoning = prepareRuns(config, {
    task: 'pixel-portraits.md',
    provider: 'opencode',
    model: 'opencode-go/deepseek-v4.1-flash',
    repeat: 1,
  })[0];
  updateRun(config, otherReasoning.id, (item) => {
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
  assert.equal(health.runs, 2);
  const overview = await fetch(`${base}/`).then((response) => response.text());
  assert.match(overview, /<h1>BBench<\/h1>/);
  assert.match(overview, /<dialog[^>]+id="run-filters"/);
  assert.equal([...overview.matchAll(/class="branch branch-model"/g)].length, 1);
  assert.equal([...overview.matchAll(/class="branch branch-task"/g)].length, 1);
  assert.equal([...overview.matchAll(/class="branch branch-reasoning"/g)].length, 2);
  assert.match(overview, /Reasoning · Max/);
  assert.match(overview, /Reasoning unbekannt/);
  assert.match(overview, /--score:83%/);
  assert.match(overview, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(overview, /<img src=x/);
  const detail = await fetch(`${base}/runs/${run.id}`).then((response) => response.text());
  assert.match(detail, /Pixelporträts|Titel/);
  assert.match(detail, /Regelprüfung/);
  assert.match(detail, /Ungeprüft/);
  assert.match(detail, /--score:83%/);
  const isolation = await fetch(`${base}/isolation`);
  assert.equal(isolation.status, 404);
});

test('Filter wählen die passende Reasoning-Stufe und bleiben beim Zurückgehen erhalten', async () => {
  const query = 'task=pixel-portraits.md&reasoning=config%3Avariant%3Dmax&status=prepared';
  const overview = await fetch(`${base}/?${query}`).then((response) => response.text());
  const escapedQuery = query.replaceAll('&', '&amp;');
  assert.ok(overview.includes(`href="/runs/${run.id}?${escapedQuery}"`));
  assert.ok(!overview.includes(`/runs/${otherReasoning.id}`));
  assert.match(overview, /type="radio" name="reasoning" value="config:variant=max" checked/);
  const detail = await fetch(`${base}/runs/${run.id}?${query}`).then((response) => response.text());
  assert.ok(detail.includes(`href="/?${escapedQuery}"`));

  const unknown = await fetch(`${base}/?reasoning=unknown`).then((response) => response.text());
  assert.ok(unknown.includes(`/runs/${otherReasoning.id}`));
  assert.ok(!unknown.includes(`/runs/${run.id}`));
  const empty = await fetch(`${base}/?status=failed`).then((response) => response.text());
  assert.match(empty, /Kein Lauf passt zu diesen Filtern/);
});

function postFeedback(id, fields, headers = {}, query = '') {
  return fetch(`${base}/runs/${id}/feedback${query}`, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers,
    redirect: 'manual',
  });
}

test('Persönliche Bewertung speichert Punkte, Begründung und Verlauf getrennt vom Coordinator', async () => {
  const first = await postFeedback(run.id, { token: hub.token, score: '50', feedback: 'Mehr Detail am <Kinn>.' }, {
    Origin: 'null', 'Sec-Fetch-Site': 'same-origin',
  }, '?task=pixel-portraits.md');
  assert.equal(first.status, 303);
  assert.equal(first.headers.get('location'), `/runs/${run.id}?task=pixel-portraits.md&feedback=saved#bewertung`);
  const html = await fetch(`${base}${first.headers.get('location')}`).then((response) => response.text());
  assert.match(html, /Bewertung gespeichert/);
  assert.match(html, /Mehr Detail am &lt;Kinn&gt;\./);
  assert.match(html, /--score:50%/);
  await postFeedback(run.id, { token: hub.token, score: '51', feedback: 'Weitere Prüfung.' });
  const saved = readAvailableRun(config, run.id);
  assert.equal(saved.evaluation.coordinator.score, 83);
  assert.equal(saved.evaluation.personal.score, 51);
  assert.deepEqual(saved.evaluation.personal.history.map((entry) => entry.score), [50, 51]);
});

test('Persönliche Bewertung eines veröffentlichten Laufs bleibt lokal', async () => {
  const id = '20260101-000000-abcdef';
  const dir = path.join(config.resultsDir, id);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'run.json');
  const original = JSON.stringify({ ...run, id, publication: { ...run.publication, published: true } });
  fs.writeFileSync(file, original);
  try {
    const response = await postFeedback(id, { token: hub.token, score: '72', feedback: 'Gute Details.' });
    assert.equal(response.status, 303);
    assert.equal(fs.readFileSync(file, 'utf8'), original);
    const saved = readAvailableRun(config, id);
    assert.equal(saved.evaluation.personal.feedback, 'Gute Details.');
    const api = await fetch(`${base}/api/runs`).then((result) => result.json());
    assert.equal(api.runs.find((item) => item.id === id).evaluation.personal.score, 72);
    const index = writeResultsIndex(config);
    assert.equal(index.find((item) => item.id === id).scores.personal, null);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});

test('Persönliche Bewertung prüft Token, Herkunft, Werte und Textlänge', async () => {
  const fields = { token: hub.token, score: '50', feedback: 'Text' };
  assert.equal((await postFeedback(run.id, { ...fields, token: '' })).status, 403);
  assert.equal((await postFeedback(run.id, fields, { Origin: 'https://other.invalid' })).status, 403);
  // Opaque Origin (Origin: null) ohne Sec-Fetch-Header, wie in der
  // abgeschotteten T3-Vorschau: gültiges Token genügt, kein 403.
  assert.equal((await postFeedback(run.id, fields, { Origin: 'null' })).status, 303);
  assert.equal((await postFeedback(run.id, { ...fields, score: '50.5' })).status, 422);
  assert.equal((await postFeedback(run.id, { ...fields, feedback: '  ' })).status, 422);
  assert.equal((await postFeedback(run.id, { ...fields, feedback: 'x'.repeat(33_000) })).status, 413);
  assert.equal(readAvailableRun(config, run.id).evaluation.personal.score, 50);
});

test('CSRF-Schutz blockiert Vorschau-Aufrufe ohne Token', async () => {
  const response = await fetch(`${base}/api/preview/20260101-000000-abcdef/start`, { method: 'POST' });
  assert.equal(response.status, 403);
  const missing = await fetch(`${base}/runs/20260101-000000-abcdef`);
  assert.equal(missing.status, 404);
});

test('Assets und Sicherheitsheader sind gesetzt', async () => {
  const response = await fetch(`${base}/assets/hub-layout.css`);
  assert.equal(response.status, 200);
  assert.equal((await fetch(`${base}/assets/run-filters.js`)).status, 200);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const blocked = await fetch(`${base}/assets/../run.json`);
  assert.equal(blocked.status, 404);
  const nosniff = await fetch(`${base}/`);
  assert.equal(nosniff.headers.get('x-content-type-options'), 'nosniff');
});
