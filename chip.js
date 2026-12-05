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
