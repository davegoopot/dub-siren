'use strict';

// Task 3.1 -- red first: sim.js exposes no frequency API yet.
// Component values are SI base units (ohms, farads); results in Hz.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

test('reports ~0.7164 Hz for R1=1k, R2=100k, C=10uF (spec scenario)', () => {
  const sandbox = loadScripts(['sim.js']);
  assert.ok(sandbox.Sim, 'sim.js should expose a Sim global');
  const hz = sandbox.Sim.frequency(1000, 100000, 0.00001);
  assert.ok(Math.abs(hz - 0.7164) < 0.01, `expected ~0.7164 Hz, got ${hz}`);
});
