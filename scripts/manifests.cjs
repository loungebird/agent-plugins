'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parseVersion, increasing } = require('./release-gate.cjs');

function inventory(root = process.cwd()) {
  const files = ['openai/plugin.json', 'claude/.claude-plugin/plugin.json'].map(file => path.join(root, file));
  return files.map(file => {
    const text = fs.readFileSync(file, 'utf8');
    const data = JSON.parse(text);
    parseVersion(data.version);
    return { file, text, data };
  });
}
function bump(version, root = process.cwd()) {
  parseVersion(version);
  const entries = inventory(root);
  for (const { data } of entries) {
    if (!increasing(data.version, version)) throw new Error('Version must increase for every manifest');
  }
  for (const { file, data } of entries) {
    data.version = version;
    fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  }
  return entries.map(({ file }) => file);
}
if (require.main === module) {
  try {
    if (process.argv[2] !== 'bump' || process.argv.length !== 4) throw new Error('Usage: node scripts/manifests.cjs bump X.Y.Z');
    for (const file of bump(process.argv[3])) console.log(path.relative(process.cwd(), file));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { inventory, bump };
