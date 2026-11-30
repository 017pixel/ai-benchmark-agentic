import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { runSandbox, sandboxCapabilities } from '../src/core/sandbox.mjs';
import { testConfig, cleanup } from './helpers.mjs';

const { root, config } = testConfig();
test.after(() => cleanup(root));

const caps = sandboxCapabilities();
const usernsWorks = caps.unshare && spawnSync('unshare', ['--user', '--map-root-user', 'true'], { stdio: 'ignore' }).status === 0;

test('Sandbox führt Befehle im Arbeitsordner aus', { skip: !usernsWorks }, async () => {
  const work = path.join(root, 'work');
  fs.mkdirSync(work, { recursive: true });
  fs.writeFileSync(path.join(work, 'input.txt'), 'hallo');
  const result = await runSandbox(config, {
    workDir: work,
    command: 'node',
    args: ['-e', 'const fs=require("fs"); fs.writeFileSync("/work/out.txt", fs.readFileSync("/work/input.txt")); console.log(process.env.BENCH_SANDBOX)'],
    timeoutSeconds: 30,
    useSystemd: false,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1/);
  assert.equal(fs.readFileSync(path.join(work, 'out.txt'), 'utf8'), 'hallo');
});

test('Sandbox versteckt Host-Pfade und Netzwerk', { skip: !usernsWorks }, async () => {
  const work = path.join(root, 'work-2');
  fs.mkdirSync(work, { recursive: true });
  const result = await runSandbox(config, {
    workDir: work,
    command: 'node',
    args: ['-e', `
      const fs = require('fs');
      const net = require('net');
      let host = false;
      try { fs.readFileSync('/projects/ai-benchmark-agentic/AGENTS.md'); host = true; } catch {}
      const sock = net.connect(1, 1, 1, 53);
      const timer = setTimeout(() => { console.log(JSON.stringify({ host, net: 'timeout' })); process.exit(0); }, 1200);
      sock.on('connect', () => { clearTimeout(timer); console.log(JSON.stringify({ host, net: 'connected' })); process.exit(0); });
      sock.on('error', (e) => { clearTimeout(timer); console.log(JSON.stringify({ host, net: e.code })); process.exit(0); });
    `],
    timeoutSeconds: 30,
    useSystemd: false,
  });
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout.trim());
  assert.equal(payload.host, false);
  assert.notEqual(payload.net, 'connected');
});
