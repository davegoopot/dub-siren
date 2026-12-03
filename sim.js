'use strict';

// 555 astable simulation. Each API appears here only when a failing test
// in tests/sim.test.js drives it (red-green-refactor, one behavior per cycle).
// Component values are SI base units: ohms, farads, volts, seconds.

var Sim = {};

// Oscillation frequency in Hz: f = 1.44 / ((R1 + 2*R2) * C)
Sim.frequency = function (r1, r2, c) {
  return 1.44 / ((r1 + 2 * r2) * c);
};

// Duty cycle (high time / period): D = (R1 + R2) / (R1 + 2*R2), independent of C
Sim.duty = function (r1, r2) {
  return (r1 + r2) / (r1 + 2 * r2);
};

// Capacitor voltage while charging through R1+R2 from Vcc/3 toward Vcc:
// Vc(t) = Vcc - (Vcc - Vcc/3) * e^(-t / ((R1+R2)*C))
Sim.vcCharging = function (t, vcc, r1, r2, c) {
  return vcc - (vcc - vcc / 3) * Math.exp(-t / ((r1 + r2) * c));
};

// Capacitor voltage while discharging through R2 from 2/3 Vcc toward 0:
// Vc(t) = (2/3 Vcc) * e^(-t / (R2*C))
Sim.vcDischarging = function (t, vcc, r2, c) {
  return ((2 * vcc) / 3) * Math.exp(-t / (r2 * c));
};
