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
