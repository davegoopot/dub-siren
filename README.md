# dub-siren — 555 Astable Sandbox

A zero-build sandbox for experimenting with the 555 timer in astable mode.
Drag the component sliders and watch — and hear — what the timing math does.

## What you get

- **Controls**: logarithmic sliders for R1, R2, C and a linear slider for Vcc;
  the values shown are exactly the values simulated, snapped to two
  significant figures
- **Live scope**: the capacitor voltage bouncing between 1/3 and 2/3 Vcc
  and the output square wave, in a window scaled to a few periods
- **Readouts**: the true frequency (`f = 1.44 / ((R1 + 2·R2)·C)`) and duty
  cycle (`D = (R1 + R2) / (R1 + 2·R2)`), updating as the sliders move
- **The chip**: the DIP-8 pinout in datasheet order with plain-language
  labels — tap any pin for a paragraph explaining what it is for
- **See inside**: a toggle revealing the two comparators, the SR flip-flop
  and the discharge transistor, state-colored as the simulation runs
- **Example circuit**: a wiring diagram of the astable circuit being
  simulated with a numbered plain-language wiring list, and current-flow
  highlighting that shows where the current goes while the capacitor
  charges and discharges
- **Sound**: a tone tracking the simulated frequency, muted by default and
  clamped to the audible range (about 20 Hz–20 kHz) while the readouts keep
  showing the true value

## Run it locally

There is nothing to build. Open `index.html` straight from disk in any
browser — the page uses classic script tags and no fetches, so `file://`
just works:

    open index.html          # or double-click it in your file manager

Or serve the directory statically, e.g.:

    python3 -m http.server 8000

then visit <http://localhost:8000>. Any static file server will do.

## Run the tests

The suite uses Node's built-in test runner and nothing else — no
dependencies, no install step:

    node --test tests/

`tests/load.js` evaluates the exact classic scripts the page loads inside a
`node:vm` sandbox seeded with minimal browser stubs, so the physics, the
pin data and the pure UI derivations are all tested headlessly.
Browser-only behavior (layout, animation sync, actual sound) is covered by
the manual checks in the task list.

## Deploy to GitHub Pages

The repo is already a static site — `index.html` plus classic scripts and
one stylesheet at the root. In GitHub: Settings → Pages → deploy from the
branch of your choice, folder `/ (root)`. No build action needed. Audio
stays silent until the user unmutes it, so autoplay policies are not an
issue.
