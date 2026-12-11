'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { validate } = require('../openai-plugin.cjs');
const source = path.resolve(__dirname, '../..');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openai-plugin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.join(source, 'openai'), path.join(dir, 'openai'), { recursive: true });
  return dir;
}
function change(dir, name, edit) {
  const file = path.join(dir, 'openai', name), value = JSON.parse(fs.readFileSync(file));
  edit(value); fs.writeFileSync(file, JSON.stringify(value));
}
function cli(dir, ...args) { return spawnSync(process.execPath, [path.join(source, 'scripts/openai-plugin.cjs'), ...args], { cwd: dir, encoding: 'utf8' }); }
test('creates reproducible ZIP with the validated root layout and bytes', t => {
  const dir = fixture(t), out = path.join(dir, 'plugin.zip');
  assert.equal(cli(dir, 'pack', out).status, 0);
  assert.equal(cli(dir, 'check', out).status, 0);
  const first = fs.readFileSync(out);
  assert.equal(cli(dir, 'pack', out).status, 0);
  assert.deepEqual(fs.readFileSync(out), first);
  const names = execFileSync('unzip', ['-Z1', out], { encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(names, ['plugin.json', 'mcp.json', 'assets/icon.png', 'skills/lounge-occupancy/SKILL.md']);
  for (const name of names) assert.deepEqual(execFileSync('unzip', ['-p', out, name]), fs.readFileSync(path.join(dir, 'openai', name)));
  const corrupted = fs.readFileSync(out); corrupted[40] ^= 1; fs.writeFileSync(out, corrupted);
  assert.notEqual(cli(dir, 'check', out).status, 0);
  assert.notEqual(cli(dir, 'pack', path.join(dir, 'missing', 'plugin.zip')).status, 0);
});
test('rejects malformed configuration and unsafe package contents', t => {
  const cases = [
    dir => change(dir, 'plugin.json', x => x.extensions['com.openai'].review.test_cases.positive.pop()),
    dir => change(dir, 'plugin.json', x => x.extensions['com.openai'].review.test_cases.negative.pop()),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].review.test_cases.positive[0].prompt = ''; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].review.test_cases.positive[0].tools_triggered = ['list_lounges']; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].review.test_cases.positive[0].expected_behavior = ''; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].publication.release_notes = ''; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].review.demo_recording_url = 'http://example.com/demo'; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].interface.logo = '../outside.png'; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].interface.supportURL = 'http://example.com'; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].interface.supportURL = 'https://user:password@example.com'; }),
    dir => change(dir, 'plugin.json', x => { x.extensions['com.openai'].interface.shortDescription = 'api_key=example'; }),
    dir => change(dir, 'mcp.json', x => { x.mcpServers.loungebird.url = 'http://localhost'; }),
    dir => change(dir, 'mcp.json', x => { x.mcpServers.loungebird.extensions['com.openai'].auth.type = 'oauth'; }),
    dir => fs.writeFileSync(path.join(dir, 'openai/skills/lounge-occupancy/SKILL.md'), 'bad frontmatter'),
    dir => fs.writeFileSync(path.join(dir, 'openai/skills/lounge-occupancy/SKILL.md'), '---\nname: lounge-occupancy\ndescription: use when: lounge\n---\n\nText'),
    dir => fs.writeFileSync(path.join(dir, 'openai/.env'), 'secret'),
    dir => fs.symlinkSync('icon.png', path.join(dir, 'openai/assets/link.png')),
    dir => fs.writeFileSync(path.join(dir, 'openai/assets/icon.png'), 'not a PNG'),
    dir => {
      const icon = path.join(dir, 'openai/assets/icon.png');
      fs.writeFileSync(icon, fs.readFileSync(icon).subarray(0, 24));
    },
    dir => {
      const icon = path.join(dir, 'openai/assets/icon.png');
      const bytes = fs.readFileSync(icon);
      bytes[45] ^= 1;
      fs.writeFileSync(icon, bytes);
    },
  ];
  for (const mutate of cases) { const dir = fixture(t); mutate(dir); assert.throws(() => validate(dir)); }
});
