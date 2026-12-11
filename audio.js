'use strict';

// Audio feedback. Tasks 9.1-9.2 drive this file: the audible clamp lands as
// a tested pure function before any Web Audio wiring.

var SirenAudio = {};

// Pure: the frequency the tone plays at -- the true simulated frequency
// clamped to the audible range, because the ear cannot follow 0.7 Hz or
// 480 kHz. The readouts always show the unclamped value.
SirenAudio.clamp = function (hz) {
  return Math.min(20000, Math.max(20, hz));
};
