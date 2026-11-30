import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { importResult, prepareRuns, readRun } from '../src/core/runs.mjs';
import { startPreview, stopPreview, previewStatus, staticRootFor } from '../src/core/preview.mjs';
import { testConfig, cleanup, writeStaticResult } from './helpers.mjs';

const { root, config } = testConfig();
test.after(() => cleanup(root));

function makeRun() {
  const run = prepareRuns(config, {
    task: 'Portfolio.md',
    provider: 'opencode',
    model: 'opencode-go/deepseek-v4.1-flash',
    repeat: 1,
  })[0];
  const result = writeStaticResult(path.join(root, `result-${run.id}`));
  importResult(config, run.id, result, { status: 'completed' });
  return readRun(config, run.id);
}

test('Vorschau startet, liefert Header, blockiert Pfade und stoppt', async () => {
  const run = makeRun();
  const state = await startPreview(config, run.id, { host: '127.0.0.1' });
  assert.equal(state.state, 'running');
  assert.ok(state.port >= config.preview.portStart && state.port <= config.preview.portEnd);
  const response = await fetch(state.url);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Test/);
  assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/);
  const blocked = await fetch(new URL('/../run.json', state.url));
  assert.equal(blocked.status, 404);
  const status = await previewStatus(config, run.id);
  assert.equal(status.state, 'running');
  await stopPreview(config, run.id);
  const stopped = await previewStatus(config, run.id);
  assert.equal(stopped.state, 'stopped');
});

test('Statischer Wurzelordner bevorzugt dist', () => {
  const run = makeRun();
  fs.mkdirSync(path.join(config.dataDir, 'runs', run.id, 'result', 'dist'), { recursive: true });
  fs.writeFileSync(path.join(config.dataDir, 'runs', run.id, 'result', 'dist', 'index.html'), '<h1>dist</h1>');
  assert.match(staticRootFor(config, run), /dist$/);
});
