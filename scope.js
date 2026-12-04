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

// Pure: (time, voltage) -> canvas pixel inside the plot rectangle.
// Time runs left to right across the window; voltage runs bottom (0 V)
// to top (vMax), because canvas y grows downward.
Scope.toPixel = function (t, v, rect, windowS, vMax) {
  return {
    x: rect.x + (t / windowS) * rect.w,
    y: rect.y + rect.h - (v / vMax) * rect.h,
  };
};

// Pure: where each trace is drawn. The capacitor trace uses the whole plot
// (0 V at the bottom, Vcc at the top), where it lives between the 1/3 and
// 2/3 Vcc lines. The output gets a band of its own, inset from the top edge
// so no part of its stroke is clipped by the canvas border.
Scope.layout = function (rect) {
  const pad = Math.max(4, Math.round(rect.h * 0.04));
  return {
    cap: rect,
    out: {
      x: rect.x + pad,
      y: rect.y + pad,
      w: rect.w - 2 * pad,
      h: Math.round(rect.h * 0.16),
    },
  };
};

// Pure: one sample of what the scope draws at sim time t -- the capacitor
// voltage and the output level (as a voltage, high = Vcc). Sampling is
// kept separate from drawing so the trace data is plain numbers.
Scope.sample = function (sim, t, vcc) {
  const s = sim.state(t);
  return { vc: s.vc, out: s.out ? vcc : 0 };
};

// Canvas: draw the traces for the window ending at sim time `now`.
// The capacitor curve lives between the dashed 1/3 and 2/3 Vcc lines; the
// output square wave is drawn in its own band at the top (see layout).
Scope.draw = function (ctx, sim, now, opts) {
  const rect = opts.rect;
  const windowS = opts.windowS;
  const vcc = opts.vcc;
  const areas = Scope.layout(rect);

  // An opaque background, so the canvas bitmap is complete on its own
  // rather than depending on the CSS behind it.
  ctx.fillStyle = '#0c0c10';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  // Reference lines at 1/3 and 2/3 Vcc
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(232, 230, 227, 0.35)';
  [vcc / 3, (2 * vcc) / 3].forEach(function (v) {
    const a = Scope.toPixel(0, v, areas.cap, windowS, vcc);
    const b = Scope.toPixel(windowS, v, areas.cap, windowS, vcc);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Trace: sample once per pixel column across the window
  const columns = Math.max(2, Math.floor(rect.w));
  const traces = [
    { key: 'vc', color: '#2fd6c3', area: areas.cap },
    { key: 'out', color: '#ff5533', area: areas.out },
  ];
  traces.forEach(function (trace) {
    ctx.strokeStyle = trace.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= columns; i++) {
      const across = (i / columns) * windowS; // position within the window
      const t = now - windowS + across; // the sim time it stands for
      const v = Scope.sample(sim, t, vcc)[trace.key];
      const p = Scope.toPixel(across, v, trace.area, windowS, vcc);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  });
};
