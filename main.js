'use strict';

// Page wiring. Loads last. Pure helpers appear here only when a failing
// test in tests/main.test.js drives them; the DOM wiring is verified
// manually (design: main.js stays under manual end-to-end coverage).

var Main = {};

// Pure: slider display units (kOhm, uF, V) -> SI base units (Ohm, F, V)
Main.toSI = function (v) {
  return { r1: v.r1k * 1000, r2: v.r2k * 1000, c: v.cuf * 1e-6, vcc: v.vcc };
};

// Pure: the value a timing slider's position (0-1000) stands for --
// logarithmic, so equal travel means an equal ratio and every decade of
// frequency is equally easy to reach, snapped to two significant figures
// so the readout is exactly the value being simulated.
Main.logValue = function (min, max, pos) {
  var v = min * Math.pow(max / min, pos / 1000);
  return Number(v.toPrecision(2));
};

// Pure: what every slider currently stands for. R1, R2 and C use the
// logarithmic map; Vcc is linear, so its slider value is its voltage.
Main.sliderValues = function (pos) {
  return {
    r1k: Main.logValue(1, 100, pos.r1),
    r2k: Main.logValue(1, 500, pos.r2),
    cuf: Main.logValue(0.001, 100, pos.cap),
    vcc: Number(pos.vcc),
  };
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

// The example circuit view, drawn once. The slider wiring and the render
// loop both use it: setValues follows the sliders, setPhase follows the
// simulation each frame.
var circuit = Circuit.mount(
  document.getElementById('circuit-view'),
  document.getElementById('circuit-steps')
);

// The audio tone, muted at load. The slider wiring retunes it; the toggle
// button below controls the muting.
var audio = SirenAudio.create();

// Wiring: sliders -> live readouts and the example circuit's values. Every
// 'input' event recomputes them from the current slider values; no restart,
// no reset.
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
    // R1, R2 and C carry positions, not component values; the map turns
    // them into the kΩ / µF / V numbers the readouts and the sim use.
    return Main.sliderValues({
      r1: parseFloat(sliders.r1.value),
      r2: parseFloat(sliders.r2.value),
      cap: parseFloat(sliders.cap.value),
      vcc: parseFloat(sliders.vcc.value),
    });
  }

  function update() {
    var v = readSliderValues();
    var si = Main.toSI(v);
    var shown = { r1: v.r1k + ' kΩ', r2: v.r2k + ' kΩ', c: v.cuf + ' µF', vcc: v.vcc + ' V' };
    valueOuts.r1.textContent = shown.r1;
    valueOuts.r2.textContent = shown.r2;
    valueOuts.cap.textContent = shown.c;
    valueOuts.vcc.textContent = shown.vcc;
    circuit.setValues({ r1: shown.r1, r2: shown.r2, c: shown.c, vcc: '+' + shown.vcc });
    freqEl.textContent = Main.formatFrequency(Sim.frequency(si.r1, si.r2, si.c));
    dutyEl.textContent = Main.formatDuty(Sim.duty(si.r1, si.r2));
    audio.setFrequency(Sim.frequency(si.r1, si.r2, si.c));
  }

  Object.keys(sliders).forEach(function (id) {
    sliders[id].addEventListener('input', update);
  });

  update(); // initial readouts at load
})();

// Chip diagram: a black box with its pins, drawn once. The balloon wiring
// and the render loop both need the mounted view.
var chip = Chip.mount(document.getElementById('chip-view'));

// Choosing a pin shows a balloon that explains it. The "See inside"
// toggle reveals the internal blocks, which the render loop colors.
(function chipView() {
  var balloon = document.getElementById('pin-balloon');
  var title = document.getElementById('pin-balloon-title');
  var text = document.getElementById('pin-balloon-text');

  function show(number) {
    if (number === null) {
      balloon.hidden = true;
      return;
    }
    var pin = Chip.pins().filter(function (p) { return p.number === number; })[0];
    title.textContent = 'Pin ' + pin.number + ' (' + pin.name + ')';
    text.textContent = Chip.explain(pin.number);
    balloon.hidden = false;
  }

  balloon.hidden = true;
  chip.onSelect(show);

  var seeInside = document.getElementById('see-inside');
  seeInside.addEventListener('change', function () {
    chip.setSeeInside(seeInside.checked);
  });
})();

// Sound: muted at load. The first click unmutes and creates the oscillator
// (a user gesture is required to start audio); the tone tracks the sliders.
(function audioView() {
  var button = document.getElementById('audio-toggle');

  button.addEventListener('click', function () {
    audio.setMuted(!audio.isMuted());
    var muted = audio.isMuted();
    button.textContent = muted ? 'Sound off' : 'Sound on';
    button.setAttribute('aria-pressed', muted ? 'false' : 'true');
  });
})();

// Render loop: owns sim time and drives the scope. Sim time advances with
// real time; after a throttled tab resumes, at most a small step is
// consumed so the trace resumes consistently instead of jumping.
(function renderLoop() {
  var PERIODS_SHOWN = 4;
  var canvas = document.getElementById('scope');
  var led = document.getElementById('led');
  // willReadFrequently asks for a CPU-backed canvas. Added after an Android
  // Firefox phone drew the scope correctly but did not show it; kept as a
  // precaution, since it has no known downside for a canvas this small.
  var ctx = canvas.getContext('2d', { willReadFrequently: true });
  var sim = Sim.create({ r1: 1000, r2: 100000, c: 1e-5, vcc: 9 });
  var maxStep = 0.1; // seconds of sim time per frame at most

  function currentParams() {
    var si = Main.toSI(Main.sliderValues({
      r1: parseFloat(document.getElementById('r1').value),
      r2: parseFloat(document.getElementById('r2').value),
      cap: parseFloat(document.getElementById('cap').value),
      vcc: parseFloat(document.getElementById('vcc').value),
    }));
    return si;
  }

  // Keep the sim in step with the sliders: re-phase (never reset) whenever
  // a timing component changes, so the trace stays continuous.
  function syncParams() {
    var p = currentParams();
    sim.state(simNow); // sample first so re-phasing knows the current position
    sim.set(p);
    return p;
  }

  var rect = { x: 0, y: 0, w: canvas.width, h: canvas.height };
  var simNow = 0;
  var last = null; // set on the first frame, so no clock read at load

  function frame(nowMs) {
    var dt = last === null ? 0 : Math.min(maxStep, (nowMs - last) / 1000);
    last = nowMs;
    simNow += dt;

    var p = syncParams();
    var s = sim.state(simNow);
    if (s.out) led.classList.add('lit');
    else led.classList.remove('lit');
    // The internal blocks track the same instant the scope draws
    chip.setInternals(Chip.internals(s.vc, p.vcc, s.out));
    // So does the current-flow highlight in the example circuit
    circuit.setPhase(s.out);
    var windowS = Scope.windowSeconds(Sim.frequency(p.r1, p.r2, p.c), PERIODS_SHOWN);
    Scope.draw(ctx, sim, simNow, { rect: rect, windowS: windowS, vcc: p.vcc });

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
