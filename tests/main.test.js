'use strict';

// Task 3.7 -- pure helpers in main.js driven red-first, one behavior per
// cycle. The DOM wiring itself is manual verification (design: main.js
// stays under manual end-to-end coverage).

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

test('toSI maps slider units (kOhm, uF, V) to SI base units', () => {
  const sandbox = loadScripts(['sim.js', 'main.js']);
  const si = sandbox.Main.toSI({ r1k: 1, r2k: 100, cuf: 10, vcc: 9 });
  assert.equal(si.r1, 1000, 'R1: kOhm -> Ohm');
  assert.equal(si.r2, 100000, 'R2: kOhm -> Ohm');
  assert.ok(Math.abs(si.c - 1e-5) < 1e-12, `C: uF -> F, got ${si.c}`);
  const si2 = sandbox.Main.toSI({ r1k: 47, r2k: 4.7, cuf: 0.001, vcc: 4.5 });
  assert.equal(si2.r1, 47000);
  assert.ok(Math.abs(si2.c - 1e-9) < 1e-15, `C: 0.001 uF is 1 nF, got ${si2.c}`);
  assert.equal(si2.vcc, 4.5);
});

test('formatFrequency shows the true value in honest engineering units', () => {
  const sandbox = loadScripts(['sim.js', 'main.js']);
  assert.equal(sandbox.Main.formatFrequency(0.716417), '0.716 Hz', 'fractional Hz');
  assert.equal(sandbox.Main.formatFrequency(144), '144 Hz', 'plain Hz');
  assert.equal(sandbox.Main.formatFrequency(1234.5), '1.23 kHz', 'kHz');
  assert.equal(sandbox.Main.formatFrequency(7.164e6), '7.16 MHz', 'MHz');
});

test('formatDuty shows one decimal as a percentage', () => {
  const sandbox = loadScripts(['sim.js', 'main.js']);
  assert.equal(sandbox.Main.formatDuty(101 / 201), '50.2%', 'the spec scenario duty');
  assert.equal(sandbox.Main.formatDuty(1), '100.0%', 'R2 -> 0 edge');
});
