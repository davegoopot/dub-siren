'use strict';

// Task 9.1 -- red first: audio.js exposes no clamp yet.
// The tone is clamped to the audible range; the readouts always show the
// true, unclamped frequency.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

test('the audible clamp: below 20 Hz maps to 20, above 20 kHz to 20000, in-range passes through', () => {
  const sandbox = loadScripts(['audio.js']);
  assert.ok(sandbox.SirenAudio, 'audio.js should expose a SirenAudio global');
  const clamp = (hz) => sandbox.SirenAudio.clamp(hz);
  // Below the floor -- including the sandbox's default 0.7 Hz -- maps to 20
  assert.equal(clamp(0.7164), 20, 'the default sandbox frequency is lifted to the audible floor');
  assert.equal(clamp(10), 20, 'a 10 Hz tone is below hearing');
  assert.equal(clamp(19.999), 20, 'just below the floor maps to 20');
  // In range: passes through unchanged
  assert.equal(clamp(20), 20, '20 Hz is in range');
  assert.equal(clamp(440), 440, 'concert A passes through');
  assert.equal(clamp(20000), 20000, '20 kHz is in range');
  // Above the ceiling maps to 20000
  assert.equal(clamp(20000.001), 20000, 'just above the ceiling maps to 20000');
  assert.equal(clamp(480000), 20000, 'the sliders can reach hundreds of kHz');
});
