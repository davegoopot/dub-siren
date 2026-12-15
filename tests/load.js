'use strict';

// Zero-dependency loader for the classic script files the page ships.
// Each file listed is evaluated in order inside a `node:vm` sandbox seeded
// with minimal browser stubs, so tests exercise the exact files the
// browser loads. Node built-ins only.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeParamStub() {
  return {
    value: 0,
    setValueAtTime() {},
    setTargetAtTime() {},
    linearRampToValueAtTime() {},
  };
}

// A class list that remembers its names, like the real DOM one.
function makeClassList() {
  const names = new Set();
  return {
    add(...list) { list.forEach((n) => names.add(n)); },
    remove(...list) { list.forEach((n) => names.delete(n)); },
    toggle(name, force) {
      const on = force === undefined ? !names.has(name) : !!force;
      if (on) names.add(name); else names.delete(name);
      return on;
    },
    contains(name) { return names.has(name); },
  };
}

function makeElementStub(props) {
  const listeners = {};
  return Object.assign({
    style: {},
    dataset: {},
    textContent: '',
    innerHTML: '',
    value: '',
    children: [],
    classList: makeClassList(),
    // Event handlers are kept, and dispatch(type) runs them, so tests can
    // act like a user (for example, moving a slider fires 'input').
    addEventListener(type, handler) {
      (listeners[type] = listeners[type] || []).push(handler);
    },
    removeEventListener() {},
    dispatch(type, event) {
      (listeners[type] || []).forEach((handler) => handler(Object.assign({ type }, event)));
    },
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    appendChild(child) { this.children.push(child); return child; },
    removeChild() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; },
  }, props || {});
}

function makeCanvasStub() {
  const context2d = {
    lineWidth: 1,
    strokeStyle: '',
    fillStyle: '',
    font: '',
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    rect() {},
    stroke() {},
    fill() {},
    closePath() {},
    save() {},
    restore() {},
    scale() {},
    translate() {},
    setLineDash() {},
    fillText() {},
    createLinearGradient() { return { addColorStop() {} }; },
  };
  const canvas = Object.assign(makeElementStub(), {
    width: 300,
    height: 150,
    getContext(kind) { return kind === '2d' ? context2d : null; },
  });
  context2d.canvas = canvas;
  return canvas;
}

class StubAudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = 'suspended';
    this.destination = makeElementStub();
  }
  createOscillator() {
    return {
      type: 'sine',
      frequency: makeParamStub(),
      connect(node) { return node; },
      start() {},
      stop() {},
    };
  }
  createGain() {
    return {
      gain: makeParamStub(),
      connect(node) { return node; },
      disconnect() {},
    };
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
}

// Initial slider values, mirroring the value="..." attributes in index.html
// so the harness starts from the same page defaults as the browser. R1, R2
// and C carry logarithmic positions (main.js maps them to values); Vcc's
// value is its voltage.
const PAGE_DEFAULTS = { r1: '0', r2: '740.8', cap: '800', vcc: '9' };

function makeDocumentStub() {
  const elements = new Map(); // one element per id, as on a real page
  const doc = {
    getElementById(id) {
      if (!elements.has(id)) {
        elements.set(id, id === 'scope' ? makeCanvasStub()
          : makeElementStub(id in PAGE_DEFAULTS ? { value: PAGE_DEFAULTS[id] } : undefined));
      }
      return elements.get(id);
    },
    querySelector() { return makeElementStub(); },
    querySelectorAll() { return []; },
    createElement(tag) { return tag === 'canvas' ? makeCanvasStub() : makeElementStub(); },
    createElementNS() { return makeElementStub(); },
    addEventListener() {},
    body: makeElementStub(),
  };
  return doc;
}

// Evaluates classic script files in the given (dependency) order inside a
// browser-like sandbox and returns the sandbox object, whose properties are
// the globals the loaded scripts created.
// Observable stubs for tests that need to drive the page:
//   sandbox.__raf      -- requestAnimationFrame callbacks queued by the page
//   sandbox.__timers   -- setTimeout callbacks queued by the page
function loadScripts(files, options) {
  const root = (options && options.root) || process.cwd();
  const raf = [];
  const sandbox = {
    console,
    performance: { now: () => Date.now() },
    setTimeout() { return 0; },
    clearTimeout() {},
    requestAnimationFrame(cb) { raf.push(cb); return raf.length; },
    cancelAnimationFrame() {},
    document: makeDocumentStub(),
    AudioContext: StubAudioContext,
  };
  sandbox.__raf = raf;
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  for (const file of files) {
    const source = fs.readFileSync(path.resolve(root, file), 'utf8');
    vm.runInContext(source, sandbox, { filename: file });
  }
  return sandbox;
}

module.exports = { loadScripts };
