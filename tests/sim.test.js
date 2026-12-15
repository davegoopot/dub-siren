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

test('charging from Vcc/3 reaches 2/3 Vcc at t = ln(2)*(R1+R2)C', () => {
  const sandbox = loadScripts(['sim.js']);
  const vcc = 9, r1 = 1000, r2 = 100000, c = 0.00001;
  const t = Math.log(2) * (r1 + r2) * c;
  const atStart = sandbox.Sim.vcCharging(0, vcc, r1, r2, c);
  const atCross = sandbox.Sim.vcCharging(t, vcc, r1, r2, c);
  assert.ok(Math.abs(atStart - vcc / 3) < 1e-9, `charging should start at Vcc/3, got ${atStart}`);
  assert.ok(Math.abs(atCross - (2 * vcc) / 3) < 1e-9, `expected 2/3 Vcc at t=${t}, got ${atCross}`);
});

test('discharging from 2/3 Vcc reaches Vcc/3 at t = ln(2)*R2*C', () => {
  const sandbox = loadScripts(['sim.js']);
  const vcc = 9, r2 = 100000, c = 0.00001;
  const t = Math.log(2) * r2 * c;
  const atStart = sandbox.Sim.vcDischarging(0, vcc, r2, c);
  const atCross = sandbox.Sim.vcDischarging(t, vcc, r2, c);
  assert.ok(Math.abs(atStart - (2 * vcc) / 3) < 1e-9, `discharging should start at 2/3 Vcc, got ${atStart}`);
  assert.ok(Math.abs(atCross - vcc / 3) < 1e-9, `expected Vcc/3 at t=${t}, got ${atCross}`);
});

test('full sampled period: high for ln(2)(R1+R2)C then low for ln(2)R2C, cap bounded', () => {
  const sandbox = loadScripts(['sim.js']);
  const r1 = 1000, r2 = 100000, c = 0.00001, vcc = 9;
  const sim = sandbox.Sim.create({ r1, r2, c, vcc });
  const tHigh = Math.log(2) * (r1 + r2) * c;
  const tLow = Math.log(2) * r2 * c;
  const period = tHigh + tLow;
  const samples = 240;
  for (let i = 0; i < samples; i++) {
    const t = (i * period) / samples;
    const s = sim.state(t);
    assert.ok(s.vc >= vcc / 3 - 1e-9 && s.vc <= (2 * vcc) / 3 + 1e-9, `vc out of bounds at t=${t}: ${s.vc}`);
    if (t < tHigh) assert.equal(s.out, 1, `out should be high at t=${t} (tHigh=${tHigh})`);
    else assert.equal(s.out, 0, `out should be low at t=${t} (period=${period})`);
  }
});

test('mid-cycle parameter change re-phases proportionally, not a reset', () => {
  const sandbox = loadScripts(['sim.js']);
  const r1 = 1000, r2 = 100000, c = 0.00001, vcc = 9;
  const sim = sandbox.Sim.create({ r1, r2, c, vcc });
  const tHigh = Math.log(2) * (r1 + r2) * c;
  const t = 0.4 * tHigh; // 40% into the charge phase

  const before = sim.state(t);
  assert.equal(before.out, 1);

  sim.set({ r2: 200000 }); // halves the frequency mid-cycle

  const after = sim.state(t); // same sim time
  assert.equal(after.out, 1, 'output state must not reset on parameter change');
  assert.ok(Math.abs(after.vc - before.vc) < 1e-9,
    `cap must be continuous across the change: ${before.vc} -> ${after.vc}`);

  // remaining charge time is (1 - 0.4) of the NEW charge duration
  const newHigh = Math.log(2) * (r1 + 200000) * c;
  assert.equal(sim.state(t + 0.6 * newHigh - 1e-9).out, 1, 'still high just before the re-phased crossing');
  assert.equal(sim.state(t + 0.6 * newHigh + 1e-6).out, 0, 'flips at the re-phased crossing');
});

test('state(t) for t < 0 returns the initial state (bounded, no explosion)', () => {  const sandbox = loadScripts(['sim.js']);
  const vcc = 9;
  const sim = sandbox.Sim.create({ r1: 1000, r2: 100000, c: 1e-5, vcc });
  // The scope draws a window that can start before sim time zero (slow
  // oscillations, first frames). The past must not blow up the exponential.
  for (const t of [-0.001, -1, -5.55, -1000]) {
    const s = sim.state(t);
    assert.ok(Number.isFinite(s.vc), `vc must be finite at t=${t}, got ${s.vc}`);
    assert.ok(s.vc >= vcc / 3 - 1e-9 && s.vc <= (2 * vcc) / 3 + 1e-9, `vc must stay bounded at t=${t}, got ${s.vc}`);
    assert.equal(s.out, 1, `output must be the initial (high) state at t=${t}`);
  }
});

test('querying the past does not corrupt the machine (scope draws a window)', () => {
  const sandbox = loadScripts(['sim.js']);
  const vcc = 9;
  const sim = sandbox.Sim.create({ r1: 1000, r2: 100000, c: 1e-5, vcc });
  // Advance to "now" like the render loop does, then ask about earlier
  // times in the window -- every answer must be in band and finite.
  let now = 0;
  for (let i = 0; i < 403; i++) { now += 16 / 1000; sim.state(now); }
  const windowS = 5.5833;
  for (let i = 0; i <= 600; i++) {
    const t = now - windowS + (i / 600) * windowS;
    const s = sim.state(t);
    assert.ok(Number.isFinite(s.vc) && s.vc >= vcc / 3 - 1e-9 && s.vc <= (2 * vcc) / 3 + 1e-9,
      `out of band at t=${t.toFixed(4)}: vc=${s.vc}`);
  }
  // And the cursor must still be usable afterwards: the next "now" is consistent.
  const next = sim.state(now + 16 / 1000);
  assert.ok(Number.isFinite(next.vc) && next.vc >= vcc / 3 - 1e-9 && next.vc <= (2 * vcc) / 3 + 1e-9,
    `cursor broken after past queries: vc=${next.vc}`);
});

test('degenerate-but-legal values stay finite, bounded, and NaN-free', () => {  const sandbox = loadScripts(['sim.js']);
  const vcc = 9;

  // R2 -> 0: readouts finite, duty 1, machine terminates, vc bounded
  assert.ok(Number.isFinite(sandbox.Sim.frequency(1000, 0, 1e-5)), 'frequency must be finite at R2=0');
  assert.equal(sandbox.Sim.duty(1000, 0), 1, 'duty must be 1 at R2=0');
  const s0 = sandbox.Sim.create({ r1: 1000, r2: 0, c: 1e-5, vcc });
  const st0 = s0.state(1.5); // spans ~216 periods; must not hang
  assert.ok(Number.isFinite(st0.vc) && st0.vc >= vcc / 3 - 1e-9 && st0.vc <= (2 * vcc) / 3 + 1e-9,
    `vc bounded at R2=0: ${st0.vc}`);
  assert.equal(st0.out, 1, 'output effectively always high when R2=0');

  // R1 -> 0: charge and discharge share R2, duty 0.5
  assert.ok(Number.isFinite(sandbox.Sim.frequency(0, 100000, 1e-5)), 'frequency must be finite at R1=0');
  assert.ok(Math.abs(sandbox.Sim.duty(0, 100000) - 0.5) < 1e-9, 'duty must be 0.5 at R1=0');
  const s1 = sandbox.Sim.create({ r1: 0, r2: 100000, c: 1e-5, vcc });
  const period1 = Math.log(2) * (0 + 2 * 100000) * 1e-5;
  for (let i = 0; i <= 100; i++) {
    const s = s1.state((i * period1) / 100);
    assert.ok(Number.isFinite(s.vc) && s.vc >= vcc / 3 - 1e-9 && s.vc <= (2 * vcc) / 3 + 1e-9,
      `vc bounded at R1=0, sample ${i}: ${s.vc}`);
  }

  // extreme C: 1 pF (multi-MHz) and 1 F (very slow) both stay finite
  for (const c of [1e-12, 1]) {
    assert.ok(Number.isFinite(sandbox.Sim.frequency(1000, 100000, c)), `frequency must be finite at C=${c}`);
    const s = sandbox.Sim.create({ r1: 1000, r2: 100000, c, vcc });
    const period = Math.log(2) * (1000 + 2 * 100000) * c;
    const st = s.state(3 * period); // a few crossings, cheap either way
    assert.ok(Number.isFinite(st.vc) && st.vc >= vcc / 3 - 1e-9 && st.vc <= (2 * vcc) / 3 + 1e-9,
      `vc bounded at C=${c}: ${st.vc}`);
  }
});
