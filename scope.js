'use strict';

// Scope rendering. Tasks 4.1-4.2 drive this file via failing tests first;
// the window-scaling logic lands as pure functions before any canvas work.

var Scope = {};

// Pure: the time window the scope shows -- a fixed number of periods of
// the current frequency. Degenerate frequencies (0, Infinity, NaN) fall
// back to a sane default so the scope always has a finite, drawable window.
Scope.windowSeconds = function (hz, periods) {
  if (!(hz > 0) || !Number.isFinite(hz)) return periods; // default: as if 1 Hz
  return periods / hz;
};
