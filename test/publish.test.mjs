import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { importResult, prepareRuns, readRun } from '../src/core/runs.mjs';
import { publishRun, scanPublish } from '../src/core/publish.mjs';
import { safeJoin } from '../src/core/util.mjs';
import { testConfig, cleanup } from './helpers.mjs';

const { root, config } = testConfig();
test.after(() => cleanup(root));

function run() {
  return prepareRuns(config, {
    task: 'Portfolio.md',
    provider: 'opencode',
    model: 'opencode-go/deepseek-v4.1-flash',
    repeat: 1,
  })[0];
}

test('Veröffentlichung kopiert nur geprüfte Dateien und schreibt ein Manifest', () => {
  const item = run();
  const result = path.join(root, 'result-ok');
  fs.mkdirSync(result, { recursive: true });
  fs.writeFileSync(path.join(result, 'index.html'), '<!doctype html><h1>Portfolio</h1>');
  fs.writeFileSync(path.join(result, 'app.js'), 'console.log("ok")');
  fs.mkdirSync(path.join(result, 'node_modules', 'x'), { recursive: true });
  fs.writeFileSync(path.join(result, 'node_modules', 'x', 'index.js'), 'module.exports = 1');
  importResult(config, item.id, result, { status: 'completed' });
  const published = publishRun(config, item.id);
  assert.ok(fs.existsSync(path.join(config.resultsDir, item.id, 'run.json')));
  assert.ok(fs.existsSync(path.join(config.resultsDir, item.id, 'result', 'index.html')));
  assert.equal(fs.existsSync(path.join(config.resultsDir, item.id, 'result', 'node_modules')), false);
  assert.equal(published.files, 2);
  const manifest = JSON.parse(fs.readFileSync(path.join(config.resultsDir, item.id, 'manifest.json'), 'utf8'));
  assert.equal(manifest.files.length, 2);
  assert.ok(fs.existsSync(path.join(config.resultsDir, 'index.json')));
  const publishedRun = JSON.parse(fs.readFileSync(path.join(config.resultsDir, item.id, 'run.json'), 'utf8'));
  assert.equal(publishedRun.runnerPrompt, null);
  assert.equal(publishedRun.rules.workspace, 'workspace');
  assert.equal(publishedRun.rules.text, undefined);
  assert.equal(readRun(config, item.id).publication.published, true);
});

test('Veröffentlichung stoppt bei Geheimnisdateien und Tokens', () => {
  const item = run();
  const result = path.join(root, 'result-secret');
  fs.mkdirSync(result, { recursive: true });
  fs.writeFileSync(path.join(result, 'index.html'), '<h1>ok</h1>');
  fs.writeFileSync(path.join(result, '.env'), 'TOKEN=abcdefghijklmnop\n');
  importResult(config, item.id, result);
  assert.throws(() => publishRun(config, item.id), /gestoppt/);
  fs.rmSync(path.join(result, '.env'));
  const fakeToken = ['ghp', 'abcdefghijklmnopqrstuvwxyz123456'].join('_');
  fs.writeFileSync(path.join(result, 'config.js'), `const token = "${fakeToken}";`);
  importResult(config, item.id, result);
  assert.throws(() => publishRun(config, item.id), /gestoppt/);
});

test('Veröffentlichung ohne veröffentlichbare Dateien wird abgelehnt', () => {
  const item = run();
  const result = path.join(root, 'result-dist');
  fs.mkdirSync(path.join(result, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(result, 'dist', 'index.html'), '<h1>nur build</h1>');
  importResult(config, item.id, result);
  assert.throws(() => publishRun(config, item.id), /Keine veröffentlichbaren Dateien/);
});

test('Scan meldet zu große Dateien und Symlinks', () => {
  const result = path.join(root, 'result-limits');
  fs.mkdirSync(result, { recursive: true });
  fs.writeFileSync(path.join(result, 'big.bin'), Buffer.alloc(1024));
  const tooLarge = scanPublish(result, { maxFiles: 10, maxBytes: 10_000, maxFileBytes: 50 });
  assert.ok(tooLarge.findings.some((entry) => entry.rule === 'file-too-large'));
  fs.rmSync(path.join(result, 'big.bin'));
  fs.writeFileSync(path.join(result, 'a.txt'), 'a'.repeat(60));
  fs.writeFileSync(path.join(result, 'b.txt'), 'b'.repeat(60));
  const tooManyBytes = scanPublish(result, { maxFiles: 10, maxBytes: 100, maxFileBytes: 200 });
  assert.ok(tooManyBytes.findings.some((entry) => entry.rule === 'too-many-bytes'));
  fs.symlinkSync('/etc/passwd', path.join(result, 'link'));
  assert.throws(() => scanPublish(result, { maxFiles: 10, maxBytes: 10_000, maxFileBytes: 2000 }), /Symbolische Links/);
});

test('safeJoin verhindert Pfadausbrüche', () => {
  assert.throws(() => safeJoin(root, '../etc/passwd'), /verlässt/);
  assert.throws(() => safeJoin(root, '%2e%2e/etc/passwd'), /verlässt/);
  assert.equal(safeJoin(root, 'a/b.txt'), path.join(root, 'a/b.txt'));
});
