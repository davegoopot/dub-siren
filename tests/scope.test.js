'use strict';

// Task 4.1 -- red first: scope.js exposes no window-scaling API yet.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadScripts } = require('./load.js');

test('window spans a fixed few periods of the current frequency', () => {
  const sandbox = loadScripts(['scope.js']);
  assert.ok(sandbox.Scope, 'scope.js should expose a Scope global');
  const w = sandbox.Scope.windowSeconds(1.44, 4); // 4 periods at 1.44 Hz
  assert.ok(Math.abs(w - 4 / 1.44) < 1e-9, `expected ${4 / 1.44}s, got ${w}`);
});

test('window adapts when frequency changes', () => {
  const sandbox = loadScripts(['scope.js']);
  assert.ok(sandbox.Scope.windowSeconds(100, 4) < sandbox.Scope.windowSeconds(10, 4),
    'higher frequency must shrink the window');
  assert.ok(Math.abs(sandbox.Scope.windowSeconds(10, 4) - 0.4) < 1e-9, '4 periods at 10 Hz = 0.4 s');
  assert.ok(Math.abs(sandbox.Scope.windowSeconds(0.1, 4) - 40) < 1e-9, '4 periods at 0.1 Hz = 40 s');
});

test('window stays finite at degenerate frequencies', () => {
  const sandbox = loadScripts(['scope.js']);
  assert.ok(Number.isFinite(sandbox.Scope.windowSeconds(0, 4)), 'must be finite at f=0');
  assert.ok(Number.isFinite(sandbox.Scope.windowSeconds(Infinity, 4)), 'must be finite at f=Infinity');
});

test('toPixel maps time and voltage into the plot rectangle', () => {
  const sandbox = loadScripts(['scope.js']);
  const rect = { x: 10, y: 20, w: 400, h: 200 };
  // Compare numbers rather than deep-equal objects: objects created inside
  // the vm sandbox have a different Object.prototype (cross-realm).
  const expectPixel = (t, v, x, y, label) => {
    const p = sandbox.Scope.toPixel(t, v, rect, 4, 9); // window 4 s, vMax 9 V
    assert.ok(Math.abs(p.x - x) < 1e-9 && Math.abs(p.y - y) < 1e-9,
      `${label}: expected (${x}, ${y}), got (${p.x}, ${p.y})`);
  };

  expectPixel(0, 0, 10, 220, 'origin: bottom-left of the plot');
  expectPixel(4, 0, 410, 220, 'window end: bottom-right');
  expectPixel(0, 9, 10, 20, 'full scale: top-left');
  expectPixel(2, 0, 210, 220, 'midpoint in time');
  expectPixel(0, 3, 10, 220 - 200 / 3, 'Vcc/3 reference line height');
  expectPixel(0, 6, 10, 220 - (2 * 200) / 3, '2/3 Vcc reference line height');
});

test('layout gives the output an inset band at the top, clear of the capacitor curve', () => {
  const sandbox = loadScripts(['scope.js']);
  const rect = { x: 0, y: 0, w: 640, h: 360 };
  const areas = sandbox.Scope.layout(rect);
  assert.equal(areas.cap.w, 640, 'capacitor trace keeps the full plot');
  const out = areas.out;
  assert.ok(out.x > rect.x && out.x + out.w < rect.x + rect.w, 'inset from the left and right edges');
  assert.ok(out.y > rect.y, 'inset from the top edge');
  // The capacitor curve lives between 1/3 and 2/3 Vcc, i.e. the middle third
  assert.ok(out.y + out.h < rect.h / 3, `output band must end above the capacitor range, ends at ${out.y + out.h}`);
  assert.ok(out.h >= rect.h * 0.1, 'tall enough to read as a square wave');
});
