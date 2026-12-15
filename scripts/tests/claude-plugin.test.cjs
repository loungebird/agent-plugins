'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const { validate } = require('../claude-plugin.cjs');
const source = path.resolve(__dirname, '../..');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-plugin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const name of ['openai', 'claude', 'LICENSE']) fs.cpSync(path.join(source, name), path.join(dir, name), { recursive: true });
  return dir;
}
function cli(dir, ...args) { return spawnSync(process.execPath, [path.join(source, 'scripts/claude-plugin.cjs'), ...args], { cwd: dir, encoding: 'utf8' }); }
test('Claude archive is reproducible and contains exactly the validated files', t => {
  const dir = fixture(t), out = path.join(dir, 'plugin.zip');
  assert.equal(cli(dir, 'pack', out).status, 0);
  const first = fs.readFileSync(out);
  assert.equal(cli(dir, 'pack', out).status, 0);
  assert.deepEqual(fs.readFileSync(out), first);
  assert.deepEqual(execFileSync('unzip', ['-Z1', out], { encoding: 'utf8' }).trim().split('\n'), ['.claude-plugin/plugin.json', '.mcp.json', 'README.md', 'LICENSE', '.claude-plugin/icon.png', 'skills/lounge-occupancy/SKILL.md']);
  first[50] ^= 1; fs.writeFileSync(out, first);
  assert.notEqual(cli(dir, 'check', out).status, 0);
});
test('rejects unsafe configuration, content drift and version mismatch', t => {
  const cases = [
    dir => fs.writeFileSync(path.join(dir, 'claude/.env'), 'bad'),
    dir => fs.symlinkSync('icon.png', path.join(dir, 'claude/.claude-plugin/link')),
    dir => fs.appendFileSync(path.join(dir, 'claude/skills/lounge-occupancy/SKILL.md'), 'drift'),
    dir => fs.writeFileSync(path.join(dir, 'claude/.claude-plugin/icon.png'), 'drift'),
    dir => fs.writeFileSync(path.join(dir, 'claude/.mcp.json'), '{"mcpServers":{"loungebird":{"type":"http","url":"https://mcp.loungebird.app/mcp","headers":{}}}}'),
    dir => { const p = path.join(dir, 'claude/.claude-plugin/plugin.json'); const x = JSON.parse(fs.readFileSync(p)); x.version = x.version === '0.0.0' ? '0.0.1' : '0.0.0'; fs.writeFileSync(p, JSON.stringify(x)); },
    dir => fs.writeFileSync(path.join(dir, 'claude/README.md'), 'short'),
    dir => fs.writeFileSync(path.join(dir, 'claude/LICENSE'), 'changed'),
  ];
  for (const mutate of cases) { const dir = fixture(t); mutate(dir); assert.throws(() => validate(dir)); }
});
