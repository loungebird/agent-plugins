'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { inventory, bump } = require('../manifests.cjs');

test('bump validates every manifest before writing', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-manifests-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => inventory(dir));
  for (const [name, version] of [['openai', '1.0.0'], ['claude/.claude-plugin', '1.1.0']]) {
    fs.mkdirSync(path.join(dir, name), { recursive: true });
    fs.writeFileSync(path.join(dir, name, 'plugin.json'), JSON.stringify({ version }));
  }
  const before = inventory(dir).map(entry => entry.text);
  for (const version of ['bad', '1.1.0', '1.0.9']) {
    assert.throws(() => bump(version, dir));
    assert.deepEqual(inventory(dir).map(entry => entry.text), before);
  }
  fs.rmSync(path.join(dir, 'claude/.claude-plugin/plugin.json'));
  assert.throws(() => bump('1.2.0', dir));
  assert.equal(fs.readFileSync(path.join(dir, 'openai/plugin.json'), 'utf8'), before[0]);
  fs.writeFileSync(path.join(dir, 'claude/.claude-plugin/plugin.json'), before[1]);
  bump('1.2.0', dir);
  assert.deepEqual(inventory(dir).map(entry => entry.data.version), ['1.2.0', '1.2.0']);
});
