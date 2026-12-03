'use strict';

// Page wiring. Loads last. Pure helpers appear here only when a failing
// test in tests/main.test.js drives them; the DOM wiring is verified
// manually (design: main.js stays under manual end-to-end coverage).

var Main = {};

// Pure: slider display units (kOhm, uF, V) -> SI base units (Ohm, F, V)
Main.toSI = function (v) {
  return { r1: v.r1k * 1000, r2: v.r2k * 1000, c: v.cuf * 1e-6, vcc: v.vcc };
};

// Pure: frequency readout text -- the true value in honest engineering units
Main.formatFrequency = function (hz) {
  if (!Number.isFinite(hz)) return '--';
  if (hz >= 1e6) return (hz / 1e6).toPrecision(3) + ' MHz';
  if (hz >= 1e3) return (hz / 1e3).toPrecision(3) + ' kHz';
  return hz.toPrecision(3) + ' Hz';
};

// Pure: duty readout text -- one decimal, as a percentage
Main.formatDuty = function (d) {
  return (d * 100).toFixed(1) + '%';
};

// Wiring: sliders -> live readouts. Every 'input' event recomputes the
// readouts from the current slider values; no restart, no reset.
(function wire() {
  var sliders = {
    r1: document.getElementById('r1'),
    r2: document.getElementById('r2'),
    cap: document.getElementById('cap'),
    vcc: document.getElementById('vcc'),
  };
  var valueOuts = {
    r1: document.getElementById('r1-value'),
    r2: document.getElementById('r2-value'),
    cap: document.getElementById('cap-value'),
    vcc: document.getElementById('vcc-value'),
  };
  var freqEl = document.getElementById('freq-readout');
  var dutyEl = document.getElementById('duty-readout');

  function readSliderValues() {
    return {
      r1k: parseFloat(sliders.r1.value),
      r2k: parseFloat(sliders.r2.value),
      cuf: parseFloat(sliders.cap.value),
      vcc: parseFloat(sliders.vcc.value),
    };
  }

  function update() {
    var v = readSliderValues();
    var si = Main.toSI(v);
    valueOuts.r1.textContent = v.r1k + ' kΩ';
    valueOuts.r2.textContent = v.r2k + ' kΩ';
    valueOuts.cap.textContent = v.cuf + ' µF';
    valueOuts.vcc.textContent = v.vcc + ' V';
    freqEl.textContent = Main.formatFrequency(Sim.frequency(si.r1, si.r2, si.c));
    dutyEl.textContent = Main.formatDuty(Sim.duty(si.r1, si.r2));
  }

  Object.keys(sliders).forEach(function (id) {
    sliders[id].addEventListener('input', update);
  });

  update(); // initial readouts at load
})();
