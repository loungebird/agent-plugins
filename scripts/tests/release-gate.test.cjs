'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { increasing, validateRelease } = require('../release-gate.cjs');

test('version bumps require strict increasing bare semver', () => {
  assert.equal(increasing('1.9.9', '2.0.0'), true);
  assert.equal(increasing('1.9.9', '1.9.9'), false);
  assert.equal(increasing('1.9.9', '1.8.99'), false);
  for (const version of ['v1.2.3', '01.2.3', '1.2.3-rc', '1.2.3; echo bad']) assert.throws(() => increasing('1.0.0', version));
});
test('release gate requires matching tag, main ancestry and remote commit', () => {
  const valid = { ref: 'refs/tags/1.2.3', version: '1.2.3', commit: 'abc', mainContains: true, remoteCommit: 'abc' };
  assert.equal(validateRelease(valid), true);
  assert.equal(validateRelease({ ...valid, ref: 'refs/heads/main' }), false);
  for (const patch of [{ ref: 'refs/tags/v1.2.3' }, { version: '1.2.4' }, { mainContains: false }, { remoteCommit: 'def' }]) assert.throws(() => validateRelease({ ...valid, ...patch }));
});

test('gate checks actual remote tag and main ancestry', t => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { execFileSync, spawnSync } = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-gate-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git('init', '--bare', 'remote.git');
  git('clone', 'remote.git', 'checkout');
  const repo = path.join(dir, 'checkout');
  const run = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  run('config', 'user.name', 'Test'); run('config', 'user.email', 'test@example.com');
  run('switch', '-c', 'main');
  fs.mkdirSync(path.join(repo, 'openai'));
  fs.writeFileSync(path.join(repo, 'openai/plugin.json'), '{"version":"1.0.1"}\n');
  fs.mkdirSync(path.join(repo, 'claude/.claude-plugin'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'claude/.claude-plugin/plugin.json'), '{"version":"1.0.1"}\n');
  run('add', '.'); run('commit', '-m', 'Initial'); run('push', '-u', 'origin', 'main');
  const first = run('rev-parse', 'HEAD');
  run('tag', '-a', '1.0.1', '-m', 'Release'); run('push', 'origin', '1.0.1');
  const output = path.join(dir, 'output');
  const gate = () => spawnSync(process.execPath, [path.join(__dirname, '../release-gate.cjs')], { cwd: repo, env: { ...process.env, GITHUB_REF: 'refs/tags/1.0.1', GITHUB_OUTPUT: output }, encoding: 'utf8' });
  { const result = gate(); assert.equal(result.status, 0, result.stderr); }
  fs.rmSync(path.join(repo, 'claude/.claude-plugin/plugin.json'));
  assert.notEqual(gate().status, 0);
  fs.writeFileSync(path.join(repo, 'claude/.claude-plugin/plugin.json'), '{"version":"1.0.2"}\n');
  assert.notEqual(gate().status, 0);
  fs.writeFileSync(path.join(repo, 'claude/.claude-plugin/plugin.json'), '{"version":"1.0.1"}\n');
  fs.writeFileSync(path.join(repo, 'openai/plugin.json'), '{"version":"1.0.2"}\n');
  assert.notEqual(gate().status, 0);
  fs.writeFileSync(path.join(repo, 'openai/plugin.json'), '{"version":"1.0.1"}\n');
  fs.writeFileSync(path.join(repo, 'extra'), 'second'); run('add', '.'); run('commit', '-m', 'Second');
  assert.notEqual(gate().status, 0); // HEAD is not on remote main.
  run('push', 'origin', 'main');
  assert.notEqual(gate().status, 0); // Remote tag still points to the first commit.
  run('tag', '-f', '1.0.1'); run('push', '--force', 'origin', 'refs/tags/1.0.1');
  { const result = gate(); assert.equal(result.status, 0, result.stderr); }
  run('checkout', '--detach', first);
  assert.notEqual(gate().status, 0); // Tag moved after this checkout.
});
