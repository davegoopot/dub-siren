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
