'use strict';

// Task 3.7 -- pure helpers in main.js driven red-first, one behavior per
// cycle. The DOM wiring itself is manual verification (design: main.js
// stays under manual end-to-end coverage).

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

// Loads the page's scripts in the same order as index.html, so main.js
// has every module it wires together.
function loadPage() {
  return loadScripts(['sim.js', 'scope.js', 'chip.js', 'circuit.js', 'audio.js', 'main.js']);
}

test('toSI maps slider units (kOhm, uF, V) to SI base units', () => {
  const sandbox = loadPage();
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
  const sandbox = loadPage();
  assert.equal(sandbox.Main.formatFrequency(0.716417), '0.716 Hz', 'fractional Hz');
  assert.equal(sandbox.Main.formatFrequency(144), '144 Hz', 'plain Hz');
  assert.equal(sandbox.Main.formatFrequency(1234.5), '1.23 kHz', 'kHz');
  assert.equal(sandbox.Main.formatFrequency(7.164e6), '7.16 MHz', 'MHz');
});

// Task 9.3 -- red first: main.js has no logarithmic slider mapping yet.
test('slider positions map logarithmically onto R1, R2 and C, snapped to two significant figures', () => {
  const sandbox = loadPage();
  const sv = (p) => sandbox.Main.sliderValues(p);
  // The page defaults: positions 0, 740.8 and 800 give the spec scenario
  const d = sv({ r1: '0', r2: '740.8', cap: '800', vcc: '9' });
  assert.equal(d.r1k, 1, 'R1 at position 0 is 1 kΩ');
  assert.equal(d.r2k, 100, 'R2 position 740.8 is 100 kΩ');
  assert.equal(d.cuf, 10, 'C at position 800 is 10 µF');
  assert.equal(d.vcc, 9, 'Vcc stays linear');
  // The ends of each range: equal travel covers equal ratios
  const ends = sv({ r1: '1000', r2: '1000', cap: '0', vcc: '3' });
  assert.equal(ends.r1k, 100, 'R1 tops out at 100 kΩ');
  assert.equal(ends.r2k, 500, 'R2 tops out at 500 kΩ');
  assert.equal(ends.cuf, 0.001, 'C bottoms out at 0.001 µF');
  assert.equal(ends.vcc, 3, 'Vcc is the raw slider value');
  // Two significant figures: the readout is exactly what is simulated
  assert.equal(sv({ r2: '100' }).r2k, 1.9, '500^(0.1) kΩ snaps to 1.9');
  assert.equal(sv({ cap: '500' }).cuf, 0.32, 'the C mid-position snaps to 0.32');
});

test('formatDuty shows one decimal as a percentage', () => {
  const sandbox = loadPage();
  assert.equal(sandbox.Main.formatDuty(101 / 201), '50.2%', 'the spec scenario duty');
  assert.equal(sandbox.Main.formatDuty(1), '100.0%', 'R2 -> 0 edge');
});

// Drives the page's render loop by hand: pops queued animation frames and
// runs them with a controlled clock.
function stepFrames(sandbox, clock, frames, msPerFrame) {
  const draws = [];
  const realDraw = sandbox.Scope.draw;
  sandbox.Scope.draw = (ctx, sim, now, opts) => { draws.push({ now, opts }); };
  for (let i = 0; i < frames; i++) {
    clock.ms += msPerFrame;
    const cb = sandbox.__raf.shift();
    assert.ok(cb, 'a frame callback should be queued');
    cb(clock.ms);
  }
  sandbox.Scope.draw = realDraw;
  return draws;
}

test('render loop advances sim time with the clock', () => {
  const clock = { ms: 0 };
  const sandbox = loadPage();
  sandbox.performance.now = () => clock.ms;
  // main.js sampled the clock once at load; resync so the first step is clean
  clock.ms = 0;
  // The first frame initialises the loop's clock reference (dt = 0), so
  // three frames advance sim time by two frames' worth.
  const draws = stepFrames(sandbox, clock, 3, 1000 / 60); // three 60 fps frames
  assert.equal(draws.length, 3);
  assert.ok(Math.abs(draws[2].now - 2 * (1000 / 60) / 1000) < 1e-9, `sim time after 3 frames: ${draws[2].now}`);
});

test('render loop caps the sim step after a long pause', () => {
  const clock = { ms: 0 };
  const sandbox = loadPage();
  sandbox.performance.now = () => clock.ms;
  clock.ms = 0;
  const draws = stepFrames(sandbox, clock, 1, 60000); // a minute of throttling
  assert.ok(draws[0].now <= 0.1 + 1e-9, `capped step, got ${draws[0].now}s`);
});

test('scope window tracks the sliders', () => {
  const clock = { ms: 0 };
  const sandbox = loadPage();
  sandbox.performance.now = () => clock.ms;
  clock.ms = 0;
  // Default sliders are 1k/100k/10uF: 0.7164 Hz, so 4 periods is ~5.58 s
  const [draw] = stepFrames(sandbox, clock, 1, 16);
  assert.ok(Math.abs(draw.opts.windowS - 4 / 0.7164) < 0.01, `default window: ${draw.opts.windowS}`);
  assert.equal(draw.opts.vcc, 9, 'default Vcc');
});

test('LED is lit while the output is high', () => {
  const clock = { ms: 0 };
  const sandbox = loadPage();
  sandbox.performance.now = () => clock.ms;
  clock.ms = 0;
  // Default sliders: the output stays high for the first 0.70 s of each period
  stepFrames(sandbox, clock, 20, 16); // 0.30 s of sim time
  const led = sandbox.document.getElementById('led');
  assert.ok(led.classList.contains('lit'), 'LED should be lit while the output is high');
});

test('LED is unlit while the output is low', () => {
  const clock = { ms: 0 };
  const sandbox = loadPage();
  sandbox.performance.now = () => clock.ms;
  clock.ms = 0;
  // The output is low from 0.70 s to 1.39 s of the default period
  stepFrames(sandbox, clock, 70, 16); // 1.10 s of sim time
  const led = sandbox.document.getElementById('led');
  assert.ok(!led.classList.contains('lit'), 'LED should be unlit while the output is low');
});

// The drawn row for one pin of the chip diagram.
function pinRow(sandbox, number) {
  const drawing = sandbox.document.getElementById('chip-view').children[0];
  return drawing.children.filter((child) => child.dataset.pin === String(number))[0];
}

test('choosing a pin shows a balloon headed with its number and name, holding its explanation', () => {
  const sandbox = loadPage();
  const balloon = sandbox.document.getElementById('pin-balloon');
  const title = sandbox.document.getElementById('pin-balloon-title');
  const text = sandbox.document.getElementById('pin-balloon-text');
  assert.equal(balloon.hidden, true, 'no balloon is shown when the page loads');

  pinRow(sandbox, 2).dispatch('click');
  assert.equal(balloon.hidden, false, 'choosing a pin shows the balloon');
  assert.equal(title.textContent, 'Pin 2 (TRIG)');
  assert.equal(text.textContent, sandbox.Chip.explain(2));

  pinRow(sandbox, 6).dispatch('click');
  assert.equal(title.textContent, 'Pin 6 (THRES)', 'choosing another pin switches the balloon');

  pinRow(sandbox, 6).dispatch('click');
  assert.equal(balloon.hidden, true, 'choosing the same pin again hides the balloon');
});
