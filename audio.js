'use strict';

// Audio feedback. Tasks 9.1-9.2 drive this file: the audible clamp landed
// as a tested pure function; this wiring plays it through Web Audio.

var SirenAudio = {};

// Pure: the frequency the tone plays at -- the true simulated frequency
// clamped to the audible range, because the ear cannot follow 0.7 Hz or
// 480 kHz. The readouts always show the unclamped value.
SirenAudio.clamp = function (hz) {
  return Math.min(20000, Math.max(20, hz));
};

// Web Audio: one persistent oscillator through a gain node, created on the
// first unmute (a user gesture must unlock audio, and nothing should play
// on load). Muted by default. Slider changes retune it via
// setTargetAtTime so the pitch glides, always from the clamp, while the
// readouts keep showing the true, unclamped frequency.
SirenAudio.create = function () {
  var ctx = null; // built once, on the first unmute
  var osc = null;
  var gain = null;
  var muted = true;
  var hz = 0; // the true frequency, kept for when the oscillator is built

  function build() {
    ctx = new AudioContext();
    osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = SirenAudio.clamp(hz);
    gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    if (ctx.state === 'suspended') ctx.resume();
  }

  return {
    isMuted: function () {
      return muted;
    },
    setMuted: function (nowMuted) {
      muted = nowMuted;
      if (!muted && !ctx) build();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      gain.gain.setTargetAtTime(muted ? 0 : 0.2, ctx.currentTime, 0.05);
    },
    setFrequency: function (trueHz) {
      hz = trueHz;
      if (!ctx) return;
      osc.frequency.setTargetAtTime(SirenAudio.clamp(hz), ctx.currentTime, 0.05);
    },
  };
};
