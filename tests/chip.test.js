'use strict';

// Task 4.4 -- red first: chip.js exposes no pin data yet.
// Strings are compared rather than arrays: arrays created inside the
// sandbox belong to another realm and fail strict deep equality.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

test('eight pins in datasheet order, each with a standard name and a plain-language label', () => {
  const sandbox = loadScripts(['chip.js']);
  assert.ok(sandbox.Chip, 'chip.js should expose a Chip global');
  const pins = sandbox.Chip.pins();
  assert.equal(pins.map((p) => p.number).join(','), '1,2,3,4,5,6,7,8', 'pin numbers');
  assert.equal(pins.map((p) => p.name).join(','), 'GND,TRIG,OUT,RESET,CTRL,THRES,DISCH,VCC', 'standard names');
  for (const p of pins) {
    assert.ok(typeof p.label === 'string' && p.label.length >= 5, `pin ${p.number} needs a plain-language label`);
    assert.notEqual(p.label, p.name, `pin ${p.number}: the label should not just repeat the name`);
  }
});

test('pins sit in datasheet order on the package: 1 to 4 up the left, 5 to 8 down the right', () => {
  const sandbox = loadScripts(['chip.js']);
  const place = (n) => sandbox.Chip.pinSide(n) + ':' + sandbox.Chip.pinRow(n);
  // DIP-8 with the notch at the top: pin 1 is bottom-left, pin 8 bottom-right
  assert.equal(place(1), 'left:3', 'pin 1 is at the bottom of the left side');
  assert.equal(place(4), 'left:0', 'pin 4 is at the top of the left side');
  assert.equal(place(5), 'right:0', 'pin 5 is at the top of the right side');
  assert.equal(place(8), 'right:3', 'pin 8 is at the bottom of the right side');
  const all = [1, 2, 3, 4, 5, 6, 7, 8].map(place);
  assert.equal(new Set(all).size, 8, 'each pin has its own place');
});

test('long labels wrap at word boundaries to fit beside the chip', () => {
  const sandbox = loadScripts(['chip.js']);
  const wrap = (text, max) => sandbox.Chip.wrap(text, max).join('|');
  assert.equal(wrap('Turns the output on below 1/3 Vcc', 18), 'Turns the output|on below 1/3 Vcc');
  assert.equal(wrap('0 V reference', 18), '0 V reference', 'a short label stays on one line');
  assert.equal(wrap('antidisestablishmentarianism', 5), 'antidisestablishmentarianism',
    'a single word longer than the limit is kept whole');
});

test('the chip view shows every pin number, name and label in place of its placeholder', () => {
  const sandbox = loadScripts(['chip.js']);
  const view = sandbox.document.getElementById('chip-view');
  view.textContent = 'Chip diagram renders here'; // the placeholder in index.html
  sandbox.Chip.mount(view);

  const texts = [];
  (function collect(node) {
    if (node.textContent) texts.push(node.textContent);
    (node.children || []).forEach(collect);
  })(view);

  assert.equal(texts.includes('Chip diagram renders here'), false, 'the placeholder is gone');
  for (const pin of sandbox.Chip.pins()) {
    assert.ok(texts.includes(String(pin.number)), `pin ${pin.number}: its number is shown`);
    assert.ok(texts.includes(pin.name), `pin ${pin.number}: its name ${pin.name} is shown`);
    for (const line of Array.from(sandbox.Chip.wrap(pin.label, 18))) {
      assert.ok(texts.includes(line), `pin ${pin.number}: label line "${line}" is shown`);
    }
  }
});

test('every pin has an explanation: a paragraph in plain language', () => {
  const sandbox = loadScripts(['chip.js']);
  const explanations = new Set();
  for (const pin of Array.from(sandbox.Chip.pins())) {
    const text = sandbox.Chip.explain(pin.number);
    assert.equal(typeof text, 'string', `pin ${pin.number}: explain should return text`);
    assert.ok(text.trim().length >= 120, `pin ${pin.number}: the explanation should be a paragraph, not a phrase`);
    assert.ok(/\.$/.test(text.trim()), `pin ${pin.number}: the explanation should end with a full stop`);
    explanations.add(text);
  }
  assert.equal(explanations.size, 8, 'each pin has its own explanation');
});

test("the control pin's explanation gives an example voltage and the levels that follow", () => {
  const sandbox = loadScripts(['chip.js']);
  const text = sandbox.Chip.explain(5);
  const supply = 9; // the page's default Vcc
  const control = 4.5; // the example voltage applied to the pin
  // Left unconnected, the levels are 2/3 and 1/3 of the supply. With a
  // voltage applied to the pin, the threshold is that voltage and the
  // trigger level is half of it.
  for (const level of [(2 * supply) / 3, supply / 3, control, control / 2]) {
    assert.ok(text.includes(String(level) + ' V'), `the explanation should mention ${level} V`);
  }
});

// The drawn group for one pin: its row in the chip diagram.
function pinRow(sandbox, number) {
  const drawing = sandbox.document.getElementById('chip-view').children[0];
  return drawing.children.filter((child) => child.dataset.pin === String(number))[0];
}

// The numbers of the pins currently marked as selected.
function markedPins(sandbox) {
  return [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => pinRow(sandbox, n).classList.contains('selected'));
}

test('choosing a pin marks only that pin; choosing another moves the mark, and choosing it again clears it', () => {
  const sandbox = loadScripts(['chip.js']);
  sandbox.Chip.mount(sandbox.document.getElementById('chip-view'));
  assert.deepEqual(markedPins(sandbox), [], 'no pin is marked when the chip is first drawn');
  pinRow(sandbox, 7).dispatch('click');
  assert.deepEqual(markedPins(sandbox), [7], 'the chosen pin is marked');
  pinRow(sandbox, 2).dispatch('click');
  assert.deepEqual(markedPins(sandbox), [2], 'choosing another pin moves the mark');
  pinRow(sandbox, 2).dispatch('click');
  assert.deepEqual(markedPins(sandbox), [], 'choosing the marked pin again clears the mark');
});

test('each change of selection is reported: the chosen pin, or no pin when the choice is cleared', () => {
  const sandbox = loadScripts(['chip.js']);
  const chip = sandbox.Chip.mount(sandbox.document.getElementById('chip-view'));
  const reported = [];
  chip.onSelect((number) => reported.push(number));
  pinRow(sandbox, 3).dispatch('click');
  pinRow(sandbox, 5).dispatch('click');
  pinRow(sandbox, 5).dispatch('click');
  assert.equal(reported.join(','), '3,5,', 'the last report says that no pin is selected');
});

// Task 7.1 -- red first: chip.js exposes no internals derivation yet.
// A 9 V supply keeps the numbers exact: the threshold is 6 V (2/3 Vcc) and
// the trigger level 3 V (1/3 Vcc).

test('the threshold comparator trips at and above 2/3 Vcc', () => {
  const sandbox = loadScripts(['chip.js']);
  const vcc = 9;
  assert.equal(sandbox.Chip.thresholdTripped(5.999, vcc), false, 'below 2/3 Vcc: not tripped');
  assert.equal(sandbox.Chip.thresholdTripped(6, vcc), true, 'at 2/3 Vcc: tripped -- the output flips low here');
  assert.equal(sandbox.Chip.thresholdTripped(6.001, vcc), true, 'above 2/3 Vcc: tripped');
  assert.equal(sandbox.Chip.thresholdTripped(0, vcc), false, 'low voltages never trip it');
});

test('the trigger comparator trips at and below 1/3 Vcc', () => {
  const sandbox = loadScripts(['chip.js']);
  const vcc = 9;
  assert.equal(sandbox.Chip.triggerTripped(3.001, vcc), false, 'above 1/3 Vcc: not tripped');
  assert.equal(sandbox.Chip.triggerTripped(3, vcc), true, 'at 1/3 Vcc: tripped -- the output flips high here');
  assert.equal(sandbox.Chip.triggerTripped(2.999, vcc), true, 'below 1/3 Vcc: tripped');
  assert.equal(sandbox.Chip.triggerTripped(9, vcc), false, 'high voltages never trip it');
});

test('the flip-flop follows the output arc and the transistor conducts exactly while it is low', () => {
  const sandbox = loadScripts(['chip.js']);
  const vcc = 9;
  const high = sandbox.Chip.internals(4.5, vcc, 1); // mid-band, output high
  assert.equal(high.ff, 1, 'the flip-flop is set while the output is high');
  assert.equal(high.discharge, false, 'the transistor is open while the output is high (charging)');
  const low = sandbox.Chip.internals(4.5, vcc, 0); // mid-band, output low
  assert.equal(low.ff, 0, 'the flip-flop is reset while the output is low');
  assert.equal(low.discharge, true, 'the transistor conducts while the output is low (discharging)');
});

test('the derivations agree with the sim across a full sampled period', () => {
  const sandbox = loadScripts(['sim.js', 'chip.js']);
  const vcc = 9, r1 = 1000, r2 = 100000, c = 1e-5;
  const sim = sandbox.Sim.create({ r1, r2, c, vcc });
  const period = Math.log(2) * (r1 + 2 * r2) * c;
  for (let i = 0; i <= 240; i++) {
    const t = (i * period) / 240;
    const s = sim.state(t);
    const n = sandbox.Chip.internals(s.vc, vcc, s.out);
    assert.equal(n.ff, s.out, `at t=${t}: the flip-flop follows the output arc`);
    assert.equal(n.discharge, s.out === 0, `at t=${t}: the transistor conducts exactly during discharge`);
    if (n.threshold) {
      assert.equal(s.out, 0, `at t=${t}: a tripped threshold means the output has flipped low`);
      assert.equal(n.trigger, false, `at t=${t}: the two comparators never trip together`);
    }
    if (n.trigger) {
      assert.equal(s.out, 1, `at t=${t}: a tripped trigger means the output has flipped high`);
    }
  }
});

test("Enter or Space on a pin's row chooses it; other keys do nothing", () => {
  const sandbox = loadScripts(['chip.js']);
  const chip = sandbox.Chip.mount(sandbox.document.getElementById('chip-view'));
  const reported = [];
  chip.onSelect((number) => reported.push(number));
  pinRow(sandbox, 8).dispatch('keydown', { key: 'Enter' });
  pinRow(sandbox, 1).dispatch('keydown', { key: ' ' });
  pinRow(sandbox, 4).dispatch('keydown', { key: 'a' });
  assert.deepEqual(markedPins(sandbox), [1], 'Enter and Space choose pins; another key does not');
  assert.equal(reported.join(','), '8,1', 'two changes are reported; the ignored key reports nothing');
});
