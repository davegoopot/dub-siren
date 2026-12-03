'use strict';

// Task 4.1 -- red first: scope.js exposes no window-scaling API yet.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

test('window spans a fixed few periods of the current frequency', () => {
  const sandbox = loadScripts(['scope.js']);
  assert.ok(sandbox.Scope, 'scope.js should expose a Scope global');
  const w = sandbox.Scope.windowSeconds(1.44, 4); // 4 periods at 1.44 Hz
  assert.ok(Math.abs(w - 4 / 1.44) < 1e-9, `expected ${4 / 1.44}s, got ${w}`);
});

test('window adapts when frequency changes', () => {
  const sandbox = loadScripts(['scope.js']);
  assert.ok(sandbox.Scope.windowSeconds(100, 4) < sandbox.Scope.windowSeconds(10, 4),
    'higher frequency must shrink the window');
  assert.ok(Math.abs(sandbox.Scope.windowSeconds(10, 4) - 0.4) < 1e-9, '4 periods at 10 Hz = 0.4 s');
  assert.ok(Math.abs(sandbox.Scope.windowSeconds(0.1, 4) - 40) < 1e-9, '4 periods at 0.1 Hz = 40 s');
});

test('window stays finite at degenerate frequencies', () => {
  const sandbox = loadScripts(['scope.js']);
  assert.ok(Number.isFinite(sandbox.Scope.windowSeconds(0, 4)), 'must be finite at f=0');
  assert.ok(Number.isFinite(sandbox.Scope.windowSeconds(Infinity, 4)), 'must be finite at f=Infinity');
});
