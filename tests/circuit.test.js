'use strict';

// Task 5.1 -- red first: circuit.js holds no wiring yet.
// Strings and Array.from are used for comparisons because arrays created
// inside the sandbox belong to another realm.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

const load = () => loadScripts(['chip.js', 'circuit.js']);
const connections = (sandbox) => Array.from(sandbox.Circuit.connections());
const endsOf = (sandbox, part) => connections(sandbox)
  .filter((c) => c.part === part).map((c) => c.ends.join('|')).join(';');

test('the example circuit is the standard astable wiring', () => {
  const sandbox = load();
  assert.ok(sandbox.Circuit, 'circuit.js should expose a Circuit global');
  // The timing parts, between the supply, pin 7, pin 6 and 0 V
  assert.equal(endsOf(sandbox, 'R1'), '+V|pin 7');
  assert.equal(endsOf(sandbox, 'R2'), 'pin 7|pin 6');
  assert.equal(endsOf(sandbox, 'C'), 'pin 6|0 V');
  // Pin 2 is joined to pin 6 with a plain wire
  const wires = connections(sandbox).filter((c) => !c.part).map((c) => c.ends.join('|'));
  assert.ok(wires.includes('pin 2|pin 6'), 'pin 2 is joined to pin 6');
  // Supply and ground
  for (const wire of ['pin 8|+V', 'pin 4|+V', 'pin 1|0 V']) {
    assert.ok(wires.includes(wire), `${wire} is wired`);
  }
  // The output lights the LED
  assert.equal(endsOf(sandbox, 'LED'), 'pin 3|0 V');
});

test('every pin is accounted for: connected, or explicitly left unconnected', () => {
  const sandbox = load();
  const mentioned = new Set(connections(sandbox).flatMap((c) => Array.from(c.ends)));
  for (const pin of Array.from(sandbox.Chip.pins(), (p) => 'pin ' + p.number)) {
    assert.ok(mentioned.has(pin), `${pin} is not covered by any connection`);
  }
  // A pin with nothing to connect to has a connection with a single end
  const alone = connections(sandbox).filter((c) => c.ends.length === 1);
  assert.equal(alone.map((c) => c.ends[0]).join(','), 'pin 5', 'pin 5 is the only pin left unconnected');
});

test('each wiring step names its pins by number and standard name, and says what joins them', () => {
  const sandbox = load();
  const names = new Map(Array.from(sandbox.Chip.pins(), (p) => [String(p.number), p.name]));
  const steps = Array.from(sandbox.Circuit.steps());
  assert.equal(steps.length, connections(sandbox).length, 'one step per connection');
  steps.forEach((step, i) => {
    const connection = connections(sandbox)[i];
    for (const end of Array.from(connection.ends)) {
      const pin = /^pin (\d)$/.exec(end);
      if (pin) {
        const expected = `pin ${pin[1]} (${names.get(pin[1])})`;
        assert.ok(step.text.includes(expected), `"${step.text}" should name ${expected}`);
      } else if (end === '+V') {
        assert.ok(step.text.includes('the positive supply'), `"${step.text}" should mention the positive supply`);
      } else {
        assert.ok(step.text.includes('0 V'), `"${step.text}" should mention 0 V`);
      }
    }
    if (connection.part) {
      assert.ok(step.text.includes(connection.part), `"${step.text}" should name the ${connection.part}`);
    }
  });
});

// Collects every piece of text under a page element, in document order.
function textsUnder(node) {
  const texts = [];
  (function collect(current) {
    if (current.textContent) texts.push(current.textContent);
    (current.children || []).forEach(collect);
  })(node);
  return texts;
}

test('the example circuit view labels every part and pin, and lists every wiring step', () => {
  const sandbox = load();
  const view = sandbox.document.getElementById('circuit-view');
  const list = sandbox.document.getElementById('circuit-steps');
  view.textContent = 'Example circuit renders here'; // the placeholder in index.html
  sandbox.Circuit.mount(view, list);

  const texts = textsUnder(view);
  for (const part of ['R1', 'R2', 'C', 'LED']) {
    assert.ok(texts.includes(part), `${part} is labelled`);
  }
  for (const pin of Array.from(sandbox.Chip.pins())) {
    const labelled = texts.some((t) => t.includes(pin.name) && t.includes(String(pin.number)));
    assert.ok(labelled, `pin ${pin.number} (${pin.name}) is labelled`);
  }
  assert.equal(texts.includes('Example circuit renders here'), false, 'the placeholder is gone');

  const shown = Array.from(list.children, (item) => item.textContent);
  assert.equal(shown.join('\n'), Array.from(sandbox.Circuit.steps(), (s) => s.text).join('\n'));
});

// The page's scripts, in the same order as index.html.
const PAGE_SCRIPTS = ['sim.js', 'scope.js', 'chip.js', 'circuit.js', 'audio.js', 'main.js'];

// Task 8.1 -- red first: circuit.js exposes no current-path derivation yet.

test('while the output is high, current flows from +V through R1 and R2 into C, and nothing into pin 7', () => {
  const sandbox = load();
  const path = Array.from(sandbox.Circuit.currentPath(1)).join(' -> ');
  assert.equal(path, '+V -> R1 -> R2 -> C -> 0 V',
    'charging: supply through both resistors into the capacitor, down to 0 V');
  assert.ok(!path.includes('pin 7'),
    'the discharge transistor is open while charging, so no current enters pin 7');
});

test('while the output is low, current flows out of C through R2 and pin 7 to ground, and nothing from the supply', () => {
  const sandbox = load();
  const path = Array.from(sandbox.Circuit.currentPath(0));
  assert.equal(path.join(' -> '), 'C -> R2 -> pin 7 -> pin 1 -> 0 V',
    'discharging: out of the capacitor, back through R2, into pin 7, through the chip, out of pin 1 to 0 V');
  assert.ok(!path.join(' -> ').includes('+V'),
    'the supply provides no current while the capacitor discharges');
  assert.ok(path.indexOf('C') < path.indexOf('R2'),
    'the current leaves the capacitor: C comes before R2 on the discharge path');
});

test('the part values in the example circuit follow the sliders', () => {
  const sandbox = loadScripts(PAGE_SCRIPTS);
  const view = sandbox.document.getElementById('circuit-view');

  // With the page's default sliders
  for (const value of ['1 kΩ', '100 kΩ', '10 µF', '+9 V']) {
    assert.ok(textsUnder(view).includes(value), `the diagram should show the default ${value}`);
  }

  const r2 = sandbox.document.getElementById('r2');
  r2.value = '990'; // the logarithmic position that stands for 470 kΩ
  r2.dispatch('input');
  const vcc = sandbox.document.getElementById('vcc');
  vcc.value = '4.5';
  vcc.dispatch('input');

  const after = textsUnder(view);
  assert.ok(after.includes('470 kΩ'), 'R2 in the diagram follows its slider');
  assert.ok(after.includes('+4.5 V'), 'the supply in the diagram follows the Vcc slider');
  assert.equal(after.includes('100 kΩ'), false, 'the old R2 value is no longer shown');
});
