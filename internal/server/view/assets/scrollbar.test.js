// Run with: node --test internal/server/view/assets/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, 'scrollbar.js'), 'utf8');

function createClassList() {
  const set = new Set();
  return {
    add(...names) { names.forEach((n) => set.add(n)); },
    remove(...names) { names.forEach((n) => set.delete(n)); },
    contains(n) { return set.has(n); },
  };
}

function createElement(tag) {
  const listeners = new Map();
  const el = {
    tagName: tag.toUpperCase(),
    nodeType: 1,
    className: '',
    classList: createClassList(),
    style: {},
    hidden: false,
    isConnected: true,
    children: [],
    parentNode: null,
    nextSibling: null,
    offsetTop: 0,
    offsetLeft: 0,
    clientTop: 0,
    clientLeft: 0,
    clientWidth: 0,
    clientHeight: 0,
    scrollHeight: 0,
    scrollTop: 0,
    setAttribute() {},
    appendChild(child) {
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    after(node) {
      node.parentNode = el.parentNode;
      el.nextSibling = node;
    },
    contains(target) {
      if (target === el) return true;
      return el.children.some((c) => c.contains(target));
    },
    closest(sel) {
      if (sel === '.overlay-scroll' && el.classList.contains('overlay-scroll')) return el;
      return el.parentNode && el.parentNode.closest ? el.parentNode.closest(sel) : null;
    },
    getBoundingClientRect() {
      return { left: el.offsetLeft, top: el.offsetTop, width: el.clientWidth, height: el.clientHeight };
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event) {
      (listeners.get(type) || []).forEach((fn) => fn(event));
    },
  };
  return el;
}

function createEnv() {
  const docListeners = new Map();
  const winListeners = new Map();
  const observers = [];
  let createdBar = null;

  class MockResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.targets = new Set();
      observers.push(this);
    }
    observe(el) { this.targets.add(el); }
    unobserve(el) { this.targets.delete(el); }
    trigger() { this.cb(); }
  }

  const document = {
    createElement(tag) {
      const el = createElement(tag);
      if (!createdBar) createdBar = el;
      return el;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatch(type, event) {
      (docListeners.get(type) || []).forEach((fn) => fn(event));
    },
  };

  const window = {
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatch(type, event) {
      (winListeners.get(type) || []).forEach((fn) => fn(event));
    },
  };

  vm.runInNewContext(src, {
    window,
    document,
    ResizeObserver: MockResizeObserver,
    CustomEvent,
    getComputedStyle: (el) => ({ flexDirection: el.direction || 'column' }),
    setTimeout,
    clearTimeout,
  });

  return {
    window,
    document,
    get bar() { return createdBar; },
    triggerResize() { observers.forEach((o) => o.trigger()); },
  };
}

function makePane({ width = 500, height = 600, scrollHeight = 1400 } = {}) {
  const pane = createElement('div');
  pane.classList.add('overlay-scroll');
  pane.clientWidth = width;
  pane.clientHeight = height;
  pane.scrollHeight = scrollHeight;
  return pane;
}

test('clears is-hot when pointer moves off the edge without bar pointerleave', () => {
  const env = createEnv();
  const pane = makePane({ width: 500 });
  const outside = createElement('div');

  env.document.dispatch('pointermove', { pointerType: 'mouse', target: pane, clientX: 495 });
  assert.equal(env.bar.classList.contains('is-hot'), true);
  assert.equal(env.bar.style.left, '490px');

  env.document.dispatch('pointermove', { pointerType: 'mouse', target: outside, clientX: 520 });
  assert.equal(env.bar.classList.contains('is-hot'), false);
});

test('keeps is-hot while pointer moves over the bar itself', () => {
  const env = createEnv();
  const pane = makePane({ width: 500 });

  env.document.dispatch('pointermove', { pointerType: 'mouse', target: pane, clientX: 495 });
  assert.equal(env.bar.classList.contains('is-hot'), true);

  const thumb = env.bar.children[0];
  env.document.dispatch('pointermove', { pointerType: 'mouse', target: thumb, clientX: 495 });
  assert.equal(env.bar.classList.contains('is-hot'), true);
});

test('repositions bar and clears is-hot when pane widens after closing editor', () => {
  const env = createEnv();
  const pane = makePane({ width: 500, height: 600, scrollHeight: 1400 });

  env.document.dispatch('pointermove', { pointerType: 'mouse', target: pane, clientX: 495 });
  assert.equal(env.bar.style.left, '490px');
  assert.equal(env.bar.classList.contains('is-hot'), true);

  // Initial ResizeObserver notification at unchanged width must not drop is-hot.
  env.triggerResize();
  assert.equal(env.bar.classList.contains('is-hot'), true);

  // Editor pane closes and list pane expands to full width.
  pane.clientWidth = 1000;
  env.triggerResize();
  assert.equal(env.bar.style.left, '990px');
  assert.equal(env.bar.classList.contains('is-hot'), false);
});

test('hides bar and clears is-hot when widening removes overflow', () => {
  const env = createEnv();
  const pane = makePane({ width: 500, height: 600, scrollHeight: 1000 });

  env.document.dispatch('pointermove', { pointerType: 'mouse', target: pane, clientX: 495 });
  assert.equal(env.bar.hidden, false);
  assert.equal(env.bar.classList.contains('is-hot'), true);

  pane.clientWidth = 1000;
  pane.scrollHeight = 500;
  env.triggerResize();
  assert.equal(env.bar.hidden, true);
  assert.equal(env.bar.classList.contains('is-hot'), false);
});

test('clears is-hot on document pointerleave and window blur', () => {
  const env = createEnv();
  const pane = makePane({ width: 500 });

  env.document.dispatch('pointermove', { pointerType: 'mouse', target: pane, clientX: 495 });
  assert.equal(env.bar.classList.contains('is-hot'), true);
  env.document.dispatch('pointerleave', {});
  assert.equal(env.bar.classList.contains('is-hot'), false);

  env.document.dispatch('pointermove', { pointerType: 'mouse', target: pane, clientX: 495 });
  assert.equal(env.bar.classList.contains('is-hot'), true);
  env.window.dispatch('blur', {});
  assert.equal(env.bar.classList.contains('is-hot'), false);
});


test('tracks chat origin changes without reattaching the scrollbar', () => {
  const env = createEnv();
  const pane = makePane({ height: 600, scrollHeight: 1400 });
  pane.direction = 'column-reverse';
  pane.scrollTop = -200;
  env.document.dispatch('scroll', { target: pane });
  const thumb = env.bar.children[0];
  const position = thumb.style.transform;
  assert.equal(position, 'translate3d(0,257px,0)');

  pane.direction = 'column';
  pane.scrollTop = 600;
  env.document.dispatch('scroll', { target: pane });
  assert.equal(thumb.style.transform, position);

  env.bar.setPointerCapture = () => {};
  pane.dispatchEvent = () => {};
  pane.getBoundingClientRect = () => ({ top: 0 });
  thumb.getBoundingClientRect = () => ({ top: 257, height: 257 });
  env.bar.dispatch('pointerdown', { button: 0, target: thumb, pointerId: 1, clientY: 257 });
  env.bar.dispatch('pointermove', { clientY: 0 });
  assert.equal(pane.scrollTop, 0);
  pane.direction = 'column-reverse';
  env.bar.dispatch('pointermove', { clientY: 0 });
  assert.equal(pane.scrollTop, -800);
  env.bar.dispatch('pointerup', {});
});
