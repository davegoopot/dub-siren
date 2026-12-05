'use strict';

// Chip diagram and pin data. Tasks 4.4-4.5 drive this file: pin data first
// (failing test), then the SVG black box that renders it.

var Chip = {};

// The eight pins of the 555 in a DIP-8 package, in datasheet (numeric)
// order. `name` is the standard name; `label` is a plain-language
// description of what the pin does.
Chip.PIN_TABLE = [
  { number: 1, name: 'GND', label: '0 V reference' },
  { number: 2, name: 'TRIG', label: 'Turns the output on below 1/3 Vcc' },
  { number: 3, name: 'OUT', label: 'The output signal' },
  { number: 4, name: 'RESET', label: 'Forces the output off when held low' },
  { number: 5, name: 'CTRL', label: 'Sets the 2/3 Vcc threshold' },
  { number: 6, name: 'THRES', label: 'Turns the output off above 2/3 Vcc' },
  { number: 7, name: 'DISCH', label: 'Drains the capacitor' },
  { number: 8, name: 'VCC', label: 'Positive power supply' },
];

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

// SVG: draw the chip as a black box (no internals) with its pins, inside
// `container`, replacing whatever the container held. Returns the SVG root.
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
    role: 'img',
    'aria-label': '555 timer chip in an 8-pin package',
  });

  // Body, with a half-circle notch at the top to show which way round it is
  svg.appendChild(el('rect', {
    x: BODY.x, y: BODY.y, width: BODY.w, height: BODY.h, rx: 6, class: 'chip-body',
  }));
  svg.appendChild(el('path', {
    d: 'M ' + (CENTER - 9) + ' ' + BODY.y + ' a 9 9 0 0 0 18 0 z', class: 'chip-notch',
  }));
  svg.appendChild(el('text', {
    x: CENTER, y: 127, class: 'chip-name',
  }, '555'));

  Chip.pins().forEach(function (pin) {
    const side = Chip.pinSide(pin.number);
    const y = ROW_Y[Chip.pinRow(pin.number)];
    const left = side === 'left';

    // The pin itself, touching the body edge
    svg.appendChild(el('rect', {
      x: left ? BODY.x - PIN.w : BODY.x + BODY.w,
      y: y - PIN.h / 2,
      width: PIN.w,
      height: PIN.h,
      rx: 1.5,
      class: 'pin',
    }));

    // Name and plain-language label, outboard of the pin
    const anchor = left ? 'end' : 'start';
    svg.appendChild(el('text', {
      x: NAME_X[side], y: y + 4, 'text-anchor': anchor, class: 'pin-name',
    }, pin.name));
    Chip.wrap(pin.label, 18).forEach(function (line, i) {
      svg.appendChild(el('text', {
        x: NAME_X[side], y: y + 16 + i * 10.5, 'text-anchor': anchor, class: 'pin-label',
      }, line));
    });

    // Pin number, inside the body next to its pin
    svg.appendChild(el('text', {
      x: NUMBER_X[side], y: y + 3.5, 'text-anchor': left ? 'start' : 'end', class: 'pin-number',
    }, String(pin.number)));
  });

  container.textContent = '';
  container.appendChild(svg);
  return svg;
};
