# Tasks

Every behavior below is built one red-green-refactor cycle at a time: write the smallest failing test that expresses the next behavior, run `node --test tests/` and watch it fail (red), write the minimal code that makes it pass (green), refactor to remove duplication, and keep the whole suite green before moving on. The task list doubles as the test list: when a cycle reveals a missing behavior, add it here before implementing it. Tasks marked (manual) verify something a headless runner cannot see; they still come after their driving logic is green.

## 1. Test harness

- [x] 1.1 Create `tests/load.js` that takes a list of classic script files, evaluates them in dependency order in a `node:vm` sandbox seeded with minimal browser stubs (`window`, `document`, canvas, `AudioContext`), Node built-ins only; verify with a placeholder test loading a tiny fixture script that sets a global, and that `node --test tests/` passes
- [x] 1.2 Prove the red signal works: add a temporary test asserting a global that does not exist, verify `node --test tests/` fails with a clear error, then delete it and verify the suite is green again

## 2. Page shell and styling

- [x] 2.1 Create `index.html` with layout regions (controls, chip diagram, scope, readouts, audio toggle) and `style.css`, with classic `<script src>` tags in dependency order; verify the page opens from `file://` with no console errors and a sensible layout (manual)

## 3. Simulation engine

- [x] 3.1 Red then green: test that for R1=1k, R2=100k, C=10uF the sim reports approximately 0.7164 Hz (the spec scenario); watch it fail because `sim.js` has no frequency API, then implement the minimal `f = 1.44 / ((R1+2R2)C)` in `sim.js` and re-run to green
- [x] 3.2 Red then green: test duty `D = (R1+R2)/(R1+2R2)` for several R/C pairs including the ~0.50 spec scenario; then the minimal implementation to pass
- [x] 3.3 Red then green: test that charging from Vcc/3 reaches 2/3 Vcc exactly at `t = ln(2)*(R1+R2)C` and discharging from 2/3 Vcc reaches Vcc/3 exactly at `t = ln(2)*R2*C`; implement the two exponential equations
- [x] 3.4 Red then green: test a full sampled period - output high for `ln(2)*(R1+R2)C`, low for `ln(2)*R2*C`, in that order, cap voltage always within [Vcc/3, 2/3 Vcc]; implement the phase machine with threshold-crossing clamping and sub-cycle time carry
- [x] 3.5 Red then green: test that changing R1/R2/C mid-cycle re-phases proportionally instead of resetting (sim time decoupled); implement re-phasing
- [x] 3.6 Red then green: test degenerate-but-legal values (R2 -> 0, R1 -> 0, extreme C) produce finite frequency and bounded voltages with no NaN; add guards as each failure reveals one
- [x] 3.7 Add R1, R2, C, Vcc sliders in `main.js` wired to the sim with live frequency/duty readouts; verify dragging any slider updates the readouts immediately without restarting the sim (manual) and the suite stays green

## 4. Waveform display

- [x] 4.1 Red then green: test the pure window-scaling function - the time window spans a fixed few periods of the current frequency and adapts when frequency changes; minimal implementation
- [x] 4.2 Implement `scope.js` canvas rendering of cap voltage and output traces with 1/3 and 2/3 Vcc reference lines sized by 4.1's window; verify the cap trace visibly bounces between the reference lines in sync with the output (manual)
- [x] 4.3 Add the LED indicator lit while output is high; verify a slow (>0.5 s period) setup produces a visible blink and readouts still show the true frequency (manual)
- [x] 4.4 Red then green: test the pin data - 8 pins in datasheet order (GND, TRIG, OUT, RESET, CTRL, THRES, DISCH, VCC), each with a standard and plain-language name; implement `chip.js` pin data to pass
- [x] 4.5 Implement `chip.js` SVG chip diagram as a black box rendering the pin data; verify all pins render matching the datasheet pinout order (manual)

## 5. Example circuit

- [x] 5.1 Red then green: test the wiring of the example circuit - it describes the standard astable connections (R1 from the positive supply to pin 7, R2 from pin 7 to pin 6, pin 2 joined to pin 6, C from pin 6 to 0 V, pins 8 and 4 to the positive supply, pin 1 to 0 V, the LED on pin 3), it accounts for every pin, and each wiring step names its pins by number and standard name; implement the wiring data in `circuit.js`
- [x] 5.2 Red then green: test that the example circuit view draws a label for every part and pin and lists every wiring step, and that the part values it shows are the ones set by the sliders; implement the drawing and the page wiring in `circuit.js` and `main.js`
- [x] 5.3 Verify on a phone that every wire and label in the example circuit is legible, that the wiring list is readable, and that the values change as the sliders move (manual)

## 6. Pin explanations

- [x] 6.1 Red then green: test that every pin has an explanation - a paragraph in plain language that says what the pin is for and what it does in the example circuit; add the explanation text to the pin data in `chip.js`
- [x] 6.2 Red then green: test selecting a pin - only the selected pin is marked, selecting another pin moves the mark, selecting no pin clears it, and choosing the marked pin again clears it; tapping a pin's row, or pressing Enter or Space on it, selects it; implement in `chip.js`
- [x] 6.3 Red then green: test the balloon on the page - none is shown when the page loads, choosing a pin shows a balloon headed with the pin's number and name and its explanation, choosing another pin switches it, and choosing the same pin again hides it; implement in `main.js` and `index.html`
- [x] 6.4 Verify on a phone that pins are easy to tap, the balloon is readable, and the hint is shown (manual)

## 7. See-inside view

- [x] 7.1 Red then green: test the internals derivation - threshold comparator trips above 2/3 Vcc, trigger comparator below 1/3 Vcc, flip-flop follows the output arc, discharge transistor conducts exactly during discharge; implement as pure functions
- [x] 7.2 Add the "See inside" toggle revealing comparators, SR flip-flop, and discharge transistor, state-colored per frame from 7.1's derivations; verify internals animate in sync with the cap trace at a slow frequency and hide when toggled off (manual)

## 8. Current flow

- [x] 8.1 Red then green: test the current paths per phase - while the output is high, current flows from +V through R1 and R2 into C with nothing through pin 7; while the output is low, current flows out of C through R2 and pin 7 to ground with nothing from the supply; implement as a pure function
- [x] 8.2 Highlight the conducting path in `circuit.js` - wires plus direction arrows, marked per frame by the render loop; verify at a slow frequency the highlight switches direction in sync with the cap trace and the LED (manual)

## 9. Audio feedback

- [x] 9.1 Red then green: test the audible clamp - below 20 Hz maps to 20, above 20 kHz maps to 20000, in-range values pass through; minimal implementation
- [x] 9.2 Implement `audio.js`: single OscillatorNode created on first unmute, muted by default, retuned via `setTargetAtTime` from the clamp; verify no sound on load, tone starts only after unmute, and pitch follows slider changes while the readout shows the unclamped value (manual)
- [ ] 9.3 Red then green: test the logarithmic slider mapping - slider positions map exponentially onto R1, R2 and C, each value snaps to two significant figures so the readout is exactly what is simulated, Vcc stays linear, and the defaults stay 1 kΩ, 100 kΩ, 10 µF and 9 V; rewire the sliders and their readouts; verify dragging C sweeps smoothly across the audible band with the readouts following (manual)

## 10. Integration and delivery

- [ ] 10.1 Exercise the full page end to end (file:// and a served static copy): adjust all sliders across extremes, toggle see-inside, toggle audio, confirm no console errors; verify `node --test tests/` is fully green and each scenario in `specs/*/spec.md` is observably satisfied
- [ ] 10.2 Update README with what the tool is, how to run it locally, how to run the tests (`node --test tests/`), and a GitHub Pages deployment note; verify instructions work as written

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
