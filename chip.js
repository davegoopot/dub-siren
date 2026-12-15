'use strict';

// Chip diagram and pin data. Tasks 4.4-4.5 drive this file: pin data first
// (failing test), then the SVG black box that renders it.

var Chip = {};

// The eight pins of the 555 in a DIP-8 package, in datasheet (numeric)
// order. `name` is the standard name, `label` a plain-language phrase for
// what the pin does, and `detail` a longer explanation shown when the pin
// is selected.
Chip.PIN_TABLE = [
  {
    number: 1, name: 'GND', label: '0 V reference',
    detail: 'Ground is the chip\'s 0 V reference. Every other voltage on the chip is measured against it, '
      + 'including the 1/3 Vcc and 2/3 Vcc levels shown on the scope. In the example circuit, pin 1 connects '
      + 'to the negative side of the supply.',
  },
  {
    number: 2, name: 'TRIG', label: 'Turns the output on below 1/3 Vcc',
    detail: 'The trigger. When the voltage on this pin falls below 1/3 of the supply voltage, the output '
      + 'switches on and the capacitor starts to charge. In the example circuit, pin 2 is joined to pin 6 and '
      + 'to the top of the capacitor, so the chip is watching the capacitor\'s voltage.',
  },
  {
    number: 3, name: 'OUT', label: 'The output signal',
    detail: 'The output. It switches between nearly the full supply voltage (on) and nearly 0 V (off). That '
      + 'is the square wave on the scope, and it is what lights the LED. The output turns on when the trigger '
      + 'pin falls below 1/3 Vcc and turns off when the threshold pin rises above 2/3 Vcc.',
  },
  {
    number: 4, name: 'RESET', label: 'Forces the output off when held low',
    detail: 'The reset. While this pin is held near 0 V, the output is forced off and the chip cannot '
      + 'oscillate. It is called active low because it does its job when it is low. In the example circuit, '
      + 'pin 4 is connected to the positive supply so that it never resets the chip.',
  },
  {
    number: 5, name: 'CTRL', label: 'Sets the 2/3 Vcc threshold',
    detail: 'The control voltage. This pin connects to the internal point that sets the thresholds. With a '
      + '9 V supply, the threshold is normally 6 V and the trigger level 3 V. If you applied 4.5 V to this pin '
      + 'instead, the threshold would become 4.5 V and the trigger level 2.25 V, and the capacitor would charge '
      + 'and discharge between those new levels. In the example circuit, pin 5 is left unconnected, so the '
      + 'levels stay at 2/3 and 1/3 of the supply.',
  },
  {
    number: 6, name: 'THRES', label: 'Turns the output off above 2/3 Vcc',
    detail: 'The threshold. When the voltage on this pin rises above 2/3 of the supply voltage, the output '
      + 'switches off and the capacitor starts to discharge. In the example circuit, pin 6 is joined to pin 2 '
      + 'and to the top of the capacitor, so the chip is watching the capacitor\'s voltage.',
  },
  {
    number: 7, name: 'DISCH', label: 'Drains the capacitor',
    detail: 'The discharge. This pin works like a switch to ground. The switch is closed while the output is '
      + 'off, so the capacitor empties through R2, and it is open while the output is on, so the capacitor can '
      + 'charge through R1 and R2. In the example circuit, pin 7 sits between R1 and R2.',
  },
  {
    number: 8, name: 'VCC', label: 'Positive power supply',
    detail: 'The positive supply. On this page the Vcc slider sets its voltage: the capacitor charges '
      + 'towards it, the thresholds are 1/3 and 2/3 of it, and the output switches between 0 V and nearly '
      + 'all of it. In the example circuit, pin 8 connects to the positive side of the supply.',
  },
];

// Pure: the longer explanation of one pin, by pin number.
Chip.explain = function (number) {
  const pin = Chip.PIN_TABLE.filter(function (p) { return p.number === number; })[0];
  return pin ? pin.detail : '';
};

Chip.pins = function () {
  return Chip.PIN_TABLE.map(function (pin) {
    return { number: pin.number, name: pin.name, label: pin.label };
  });
};

// Pure: which side of the package a pin is on, and its row counting down
// from the top (0 is the top row). DIP-8 with the notch at the top: pins
// 1 to 4 run up the left side (1 at the bottom) and pins 5 to 8 run down
// the right side (5 at the top), as on the datasheet pinout.
Chip.pinSide = function (number) {
  return number <= 4 ? 'left' : 'right';
};

Chip.pinRow = function (number) {
  return number <= 4 ? 4 - number : number - 5;
};

// Pure: break text into lines of at most `max` characters, splitting
// only at word boundaries. A single word longer than `max` is kept whole.
Chip.wrap = function (text, max) {
  const lines = [];
  let line = '';
  text.split(' ').forEach(function (word) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? line + ' ' + word : word;
    }
  });
  if (line) lines.push(line);
  return lines;
};

// Pure: what the chip's insides are doing at one instant, derived the way
// the datasheet describes them. The threshold comparator trips when the
// capacitor reaches 2/3 Vcc (resetting the flip-flop, output low); the
// trigger comparator trips when it falls to 1/3 Vcc (setting it, output
// high); the flip-flop follows the output arc; and the discharge
// transistor conducts exactly while the output is low, emptying the
// capacitor through pin 7. The trip levels include the boundary because
// that is where the simulation flips the output.
Chip.thresholdTripped = function (vc, vcc) {
  return vc >= (2 * vcc) / 3;
};

Chip.triggerTripped = function (vc, vcc) {
  return vc <= vcc / 3;
};

Chip.internals = function (vc, vcc, out) {
  return {
    threshold: Chip.thresholdTripped(vc, vcc),
    trigger: Chip.triggerTripped(vc, vcc),
    ff: out ? 1 : 0,
    discharge: !out,
  };
};

// SVG: draw the chip as a black box (no internals) with its pins, inside
// `container`, replacing whatever the container held. Each pin is drawn as
// one group covering its row, so the whole row answers a click.
Chip.mount = function (container) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 380;
  const H = 240;
  const BODY = { x: 138, y: 34, w: 104, h: 172 };
  const PIN = { w: 14, h: 10 };
  const CENTER = BODY.x + BODY.w / 2;
  const NAME_X = { left: 116, right: 264 }; // labels end or start here
  const NUMBER_X = { left: 144, right: 236 }; // pin numbers, inside the body
  const ROW_Y = [0, 1, 2, 3].map(function (row) {
    return BODY.y + (BODY.h * (row + 0.5)) / 4;
  });

  function el(tag, attrs, text) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (key) {
      node.setAttribute(key, attrs[key]);
    });
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const svg = el('svg', {
    viewBox: '0 0 ' + W + ' ' + H,
    role: 'group',
    'aria-label': '555 timer chip in an 8-pin package',
  });

  // Body, with a half-circle notch at the top to show which way round it is
  svg.appendChild(el('rect', {
    x: BODY.x, y: BODY.y, width: BODY.w, height: BODY.h, rx: 6, class: 'chip-body',
  }));
  svg.appendChild(el('path', {
    d: 'M ' + (CENTER - 9) + ' ' + BODY.y + ' a 9 9 0 0 0 18 0 z', class: 'chip-notch',
  }));
  const nameEl = el('text', { x: CENTER, y: 127, class: 'chip-name' }, '555');
  svg.appendChild(nameEl);

  let selected = null; // the selected pin's number, or null
  const rows = {}; // pin number -> that pin's group

  Chip.pins().forEach(function (pin) {
    const side = Chip.pinSide(pin.number);
    const y = ROW_Y[Chip.pinRow(pin.number)];
    const left = side === 'left';

    const row = el('g', { class: 'pin-hit', role: 'button', tabindex: '0' });
    row.dataset.pin = String(pin.number);
    rows[pin.number] = row;

    // An invisible area covering the pin's row, so a tap or a click
    // anywhere on the row reaches this pin. It reaches into the body only
    // as far as the pin's number, so the two sides do not overlap.
    row.appendChild(el('rect', {
      x: left ? 0 : BODY.x + BODY.w - 20,
      y: y - 12,
      width: left ? BODY.x + 20 : W - (BODY.x + BODY.w - 20),
      height: 42,
      class: 'pin-hit-area',
    }));

    // The pin itself, touching the body edge
    row.appendChild(el('rect', {
      x: left ? BODY.x - PIN.w : BODY.x + BODY.w,
      y: y - PIN.h / 2,
      width: PIN.w,
      height: PIN.h,
      rx: 1.5,
      class: 'pin',
    }));

    // Name and plain-language label, outboard of the pin
    const anchor = left ? 'end' : 'start';
    row.appendChild(el('text', {
      x: NAME_X[side], y: y + 4, 'text-anchor': anchor, class: 'pin-name',
    }, pin.name));
    Chip.wrap(pin.label, 18).forEach(function (line, i) {
      row.appendChild(el('text', {
        x: NAME_X[side], y: y + 16 + i * 10.5, 'text-anchor': anchor, class: 'pin-label',
      }, line));
    });

    // Pin number, inside the body next to its pin
    row.appendChild(el('text', {
      x: NUMBER_X[side], y: y + 3.5, 'text-anchor': left ? 'start' : 'end', class: 'pin-number',
    }, String(pin.number)));

    row.addEventListener('click', function () { choose(pin.number); });
    // Keyboard users reach the row with Tab and choose it with Enter or Space
    row.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.preventDefault) event.preventDefault(); // Space would scroll the page
      choose(pin.number);
    });
    svg.appendChild(row);
  });

  // "See inside": the internal blocks, drawn once and hidden until the
  // toggle shows them. Each block is one group so a per-frame 'on' class
  // (set by setInternals, from Chip.internals) colors the active parts.
  // The group ignores pointer events so pin rows keep their whole-area taps.
  const internalsGroup = el('g', { class: 'chip-internals' });

  function wire(points) {
    return el('polyline', {
      points: points.map(function (p) { return p[0] + ',' + p[1]; }).join(' '),
      class: 'internal-wire',
    });
  }

  function block(name, children) {
    const g = el('g', { class: 'internal', 'data-block': name });
    children.forEach(function (child) { g.appendChild(child); });
    internalsGroup.appendChild(g);
    return g;
  }

  function label(x, y, text) {
    return el('text', { x: x, y: y, class: 'internal-label' }, text);
  }

  const blocks = {
    // Threshold comparator: watches THRES (pin 6, right edge) and trips at
    // 2/3 Vcc, resetting the flip-flop.
    threshold: block('threshold', [
      wire([[BODY.x + BODY.w, 98.5], [238, 98.5], [238, 95], [226, 95]]),
      el('polygon', { points: '226,84 226,106 202,95', class: 'internal-shape' }),
      wire([[202, 95], [210, 95], [210, 104]]),
      label(214, 79, '2/3 Vcc'),
    ]),
    // Trigger comparator: watches TRIG (pin 2, left edge) and trips at
    // 1/3 Vcc, setting the flip-flop. Its wire detours around the pin's
    // number, which sits just inside the body edge.
    trigger: block('trigger', [
      wire([[BODY.x, 141.5], [142, 141.5], [142, 131], [152, 131]]),
      el('polygon', { points: '152,120 152,142 172,131', class: 'internal-shape' }),
      wire([[172, 131], [174, 131]]),
      label(162, 153, '1/3 Vcc'),
    ]),
    // SR flip-flop: set by the trigger, reset by the threshold; its state
    // is the output, which it drives out to pin 3.
    ff: block('ff', [
      el('rect', { x: 174, y: 104, width: 36, height: 48, rx: 3, class: 'internal-shape' }),
      label(192, 123, 'SR'),
      label(192, 135, 'flip-flop'),
      wire([[174, 112], [142, 112], [142, 98.5], [BODY.x, 98.5]]),
    ]),
    // Discharge transistor: conducts while the flip-flop is reset, draining
    // the capacitor through DISCH (pin 7).
    discharge: block('discharge', [
      wire([[192, 152], [192, 158]]),
      el('rect', { x: 190, y: 158, width: 36, height: 16, rx: 3, class: 'internal-shape' }),
      wire([[226, 166], [238, 166], [238, 141.5], [BODY.x + BODY.w, 141.5]]),
      label(208, 169, 'discharge'),
    ]),
  };
  svg.appendChild(internalsGroup);

  function setSeeInside(on) {
    internalsGroup.classList[on ? 'add' : 'remove']('shown');
    nameEl.classList[on ? 'add' : 'remove']('hidden'); // the blocks replace it
  }

  // Color the blocks for one instant. `state` is what Chip.internals
  // derives; call it every frame to keep the view in sync with the scope.
  function setInternals(state) {
    blocks.threshold.classList[state.threshold ? 'add' : 'remove']('on');
    blocks.trigger.classList[state.trigger ? 'add' : 'remove']('on');
    blocks.ff.classList[state.ff ? 'add' : 'remove']('on');
    blocks.discharge.classList[state.discharge ? 'add' : 'remove']('on');
  }

  function mark(number, on) {
    rows[number].classList[on ? 'add' : 'remove']('selected');
  }

  const listeners = [];

  // Choosing the pin that is already selected clears the selection. Every
  // change is reported to the listeners.
  function choose(number) {
    if (selected !== null) mark(selected, false);
    selected = selected === number ? null : number;
    if (selected !== null) mark(selected, true);
    listeners.forEach(function (listener) { listener(selected); });
  }

  container.textContent = '';
  container.appendChild(svg);
  return {
    // Call `listener` with the selected pin's number after each change,
    // or with null when no pin is selected.
    onSelect: function (listener) {
      listeners.push(listener);
    },
    setSeeInside: setSeeInside,
    setInternals: setInternals,
  };
};
