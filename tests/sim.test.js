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

test('duty D = (R1+R2)/(R1+2R2) across R/C pairs', () => {
  const sandbox = loadScripts(['sim.js']);
  // duty is C-independent: D = (R1+R2)/(R1+2R2)
  const cases = [
    { r1: 1000, r2: 100000, duty: 101 / 201 },     // spec scenario (~0.50)
    { r1: 10000, r2: 10000, duty: 20 / 30 },       // 0.6667
    { r1: 47000, r2: 4700, duty: 51700 / 56400 },  // 0.9167
    { r1: 100000, r2: 1000, duty: 101 / 102 },     // 0.9902
  ];
  for (const { r1, r2, duty } of cases) {
    const d = sandbox.Sim.duty(r1, r2);
    assert.ok(Math.abs(d - duty) < 1e-9, `R1=${r1} R2=${r2}: expected duty ${duty}, got ${d}`);
  }
});
