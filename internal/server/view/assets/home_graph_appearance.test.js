const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const graphEngine = fs.readFileSync(__dirname + '/../../static/vendor/cytoscape.min.js', 'utf8');

function environment() {
  let channel = 113, alpha = 1;
  const reads = [];
  const ctx = {
    console, setTimeout, clearTimeout,
    localStorage: {getItem() { return null; }},
    document: {documentElement: {}, getElementById() { return {}; }},
    getComputedStyle: () => ({getPropertyValue: (name) => name === '--font-ui' ? 'sans-serif' : 'oklch(0.5 0.1 145)'}),
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + '/home_graph.js', 'utf8'), ctx);
  ctx.__hyloGraphCssPaint = (token, fallback, opacity = 1) => {
    reads.push(token);
    return {color: `rgb(${channel},148,107)`, opacity: alpha * opacity};
  };
  return {ctx, graph: ctx.homeGraphMixin(), reads,
    setChannel(value) { channel = value; }, setAlpha(value) { alpha = value; }};
}

test('graph palettes carry RGB and opacity separately in both color modes', () => {
  const {graph, reads} = environment();
  graph._readGraphColors();
  assert.equal(new Set(reads).size, 11);
  for (const mode of ['type', 'cluster']) {
    graph.graphColorMode = mode;
    const colors = graph._nodeColors('person', 0, 2);
    assert.equal(colors.fill, 'rgb(113,148,107)');
    assert.equal(colors.fillOpacity, 0.3);
    assert.equal(colors.stroke, 'rgb(113,148,107)');
    assert.equal(colors.strokeOpacity, 0.7);
  }
});

test('theme changes replace colors and preserve alpha from translucent palette tokens', () => {
  const {graph, setChannel, setAlpha} = environment();
  graph._readGraphColors();
  graph.graphColorMode = 'type';
  assert.equal(graph._nodeColors('person', 0, 2).fill, 'rgb(113,148,107)');
  setChannel(42);
  setAlpha(0.5);
  graph._readGraphColors();
  const colors = graph._nodeColors('person', 0, 2);
  assert.equal(colors.fill, 'rgb(42,148,107)');
  assert.equal(colors.fillOpacity, 0.15);
  assert.equal(colors.stroke, 'rgb(42,148,107)');
  assert.equal(colors.strokeOpacity, 0.35);
});

test('Cytoscape receives node and edge opacity on initial render and live theme changes', () => {
  const {ctx, graph, setAlpha} = environment();
  ctx.__hyloGraphPrepare = () => ({
    degree: {a: 1, b: 1, c: 0}, community: {a: 0, b: 0, c: 1},
    positions: {a: {x: 0, y: 0}, b: {x: 80, y: 0}, c: {x: 0, y: 80}},
    links: [{source: 'a', target: 'b'}],
  });
  ctx.__hyloGraphLabeledHubs = () => [];
  ctx.__hyloGraphPickLabels = () => [];
  ctx.__hyloGraphLayoutOptions = () => ({name: 'preset', fit: false});
  vm.runInContext(graphEngine, ctx);
  vm.runInContext(`
    var engine = cytoscape;
    cytoscape = function (options) {
      return engine(Object.assign({}, options, {container: undefined, headless: true, styleEnabled: true, wheelSensitivity: 1}));
    };
  `, ctx);
  graph.graphColorMode = 'type';
  graph._renderGraph({nodes: [
    {id: 'a', entity_type: 'person', label: 'A'},
    {id: 'b', entity_type: 'tool', label: 'B'},
    {id: 'c', label: 'Untyped'},
  ]});
  const cy = graph.cy;
  try {
    const node = cy.getElementById('a'), neutral = cy.getElementById('c'), edge = cy.edges()[0];
    assert.equal(node.pstyle('background-opacity').value, 0.3);
    assert.equal(node.pstyle('border-opacity').value, 0.7);
    assert.equal(neutral.pstyle('background-opacity').value, 1);
    assert.equal(edge.pstyle('opacity').value, 0.36);
    edge.addClass('faded');
    assert.equal(edge.pstyle('opacity').value, 0.36 * 0.05);
    setAlpha(0.5);
    graph.refreshGraphAppearance();
    assert.equal(node.pstyle('background-opacity').value, 0.15);
    assert.equal(node.pstyle('border-opacity').value, 0.35);
    node.select();
    assert.equal(node.pstyle('border-opacity').value, 1);
    node.unselect();
    assert.equal(edge.pstyle('opacity').value, 0.18 * 0.05);
    edge.removeClass('faded');
    assert.equal(edge.pstyle('opacity').value, 0.18);
    graph.setGraphColorMode('cluster');
    assert.equal(node.pstyle('background-opacity').value, 0.15);
  } finally { cy.destroy(); }
});
