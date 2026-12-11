'use strict';

// Example circuit: the wiring of the astable circuit the page simulates,
// and its drawing. Tasks 5.1-5.2 drive this file via failing tests first.

var Circuit = {};

// The connections to make to build the example circuit, in the order a
// builder makes them. `part` is the component joined between the two ends
// of the connection, or null for a plain wire. An end is a pin ("pin 7")
// or a supply rail ("+V" for the positive supply, "0 V" for ground).
Circuit.CONNECTIONS = [
  { part: null, ends: ['pin 1', '0 V'] },
  { part: null, ends: ['pin 8', '+V'] },
  { part: null, ends: ['pin 4', '+V'] },
  { part: 'R1', ends: ['+V', 'pin 7'] },
  { part: 'R2', ends: ['pin 7', 'pin 6'] },
  { part: null, ends: ['pin 2', 'pin 6'] },
  { part: 'C', ends: ['pin 6', '0 V'] },
  { part: 'LED', ends: ['pin 3', '0 V'] },
  // Nothing to connect: a connection with a single end
  { part: null, ends: ['pin 5'] },
];

Circuit.connections = function () {
  return Circuit.CONNECTIONS.map(function (connection) {
    return { part: connection.part, ends: connection.ends.slice() };
  });
};

// Pure: the plain-language instruction for one connection.
Circuit.describe = function (connection) {
  function nameOf(end) {
    if (end === '+V') return 'the positive supply';
    const pin = Chip.pins().filter(function (p) { return 'pin ' + p.number === end; })[0];
    return pin ? 'pin ' + pin.number + ' (' + pin.name + ')' : end;
  }
  const names = connection.ends.map(nameOf);
  if (connection.ends.length === 1) return 'Leave ' + names[0] + ' unconnected.';
  if (!connection.part) return 'Connect ' + names[0] + ' to ' + names[1] + '.';
  const part = connection.part === 'LED' ? 'a resistor and the LED' : connection.part;
  return 'Wire ' + part + ' from ' + names[0] + ' to ' + names[1] + '.';
};

// The wiring steps shown on the page, one per connection, in order.
Circuit.steps = function () {
  return Circuit.connections().map(function (connection) {
    return { text: Circuit.describe(connection) };
  });
};

// Pure: the path current takes around the timing network, in flow order.
// While the output is high the capacitor charges: current flows from the
// supply through R1 and R2 into the capacitor and on to 0 V, and nothing
// enters pin 7, because the discharge transistor inside the chip is open.
// While the output is low the capacitor discharges: the capacitor is now
// the energy source, so current flows out of it, back up through R2, into
// pin 7, through the chip, and out of pin 1 to 0 V -- nothing from the
// supply. Pins 2 and 6 only watch the voltage, so no current enters them.
Circuit.currentPath = function (out) {
  return out
    ? ['+V', 'R1', 'R2', 'C', '0 V']
    : ['C', 'R2', 'pin 7', 'pin 1', '0 V'];
};

// SVG: draw the example circuit into `container` and write the wiring
// steps into `list` (an ordered list), replacing what either held.
// Returns setValues({ r1, r2, c, vcc }), which updates the values shown
// beside the parts and at the supply rail.
Circuit.mount = function (container, list) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 380;
  const H = 280;
  const TOP = 30; // the positive supply rail
  const BOTTOM = 250; // the 0 V rail
  const X = 60; // the line that R1, R2 and C hang on
  const BLOCK = { x: 150, y: 60, w: 100, h: 170 };
  const PIN = { w: 14, h: 10 };
  // Where each pin sits on the block, placed for clear wiring rather than
  // in package order: the timing pins on the left, the rest on the right,
  // and pin 1 at the bottom.
  const LEFT = { 7: 92, 6: 148, 2: 170 };
  const RIGHT = { 8: 70, 4: 100, 3: 150, 5: 200 };

  function el(tag, attrs, text) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (key) {
      node.setAttribute(key, attrs[key]);
    });
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function line(x1, y1, x2, y2, cls) {
    return el('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: cls || 'wire' });
  }

  const svg = el('svg', {
    viewBox: '0 0 ' + W + ' ' + H,
    role: 'img',
    'aria-label': 'Wiring diagram of the example astable circuit',
  });

  // Wires
  [
    [X, TOP, 302, TOP], // positive supply rail
    [X, TOP, X, 48], // rail down to R1
    [X, 82, X, LEFT[7]], // R1 down to the pin 7 junction
    [X, LEFT[7], BLOCK.x - PIN.w, LEFT[7]], // junction to pin 7
    [X, LEFT[7], X, 106], // junction down to R2
    [X, 140, X, LEFT[6]], // R2 down to the pin 6 junction
    [X, LEFT[6], BLOCK.x - PIN.w, LEFT[6]], // junction to pin 6
    [X, LEFT[6], X, 182], // junction down past pin 2 to C
    [X, LEFT[2], BLOCK.x - PIN.w, LEFT[2]], // to pin 2
    [X, 190, X, BOTTOM], // C down to the 0 V rail
    [X, BOTTOM, 342, BOTTOM], // 0 V rail
    [BLOCK.x + BLOCK.w + PIN.w, RIGHT[8], 282, RIGHT[8]],
    [282, RIGHT[8], 282, TOP], // pin 8 up to the supply rail
    [BLOCK.x + BLOCK.w + PIN.w, RIGHT[4], 302, RIGHT[4]],
    [302, RIGHT[4], 302, TOP], // pin 4 up to the supply rail
    [BLOCK.x + BLOCK.w + PIN.w, RIGHT[3], 278, RIGHT[3]], // pin 3 to its resistor
    [306, RIGHT[3], 320, RIGHT[3]], // resistor to the LED
    [332, RIGHT[3], 342, RIGHT[3]], // LED onwards
    [342, RIGHT[3], 342, BOTTOM], // down to the 0 V rail
    [200, BLOCK.y + BLOCK.h + PIN.h + 4, 200, BOTTOM], // pin 1 down to the 0 V rail
  ].forEach(function (wire) {
    svg.appendChild(line(wire[0], wire[1], wire[2], wire[3]));
  });

  // Dots where a wire joins another that carries on past it
  [[X, LEFT[7]], [X, LEFT[6]], [X, LEFT[2]], [282, TOP], [200, BOTTOM]].forEach(function (at) {
    svg.appendChild(el('circle', { cx: at[0], cy: at[1], r: 2.6, class: 'junction' }));
  });

  // Parts: resistors as boxes, the capacitor as two plates, the LED as a
  // triangle and bar
  svg.appendChild(el('rect', { x: X - 6, y: 48, width: 12, height: 34, class: 'part' })); // R1
  svg.appendChild(el('rect', { x: X - 6, y: 106, width: 12, height: 34, class: 'part' })); // R2
  svg.appendChild(line(X - 12, 182, X + 12, 182, 'part')); // C, top plate
  svg.appendChild(line(X - 12, 190, X + 12, 190, 'part')); // C, bottom plate
  svg.appendChild(el('rect', { x: 278, y: RIGHT[3] - 5, width: 28, height: 10, class: 'part' })); // the LED's resistor
  svg.appendChild(el('polygon', {
    points: '320,' + (RIGHT[3] - 7) + ' 320,' + (RIGHT[3] + 7) + ' 332,' + RIGHT[3],
    class: 'led',
  }));
  svg.appendChild(line(332, RIGHT[3] - 7, 332, RIGHT[3] + 7, 'led'));

  // Names and values. The values start empty; the page fills them in from
  // the sliders through setValues.
  const values = {};
  function valueLabel(key, x, y, anchor) {
    const label = el('text', { x: x, y: y, 'text-anchor': anchor, class: 'value' }, '');
    values[key] = label;
    return label;
  }
  // The name sits above the value, with enough room between them that
  // their line boxes do not touch.
  [['R1', 'r1', 62, 77], ['R2', 'r2', 120, 135], ['C', 'c', 186, 201]].forEach(function (part) {
    svg.appendChild(el('text', { x: X - 16, y: part[2], 'text-anchor': 'end', class: 'part-name' }, part[0]));
    svg.appendChild(valueLabel(part[1], X - 16, part[3], 'end'));
  });
  svg.appendChild(el('text', { x: 292, y: 138, 'text-anchor': 'middle', class: 'value' }, '470 Ω'));
  svg.appendChild(el('text', { x: 326, y: 138, 'text-anchor': 'middle', class: 'part-name' }, 'LED'));
  svg.appendChild(valueLabel('vcc', X, 20, 'middle'));
  svg.appendChild(el('text', { x: X, y: 266, 'text-anchor': 'middle', class: 'value' }, '0 V'));

  // The 555 as a block, with every pin numbered and named
  svg.appendChild(el('rect', {
    x: BLOCK.x, y: BLOCK.y, width: BLOCK.w, height: BLOCK.h, rx: 6, class: 'chip-body',
  }));
  svg.appendChild(el('text', {
    x: BLOCK.x + BLOCK.w / 2, y: 126, 'text-anchor': 'middle', class: 'chip-name',
  }, '555'));

  function pinLabel(number, x, y, anchor) {
    const pin = Chip.pins().filter(function (p) { return p.number === number; })[0];
    return el('text', { x: x, y: y, 'text-anchor': anchor, class: 'pin-number' }, number + ' ' + pin.name);
  }
  function pinStub(x, y, width, height) {
    return el('rect', { x: x, y: y, width: width, height: height, rx: 1.5, class: 'pin' });
  }
  Object.keys(LEFT).forEach(function (number) {
    const y = LEFT[number];
    svg.appendChild(pinStub(BLOCK.x - PIN.w, y - PIN.h / 2, PIN.w, PIN.h));
    svg.appendChild(pinLabel(Number(number), BLOCK.x + 6, y + 3.5, 'start'));
  });
  Object.keys(RIGHT).forEach(function (number) {
    const y = RIGHT[number];
    svg.appendChild(pinStub(BLOCK.x + BLOCK.w, y - PIN.h / 2, PIN.w, PIN.h));
    svg.appendChild(pinLabel(Number(number), BLOCK.x + BLOCK.w - 6, y + 3.5, 'end'));
  });
  svg.appendChild(pinStub(195, BLOCK.y + BLOCK.h, 10, PIN.h + 4)); // pin 1
  svg.appendChild(pinLabel(1, 200, BLOCK.y + BLOCK.h - 8, 'middle'));
  svg.appendChild(el('text', { // pin 5 has nothing to connect
    x: BLOCK.x + BLOCK.w + PIN.w + 8, y: RIGHT[5] + 3.5, class: 'pin-label',
  }, 'not connected'));

  // Current flow highlighting: one overlay per phase, in the style of the
  // see-inside blocks. The overlay traces the conducting path
  // (Circuit.currentPath) over the wires, with arrows for direction:
  // down through R1, R2 and C while charging; out of C, up through R2 and
  // into pin 7, through the chip from pin 1 to 0 V, and back up into the
  // capacitor's bottom plate while discharging.
  function arrowPoints(x, y, dir) {
    const W = 3.4, B = 3, T = 4; // half width, base offset, tip offset
    const pts = {
      down: [[x - W, y - B], [x + W, y - B], [x, y + T]],
      up: [[x - W, y + B], [x + W, y + B], [x, y - T]],
      right: [[x - B, y - W], [x - B, y + W], [x + T, y]],
      left: [[x + B, y - W], [x + B, y + W], [x - T, y]],
    };
    return pts[dir].map(function (p) { return p.join(','); }).join(' ');
  }

  function flowGroup(polylines, arrows) {
    const g = el('g', { class: 'flow' });
    polylines.forEach(function (pts) {
      g.appendChild(el('polyline', {
        points: pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' '),
        class: 'flow-wire',
      }));
    });
    arrows.forEach(function (arrow) {
      g.appendChild(el('polygon', {
        points: arrowPoints(arrow[0], arrow[1], arrow[2]),
        class: 'flow-arrow',
      }));
    });
    return g;
  }

  const chargeFlow = flowGroup(
    [
      [[X, TOP, X, 182]], // the supply down through R1 and R2 into the capacitor
      [[X, 190, X, BOTTOM]], // out of the capacitor down to the 0 V rail
    ],
    [
      [X, 39, 'down'], // below the supply rail, above R1
      [X, 94, 'down'], // between R1 and R2, past the pin 7 junction
      [X, 165, 'down'], // between the pin 6 junction and the capacitor
      [X, 220, 'down'], // between the capacitor and the 0 V rail
    ]
  );
  const dischargeFlow = flowGroup(
    [
      [[X, 182, X, 92, BLOCK.x, 92]], // out of C, up through R2, into pin 7
      [[200, BLOCK.y + BLOCK.h, 200, BOTTOM, X, BOTTOM, X, 190]], // pin 1 to 0 V, back into C
    ],
    [
      [X, 165, 'up'], // out of the capacitor, towards R2
      [X, 94, 'up'], // through R2, towards the pin 7 junction
      [105, 92, 'right'], // along the junction into pin 7
      [200, 240, 'down'], // out of pin 1, towards the 0 V rail
      [130, BOTTOM, 'left'], // along the 0 V rail
      [X, 220, 'up'], // back up into the capacitor's bottom plate
    ]
  );
  svg.appendChild(chargeFlow);
  svg.appendChild(dischargeFlow);

  container.textContent = '';
  container.appendChild(svg);

  list.textContent = '';
  Circuit.steps().forEach(function (step) {
    const item = document.createElement('li');
    item.textContent = step.text;
    list.appendChild(item);
  });

  return {
    setValues: function (shown) {
      Object.keys(shown).forEach(function (key) {
        if (values[key]) values[key].textContent = shown[key];
      });
    },
    // Show the conducting path for one phase, per frame from the render
    // loop. `out` is the simulation's output state: 1 charging, 0 discharging.
    setPhase: function (out) {
      chargeFlow.classList[out ? 'add' : 'remove']('shown');
      dischargeFlow.classList[out ? 'remove' : 'add']('shown');
    },
  };
};
