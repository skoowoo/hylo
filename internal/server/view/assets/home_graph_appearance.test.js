const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function environment() {
  let channel = 113;
  const reads = [];
  const ctx = {
    localStorage: {getItem() { return null; }},
    document: {documentElement: {}},
    getComputedStyle: () => ({getPropertyValue: () => 'oklch(0.5 0.1 145)'}),
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + '/home_graph.js', 'utf8'), ctx);
  ctx.__hyloGraphCssColor = (token, fallback, alpha = 1) => {
    reads.push(token);
    return `rgba(${channel},148,107,${alpha})`;
  };
  return {graph: ctx.homeGraphMixin(), reads, setChannel(value) { channel = value; }};
}

test('graph node fills and strokes use the CSS color adapter for every palette token', () => {
  const {graph, reads} = environment();
  graph._readGraphColors();
  assert.equal(new Set(reads).size, 11);
  for (const mode of ['type', 'cluster']) {
    graph.graphColorMode = mode;
    const colors = graph._nodeColors('person', 0, 2);
    assert.equal(colors.fill, 'rgba(113,148,107,0.3)');
    assert.equal(colors.stroke, 'rgba(113,148,107,1)');
  }
});

test('reloading a palette replaces both node colors after a theme change', () => {
  const {graph, setChannel} = environment();
  graph._readGraphColors();
  graph.graphColorMode = 'type';
  assert.equal(graph._nodeColors('person', 0, 2).fill, 'rgba(113,148,107,0.3)');
  setChannel(42);
  graph._readGraphColors();
  const colors = graph._nodeColors('person', 0, 2);
  assert.equal(colors.fill, 'rgba(42,148,107,0.3)');
  assert.equal(colors.stroke, 'rgba(42,148,107,1)');
});
