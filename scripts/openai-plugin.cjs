'use strict';

// The archive uses uncompressed ZIP entries and fixed timestamps for reproducible bytes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { parseVersion } = require('./release-gate.cjs');

const files = ['plugin.json', 'mcp.json', 'assets/icon.png', 'skills/lounge-occupancy/SKILL.md'];
const schema = 'https://agent-plugins.org/schemas/1.0.0/';
function keys(value, expected, optional = []) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Expected an object');
  for (const key of expected) assert.ok(Object.hasOwn(value, key), `Missing field: ${key}`);
  for (const key of Object.keys(value)) assert.ok(expected.includes(key) || optional.includes(key), `Unexpected field: ${key}`);
}
function nonempty(value, max = Infinity) {
  assert.ok(typeof value === 'string' && value.trim() && value.length <= max, 'Invalid text field');
  assert.doesNotMatch(value, /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk|ghp|github_pat)_[A-Za-z0-9_-]{16,}|(?:password|api[_-]?key|token|secret)\s*[:=])/i, 'Possible credential in package');
}
function httpsUrl(value) {
  nonempty(value, 1024);
  const parsed = new URL(value);
  assert.equal(parsed.protocol, 'https:');
  assert.ok(!parsed.username && !parsed.password, 'URL must not contain credentials');
}
function regularTree(dir, prefix = '') {
  const found = [];
  for (const entry of fs.readdirSync(path.join(dir, prefix), { withFileTypes: true })) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    assert.ok(!entry.isSymbolicLink(), `Symlink not allowed: ${name}`);
    if (entry.isDirectory()) found.push(...regularTree(dir, name));
    else { assert.ok(entry.isFile(), `Not a regular file: ${name}`); found.push(name); }
  }
  return found;
}
function validateReview(review, publication) {
  keys(review, ['test_cases'], ['commerce', 'commerce_description', 'demo_recording_url']);
  if (review.commerce !== undefined) assert.equal(typeof review.commerce, 'boolean');
  if (review.commerce_description !== undefined) nonempty(review.commerce_description);
  if (review.demo_recording_url !== undefined) httpsUrl(review.demo_recording_url);

  keys(review.test_cases, ['positive', 'negative']);
  const { positive, negative } = review.test_cases;
  assert.ok(Array.isArray(positive) && positive.length === 5, 'Expected exactly five positive review cases');
  assert.ok(Array.isArray(negative) && negative.length === 3, 'Expected exactly three negative review cases');
  for (const testCase of positive) {
    keys(testCase, ['description', 'prompt', 'tools_triggered', 'expected_behavior']);
    nonempty(testCase.description, 4000);
    for (const field of ['prompt', 'tools_triggered', 'expected_behavior']) nonempty(testCase[field]);
  }
  for (const testCase of negative) {
    keys(testCase, ['description', 'prompt']);
    nonempty(testCase.description);
    nonempty(testCase.prompt);
  }
  assert.equal(new Set([...positive, ...negative].map(testCase => testCase.prompt.trim())).size, 8, 'Review prompts must be distinct');

  keys(publication, ['release_notes']);
  nonempty(publication.release_notes);
}
function validate(root) {
  const dir = path.join(root, 'openai');
  assert.deepEqual(regularTree(dir).sort(), [...files].sort(), 'Unexpected package contents');
  const read = name => fs.readFileSync(path.join(dir, name));
  const plugin = JSON.parse(read('plugin.json'));
  const mcp = JSON.parse(read('mcp.json'));
  keys(plugin, ['$schema', 'name', 'version', 'description', 'author', 'extensions'], ['homepage', 'repository', 'keywords']);
  assert.equal(plugin.$schema, `${schema}plugin.schema.json`);
  assert.equal(plugin.name, 'loungebird');
  parseVersion(plugin.version);
  nonempty(plugin.description, 4000);
  keys(plugin.author, ['name'], ['url']);
  nonempty(plugin.author.name, 80);
  for (const url of [plugin.author.url, plugin.homepage, plugin.repository]) {
    if (url !== undefined) httpsUrl(url);
  }
  if (plugin.keywords !== undefined) {
    assert.ok(Array.isArray(plugin.keywords) && plugin.keywords.length <= 25);
    plugin.keywords.forEach(x => nonempty(x, 120));
  }
  keys(plugin.extensions, ['com.openai']);
  const openai = plugin.extensions['com.openai'];
  keys(openai, ['interface', 'review', 'publication']);
  validateReview(openai.review, openai.publication);
  const ui = openai.interface;
  keys(ui, ['displayName', 'shortDescription', 'longDescription', 'developerName', 'category', 'capabilities', 'websiteURL', 'supportURL', 'privacyPolicyURL', 'termsOfServiceURL', 'defaultPrompt', 'composerIcon', 'logo']);
  nonempty(ui.displayName, 30); nonempty(ui.shortDescription, 30); nonempty(ui.longDescription, 4000); nonempty(ui.developerName, 80);
  nonempty(ui.category, 120);
  assert.deepEqual(ui.capabilities, ['Read']);
  for (const url of [ui.websiteURL, ui.supportURL, ui.privacyPolicyURL, ui.termsOfServiceURL]) httpsUrl(url);
  assert.ok(Array.isArray(ui.defaultPrompt) && ui.defaultPrompt.length >= 1 && ui.defaultPrompt.length <= 3);
  ui.defaultPrompt.forEach(x => nonempty(x, 128));
  assert.equal(new Set(ui.defaultPrompt).size, ui.defaultPrompt.length);
  assert.equal(ui.logo, './assets/icon.png'); assert.equal(ui.composerIcon, './assets/icon.png');
  execFileSync('python3', [path.join(__dirname, 'openai-plugin-zip.py'), 'icon', path.join(dir, 'assets/icon.png')]);
  const skill = read('skills/lounge-occupancy/SKILL.md').toString('utf8');
  const frontmatter = skill.match(/^---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n\n\S/);
  assert.ok(frontmatter, 'Invalid skill frontmatter');
  assert.equal(JSON.parse(frontmatter[1]), 'lounge-occupancy');
  nonempty(JSON.parse(frontmatter[2]), 1024);
  nonempty(skill, 10000);
  keys(mcp, ['$schema', 'mcpServers']); assert.equal(mcp.$schema, `${schema}mcp.schema.json`);
  keys(mcp.mcpServers, ['loungebird']);
  // OpenAI requires this extension even though the published portable MCP schema currently omits it.
  assert.deepEqual(mcp.mcpServers.loungebird, { type: 'streamable-http', url: 'https://mcp.loungebird.app/mcp', extensions: { 'com.openai': { auth: { type: 'none' } } } });
  return files.map(name => ({ name, data: read(name) }));
}
function main() {
  const [command, arg] = process.argv.slice(2), root = process.cwd();
  validate(root);
  const zipTool = path.join(__dirname, 'openai-plugin-zip.py');
  if (command === 'check') {
    if (arg) execFileSync('python3', [zipTool, 'check', path.join(root, 'openai'), arg]);
    console.log('OpenAI plugin validated');
  } else if (command === 'pack' && arg) {
    execFileSync('python3', [zipTool, 'pack', path.join(root, 'openai'), arg]);
    execFileSync('python3', [zipTool, 'check', path.join(root, 'openai'), arg]);
    console.log(`Created ${arg}`);
  } else throw new Error('Usage: node scripts/openai-plugin.cjs check [archive.zip] | pack archive.zip');
}
if (require.main === module) { try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { validate, regularTree, keys, nonempty, httpsUrl };
