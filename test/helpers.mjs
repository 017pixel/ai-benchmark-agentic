import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../src/core/config.mjs';

export function testConfig(overrides = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-test-'));
  return {
    root,
    config: loadConfig({
      dataDir: path.join(root, '.data'),
      resultsDir: path.join(root, 'results'),
      sandbox: { timeoutSeconds: 30, proofMaxAgeDays: 30 },
      preview: { portStart: 45120, portEnd: 45140 },
      ...overrides,
    }),
  };
}

export function cleanup(root) {
  fs.rmSync(root, { recursive: true, force: true });
}

export function writeStaticResult(dir, html = '<!doctype html><html><body><h1>Test</h1></body></html>') {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  return dir;
}
