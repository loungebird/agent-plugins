'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { validate: validateOpenAI, regularTree, keys, nonempty, httpsUrl } = require('./openai-plugin.cjs');
const { parseVersion } = require('./release-gate.cjs');
const iconPath = '.claude-plugin/icon.png';
const files = ['.claude-plugin/plugin.json', '.mcp.json', 'README.md', 'LICENSE', iconPath, 'skills/lounge-occupancy/SKILL.md'];
function validate(root) {
  const dir = path.join(root, 'claude');
  assert.deepEqual(regularTree(dir).sort(), [...files].sort(), 'Unexpected Claude package contents');
  const read = name => fs.readFileSync(path.join(dir, name));
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
  keys(plugin, ['name', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords', 'icon', 'displayName', 'privacyPolicyUrl']);
  assert.equal(plugin.name, 'loungebird'); assert.equal(plugin.displayName, 'Loungebird'); httpsUrl(plugin.privacyPolicyUrl); parseVersion(plugin.version);
  nonempty(plugin.description, 4000);
  keys(plugin.author, ['name', 'url']); nonempty(plugin.author.name, 80);
  for (const url of [plugin.author.url, plugin.homepage, plugin.repository]) httpsUrl(url);
  assert.equal(plugin.license, 'MIT'); assert.equal(plugin.icon, `./${iconPath}`);
  assert.ok(Array.isArray(plugin.keywords) && plugin.keywords.length > 0);
  plugin.keywords.forEach(keyword => nonempty(keyword, 120));
  assert.deepEqual(JSON.parse(read('.mcp.json')), { mcpServers: { loungebird: { type: 'http', url: 'https://mcp.loungebird.app/mcp' } } });
  const readme = read('README.md').toString('utf8'); nonempty(readme);
  assert.ok(readme.trim().split(/\s+/).length >= 40, 'README must have at least 40 words');
  assert.deepEqual(read('LICENSE'), fs.readFileSync(path.join(root, 'LICENSE')), 'License differs from repository license');
  validateOpenAI(root);
  const openai = JSON.parse(fs.readFileSync(path.join(root, 'openai/plugin.json')));
  assert.equal(plugin.version, openai.version, 'Platform versions differ');
  const skillPath = 'skills/lounge-occupancy/SKILL.md';
  assert.ok(read(iconPath).equals(fs.readFileSync(path.join(root, 'openai/assets/icon.png'))), 'Platform icons differ');
  assert.ok(read(skillPath).equals(fs.readFileSync(path.join(root, 'openai', skillPath))), 'Platform skills differ');
}
function main() {
  const [command, arg] = process.argv.slice(2), root = process.cwd();
  validate(root);
  const tool = path.join(__dirname, 'openai-plugin-zip.py'), dir = path.join(root, 'claude');
  if (command === 'check') {
    if (arg) execFileSync('python3', [tool, 'claude-check', dir, arg]);
    console.log('Claude plugin validated');
  } else if (command === 'pack' && arg) {
    execFileSync('python3', [tool, 'claude-pack', dir, arg]);
    execFileSync('python3', [tool, 'claude-check', dir, arg]);
    console.log(`Created ${arg}`);
  } else throw new Error('Usage: node scripts/claude-plugin.cjs check [archive.zip] | pack archive.zip');
}
if (require.main === module) { try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { validate };
