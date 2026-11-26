'use strict';

// Tiny classic script: sets globals the way the page files will,
// one via `var` at top level, one via `window`, so the placeholder
// test can see both write styles surfaced on the sandbox.
var GREETING = 'hello from a classic script';
window.WINDOW_GREETING = 'set via window';
