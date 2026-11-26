'use strict';

// Placeholder test proving the harness works: it loads a tiny fixture
// classic script into the browser-like sandbox and sees the globals it set.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

test('loadScripts evaluates classic scripts into a browser-like sandbox', () => {
  const sandbox = loadScripts(['tests/fixtures/greeter.js']);
  assert.equal(sandbox.GREETING, 'hello from a classic script');
  assert.equal(sandbox.WINDOW_GREETING, 'set via window');
});
