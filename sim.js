'use strict';

// 555 astable simulation. Each API appears here only when a failing test
// in tests/sim.test.js drives it (red-green-refactor, one behavior per cycle).
// Component values are SI base units: ohms, farads, volts, seconds.

var Sim = {};

// Oscillation frequency in Hz: f = 1.44 / ((R1 + 2*R2) * C)
Sim.frequency = function (r1, r2, c) {
  return 1.44 / ((r1 + 2 * r2) * c);
};
