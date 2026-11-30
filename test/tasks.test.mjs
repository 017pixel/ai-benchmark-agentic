import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import path from 'node:path';
import { readTask, listTasks, taskSnapshot } from '../src/core/tasks.mjs';
import { testConfig, cleanup } from './helpers.mjs';

const { root, config } = testConfig();

test.after(() => cleanup(root));

test('Aufgaben werden ohne Pflicht-Metadaten gelesen', () => {
  const task = readTask(config.root, 'pixel-portraits.md');
  assert.equal(task.file, 'pixel-portraits.md');
  assert.equal(task.title, 'Pixelporträts');
  assert.equal(task.sha256.length, 64);
  assert.match(task.text, /256 × 256/);
  assert.match(task.excerpt, /Erstelle eine im Browser ausführbare Anwendung/);
  assert.doesNotMatch(task.excerpt, /^Pixelporträts/);
});

test('generische Überschriften fallen auf den Dateinamen zurück', () => {
  assert.equal(readTask(config.root, 'GTA_Clon_Benchmark.md').title, 'GTA Clon Benchmark');
  assert.equal(readTask(config.root, 'Parcour-World.md').title, 'Parcour-World');
});

test('alle vorhandenen Prompts bleiben unverändert lesbar', () => {
  const tasks = listTasks(config.root);
  assert.equal(tasks.length, 8);
  for (const task of tasks) {
    assert.equal(task.sha256.length, 64);
    assert.ok(task.bytes > 100);
  }
});

test('Snapshot ist bytegleich und behält den Hash', () => {
  const target = path.join(root, 'snapshot.md');
  const task = taskSnapshot(config.root, 'zwei-farben-webseite.md', target);
  assert.equal(task.sha256, readTask(config.root, 'zwei-farben-webseite.md').sha256);
  assert.deepEqual(fs.readFileSync(target), fs.readFileSync(path.join(config.root, 'prompts', 'zwei-farben-webseite.md')));
});
