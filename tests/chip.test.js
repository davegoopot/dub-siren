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
