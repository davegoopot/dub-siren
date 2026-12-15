# Design

## Context

Greenfield repo: no application code exists, only a README and the OpenSpec scaffolding. The product locked in during exploration is a single-page astable 555 sandbox (see proposal.md), so there are no integration constraints beyond the zero-build, static-hosting requirements.

## Goals / Non-Goals

**Goals:**
- A single render loop that all views consume: one simulation state per frame, drawn by the scope, chip diagram, LED, and readouts
- Physically faithful astable math, cheap enough to run at 60 fps on modest hardware
- A page that works when opened directly from disk (`file://`) and on GitHub Pages

**Non-Goals:**
- Monostable or bistable modes, SPICE-level accuracy, tolerances/E12 series realism
- Any persistence of user settings, analytics, or server components

## Decisions

**Zero-build, hand-written classic scripts.**
`index.html` + `main.js` + a few small plain-JavaScript files (`sim.js`, `scope.js`, `chip.js`, `circuit.js`, `audio.js`, `style.css`) loaded via classic `<script src>` tags in dependency order (`sim.js`, `scope.js`, `chip.js`, `circuit.js`, `audio.js`, then `main.js` last), each exposing its small API as a single global (e.g., `Sim`, `Scope`, `Chip`, `Circuit`, `SirenAudio`) that `main.js` wires together.
*Why not Vite/a framework:* the state model is one small object updated per frame; a reactive framework adds a toolchain for no benefit. *Why not a single giant file:* separate files keep the sim math hackable for novices reading the repo. *Why not ES modules:* `<script type="module">` is CORS-blocked when the page is opened from `file://` in Chrome-based browsers (Firefox blocks module imports there too), which would break the open-from-disk requirement; classic script tags work everywhere with no build step.

**Analytic simulation, not numeric integration.**
Compute the capacitor voltage analytically from the exponential charge/discharge equations against the phase of the current cycle:
- charging: `Vc(t) = Vcc - (Vcc - Vcc/3) * e^(-t / ((R1+R2) * C))` (cap charges through R1+R2)
- discharging: `Vc(t) = (2/3 Vcc) * e^(-t / (R2 * C))`
When a voltage step from `requestAnimationFrame` would cross a threshold, clamp to the threshold, flip the output state, and carry the remaining time into the next sub-cycle. This survives arbitrary frame rates and slow oscillations (a 0.1 Hz blink still shows correct phase minutes in) without accumulating drift. With these equations the crossings sit at `t = ln(2) * (R1+R2) * C` (charging) and `t = ln(2) * R2 * C` (discharging), so the emergent period is `ln(2) * (R1+2R2) * C`, matching the `f = 1.44 / ((R1 + 2*R2) * C)` readout the specs require.
*Alternative rejected:* fixed dt steps (drifts, or needs catch-up loops).

**SVG for the circuit/chip diagram, Canvas for the scope traces.**
SVG suits the chip view: boxes, pins, and wires that need hover/labels and discrete state coloring (comparator tripping, flip-flop, transistor), plus the "see inside" show/hide is pure DOM. Canvas suits the continuous scrolling traces. Two renderers, one render call per frame.

**The example circuit is a second diagram, drawn as a schematic with its own wiring list.**
*Context:* Feedback on the pinout diagram (task 4.5) was that the pin labels are legible but still leave a novice unsure what to connect to each pin. The pinout follows the package order, which the specification requires so a learner can match a real chip, and the space beside its pins is already used by the pin names and labels.
*Options considered:* (1) add a connection note to each pin on the pinout diagram; (2) a separate wiring diagram in the usual schematic arrangement, with a numbered wiring list; (3) replace the pinout with the wiring diagram.
*Choice:* option 2. Option 1 keeps the package order, so wires from the parts to the pins would cross, and it crowds labels that are already small on a phone. Option 3 would drop the datasheet pinout the specification asks for.
*Consequences:* the page gains a second drawing and a list that must stay legible on a phone. The list carries the step-by-step meaning and the diagram shows the shape of the circuit. Because the diagram shows the slider values, it also shows which component each slider controls. A new file, `circuit.js`, holds the wiring data and the drawing and is built like `chip.js`: data and pure helpers tested headlessly, SVG assembled with `createElementNS`, mounted by `main.js`, and no DOM access at load. The 555 is drawn as a block whose pins are placed for clear wiring rather than in package order; every pin still shows its number and standard name.

**Pin explanations appear in a balloon below the chip drawing, and a pin's whole row is its hit target.**
*Context:* A paragraph does not fit inside the chip drawing at phone size, and a pin's stub is only a few pixels wide there.
*Options considered:* (1) a speech bubble drawn inside the SVG beside the pin; (2) a callout box below the drawing, with the selected pin highlighted in the drawing; (3) a separate page or dialog for each pin.
*Choice:* option 2. Option 1 would either cover the drawing or shrink the text below a readable size. Option 3 takes the explanation away from the pin it describes.
*Consequences:* the chip panel grows while an explanation is open. Each pin is drawn as a group holding its stub, number, name and label, plus an invisible hit area covering the pin's row, so the whole row answers a tap or click; the group is focusable and answers Enter and Space. The explanation text lives beside the pin data in `chip.js`. `chip.js` keeps the selection (choosing the marked pin again clears it) and reports each change to `main.js`, which shows or hides the balloon. Nothing is selected when the page loads, and a hint under the chip title says the pins can be tapped.

**Current flow highlighting: the conducting path per phase, derived from the output state and drawn on the example circuit.**
*Context:* The wiring diagram is static, so a novice cannot see which way current flows around the timing network, or that charging and discharging take different paths — into the capacitor through R1 and R2 while the output is high, back out through R2 and pin 7 while it is low.
*Options considered:* (1) animate moving dashes along the conducting wires; (2) color the conducting wires and add direction arrows, switched per phase; (3) a separate diagram for each phase.
*Choice:* option 2. Option 1 is attractive but becomes visual noise at phone size and adds per-frame path bookkeeping for no extra meaning; option 3 duplicates the diagram. The conducting path is a pure function of the output state (which connections carry current in each phase), tested headlessly like the internals derivation; `circuit.js` marks the conducting wires and their arrows with a per-frame class, in the same style as the see-inside blocks, fed by the render loop.
*Consequences:* the example circuit's wires gain two states, colored per frame in sync with the scope; a wire carries current or it does not, so no speed or magnitude is implied. Manual verification at a slow frequency confirms the highlight switches direction with the cap trace and the LED.

**Logarithmic sliders for the timing components, values snapped to two significant figures.**
*Context:* Linear sliders spend their travel badly: C spans five decades (0.001 µF to 100 µF), so nearly all of its range is sub-audible and the audible band is a few pixels wide -- pitch is impossible to aim at, which the audio task's manual check made obvious.
*Options considered:* (1) finer linear steps on C and R2; (2) logarithmic position-to-value mapping for R1, R2 and C; (3) a dedicated frequency slider.
*Choice:* option 2. Option 1 fights the hyperbolic frequency curve instead of removing it, and option 3 hides the component values the sandbox exists to teach. Each timing slider position (0-1000) maps exponentially onto its value, so equal travel means an equal ratio and every decade of frequency gets the same slider width. Values snap to two significant figures, so readouts stay clean numbers (`1.9 kΩ`, `0.0032 µF`) and the value shown is exactly the value simulated. Vcc stays linear: it sets voltage levels, not timing. The defaults stay 1 kΩ, 100 kΩ, 10 µF and 9 V.
*Consequences:* The sliders' `value` attributes become positions, not component values; the test harness's page defaults follow. Component values are no longer round in general (the snap keeps them close). The mapping is a pure function tested headlessly before any slider rewiring.

**Web Audio: one persistent oscillator, retuned on parameter changes.**
Create a single `OscillatorNode` through a `GainNode` once on first unmute (browser gesture requirement). Slider changes just update `oscillator.frequency.setTargetAtTime(...)`.
Readouts always show the true `f = 1.44 / ((R1 + 2*R2) * C)`; the tone is clamped to ~20 Hz–20 kHz. Alternatives (gating a square-wave buffer per cycle) rejected as needless for the learning goal: hearing pitch track the math is the point.

**Simulation time decoupled from wall time.**
The sim exposes `state(t)` where `t` is sim time; a parameter change re-phases proportionally so the user sees continuity rather than a reset.

**Behavior lands test-first, one red-green-refactor cycle at a time.**
The task list doubles as the test list: one smallest failing test per behavior, watch it fail, write the minimal code that makes it pass, refactor to remove duplication, and keep the suite green before starting the next cycle. Cycles are ordered so each one needs only what earlier cycles proved; a cycle that reveals a missing behavior adds it to the task list before it is implemented.
*Alternative rejected:* writing the implementation first and adding tests after does not prove the tests can fail, and leaves the analytic math unexercised while it is being written.

**Zero-dependency harness: `node --test` plus a sandboxed loader for the classic scripts.**
`tests/load.js` reads the classic script files in dependency order and evaluates them in a `node:vm` context seeded with minimal browser stubs (`window`, `document`, canvas, `AudioContext`), so the exact files the browser loads are exercised headlessly via `node --test tests/`, using Node built-ins only. Browser-only properties (layout, animation sync, actual sound) stay manually verified in the integration tasks.
*Why not jsdom/Vitest/Playwright:* each adds dependencies or a toolchain, breaking the zero-dependency, zero-build posture; the sim and the pure derivations (window scaling, pin data, internals state, the audible clamp) are small enough for Node built-ins.

## Risks / Trade-offs

- [Very low frequencies demand long traces] -> the scope shows a fixed time window (a few periods) and rescales its time axis to the current frequency, rather than scrolling at real-time rate for 0.1 Hz
- [Very high frequencies alias in the display] -> the scope is a teaching tool; when periods fall below the pixel clock the trace degrades gracefully (fast toggling looks fast), readouts stay exact
- [Browser tab throttling pauses `requestAnimationFrame`] -> on resume, recompute sim time from `performance.now()` deltas with a cap (e.g., skip at most a few seconds), so the trace resumes consistently
- [`file://` restriction bugs] -> no fetch/XHR of local assets at runtime and no ES module scripts (`type="module"` is CORS-blocked from `file://`); all scripts are classic tags with relative `src`, all extras inlined
- [Top-level DOM access would break headless loading] -> sim.js, scope.js, chip.js, circuit.js, and audio.js expose init functions called by main.js rather than touching the DOM at load time; main.js stays under manual end-to-end coverage

## Migration Plan

All new files; nothing to migrate or roll back — revert = delete the new files.
