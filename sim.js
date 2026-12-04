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

// Phase machine: tracks the current sub-cycle (charging = output high,
// discharging = output low). Threshold crossings are consumed by carrying
// leftover time into the next sub-cycle, so any sampling rate sees the
// same analytic waveform with no drift.
Sim.create = function (params) {
  const p = { r1: params.r1, r2: params.r2, c: params.c, vcc: params.vcc };
  let phaseStart = 0; // sim time at which the current sub-cycle began
  let out = 1;        // starts charging (cap at Vcc/3, output high)
  let tNow = 0;       // last sim time sampled

  // Durations of the two sub-cycles, each ln(2) time constants long.
  function chargeTime() { return Math.log(2) * (p.r1 + p.r2) * p.c; }
  function dischargeTime() { return Math.log(2) * p.r2 * p.c; }

  function dur() {
    return out ? chargeTime() : dischargeTime();
  }

  // Pure: which sub-cycle contains time t, counted from the cursor.
  // Returns that sub-cycle's start time and whether its output is high.
  // Does not touch the cursor. Searches forward from the cursor, or
  // backwards when t lies in the past (the scope draws earlier times).
  function locate(t) {
    let start = phaseStart;
    let high = out;
    if (t < phaseStart) {
      // walk back through earlier sub-cycles
      while (t < start) {
        high = !high;
        start -= high ? chargeTime() : dischargeTime();
      }
      return { start, high };
    }
    while (t - start >= (high ? chargeTime() : dischargeTime())) {
      start += high ? chargeTime() : dischargeTime();
      high = !high;
    }
    return { start, high };
  }

  // Advance the cursor to time t (never backwards).
  function advance(t) {
    while (t - phaseStart >= dur()) {
      phaseStart += dur();
      out = out ? 0 : 1;
    }
    tNow = t;
  }

  function state(t) {
    if (t < 0) return { t, out: 1, vc: p.vcc / 3 }; // before start: initial state
    if (t >= tNow) advance(t);
    // A query for the past is answered from the phase timing without
    // moving the cursor, so drawing a window cannot corrupt the machine.
    const { start, high } = locate(t);
    const dt = t - start;
    const vc = high ? Sim.vcCharging(dt, p.vcc, p.r1, p.r2, p.c)
                    : Sim.vcDischarging(dt, p.vcc, p.r2, p.c);
    return { t, out: high ? 1 : 0, vc };
  }

  // Re-phase proportionally on a parameter change: keep the position
  // fraction within the current sub-cycle. Because each sub-cycle spans
  // exactly ln(2) time constants, the same fraction maps to the same cap
  // voltage, so vc and the output stay continuous while future crossings
  // use the new timing.
  function set(changed) {
    const frac = (tNow - phaseStart) / dur();
    Object.assign(p, changed);
    phaseStart = tNow - frac * dur();
  }

  return { state, set };
};
