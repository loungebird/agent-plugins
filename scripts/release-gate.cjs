'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');

const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
function parseVersion(value) {
  if (!semver.test(value)) throw new Error('Expected a bare X.Y.Z version without leading zeroes');
  return value.split('.').map(BigInt);
}
function increasing(current, next) {
  const a = parseVersion(current), b = parseVersion(next);
  for (let i = 0; i < 3; i++) {
    if (b[i] !== a[i]) return b[i] > a[i];
  }
  return false;
}
function validateRelease({ ref, version, commit, mainContains, remoteCommit }) {
  if (!ref.startsWith('refs/tags/')) return false;
  const tag = ref.slice('refs/tags/'.length);
  parseVersion(tag);
  if (tag !== version) throw new Error('Tag does not match package version');
  if (!mainContains) throw new Error('Tagged commit is not on main');
  if (!commit || commit !== remoteCommit) throw new Error('Remote tag no longer points to the checked-out commit');
  return true;
}
function git(...args) { return execFileSync('git', args, { encoding: 'utf8' }).trim(); }
function main() {
  const ref = process.env.GITHUB_REF || '';
  if (!ref.startsWith('refs/tags/')) {
    if (process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || ref !== 'refs/heads/main') throw new Error('Branch validation requires a manual dispatch on main');
    require('./manifests.cjs').inventory();
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'release=false\n');
    return;
  }
  const tag = ref.slice('refs/tags/'.length);
  parseVersion(tag);
  const commit = git('rev-parse', 'HEAD^{commit}');
  let mainContains = true;
  try { git('merge-base', '--is-ancestor', commit, 'origin/main'); } catch { mainContains = false; }
  const lines = git('ls-remote', '--tags', 'origin', ref, `${ref}^{}`).split('\n').filter(Boolean).map(line => line.split(/\s+/));
  const remoteCommit = (lines.find(line => line[1] === `${ref}^{}`) || lines.find(line => line[1] === ref) || [])[0];
  const { inventory } = require('./manifests.cjs');
  for (const { data } of inventory()) validateRelease({ ref, version: data.version, commit, mainContains, remoteCommit });
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'release=true\n');
}
module.exports = { parseVersion, increasing, validateRelease };
if (require.main === module) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
