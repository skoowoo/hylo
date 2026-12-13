const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup() {
  let writes = 0, scans = 0, observer;
  const frames = [];
  class Element {
    constructor(classes = '', tag = 'div') {
      this.nodeType = 1;
      this.classes = new Set(classes.split(' '));
      this.tag = tag;
      this.attributes = new Set();
      this.children = [];
      this.classList = { contains: name => this.classes.has(name) };
    }
    append(node) { node.parent = this; this.children.push(node); return node; }
    matches(selector) {
      return selector.split(',').some(s => {
        s = s.trim();
        if (s === '*') return true;
        if (s.startsWith('.')) return this.classes.has(s.slice(1));
        if (s.startsWith('[')) return this.hasAttribute(s.slice(1, -1));
        return s === this.tag;
      });
    }
    closest(s) { return this.matches(s) ? this : this.parent ? this.parent.closest(s) : null; }
    querySelectorAll(s) { return this.children.flatMap(n => [...(n.matches(s) ? [n] : []), ...n.querySelectorAll(s)]); }
    querySelector(s) { scans++; return this.querySelectorAll(s)[0] || null; }
    hasAttribute(s) { return this.attributes.has(s); }
    setAttribute(s) { writes++; this.attributes.add(s); }
    removeAttribute(s) { if (this.attributes.delete(s)) writes++; }
    toggleAttribute(s, on) { if (on) this.setAttribute(s); else this.removeAttribute(s); }
  }
  const html = new Element();
  const shell = html.append(new Element('home-shell'));
  shell.append(new Element('home-side')).append(new Element('', 'span'));
  const pane = shell.append(new Element('content-pane'));
  const toolbar = pane.append(new Element('content-pane-tool-bar'));
  const editor = pane.append(new Element('cm-editor'));
  const content = editor.append(new Element('cm-content'));
  const header = shell.append(new Element('home-list-head'));
  header.append(new Element('', 'span'));
  const button = header.append(new Element('', 'button'));
  button.append(new Element('', 'span'));
  const context = {
    __HYLO_PLATFORM__: 'darwin', HTMLElement: Element,
    document: {
      readyState: 'complete', documentElement: html, addEventListener() {},
      querySelector: s => html.querySelector(s), querySelectorAll: s => html.querySelectorAll(s),
    },
    addEventListener() {},
    requestAnimationFrame: fn => frames.push(fn),
    MutationObserver: class { constructor(fn) { observer = fn; } observe() {} },
  };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(__dirname + '/shim.js', 'utf8'), context);
  writes = 0;
  scans = 0;
  return {
    Element, html, shell, editor, content, header, pane, toolbar,
    writes: () => writes, scans: () => scans, pending: () => frames.length,
    mutateAttr: target => observer([{ type: 'attributes', target }]),
    mutateChild: (target, addedNodes = []) => observer([{ type: 'childList', target, addedNodes }]),
    flush: () => { while (frames.length) frames.shift()(); },
  };
}

test('editor DOM churn does not schedule desktop header updates or scan editor subtree', () => {
  const s = setup();
  for (let i = 0; i < 20; i++) {
    const line = s.content.append(new s.Element('cm-line'));
    s.mutateChild(s.content, [line]);
    s.mutateAttr(line);
  }
  assert.equal(s.pending(), 0);
  assert.equal(s.scans(), 0);
  s.flush();
  assert.equal(s.writes(), 0);
});

test('unchanged chrome is not rewritten and new button descendants remain interactive', () => {
  const s = setup();
  s.mutateChild(s.header);
  s.flush();
  assert.equal(s.writes(), 0);
  const label = s.header.append(new s.Element('', 'span'));
  const button = s.header.append(new s.Element('', 'button'));
  const icon = button.append(new s.Element('', 'span'));
  s.mutateChild(s.header, [label, button]);
  s.flush();
  assert.equal(s.writes(), 1);
  assert.equal(label.hasAttribute('data-tauri-drag-region'), true);
  assert.equal(icon.hasAttribute('data-tauri-drag-region'), false);
});

test('editor panel opening still clears and restores its toolbar drag region', () => {
  const s = setup();
  s.pane.classes.add('content-pane-is-opening');
  s.mutateAttr(s.pane);
  s.flush();
  assert.equal(s.toolbar.hasAttribute('data-tauri-drag-region'), false);
  s.pane.classes.delete('content-pane-is-opening');
  s.mutateAttr(s.pane);
  s.flush();
  assert.equal(s.toolbar.hasAttribute('data-tauri-drag-region'), true);
});

test('newly mounted chrome container gets tagged', () => {
  const s = setup();
  const modal = new s.Element('settings-modal');
  const modalHead = modal.append(new s.Element('home-list-head'));
  s.html.append(modal);
  s.mutateChild(s.html, [modal]);
  s.flush();
  assert.equal(modalHead.hasAttribute('data-tauri-drag-region'), true);
});
