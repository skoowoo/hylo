// Cytoscape parses only hex/rgb/hsl; tokens may be oklch(), so paint one pixel and read it back.
var __hyloGraphColorCtx = null;
function __hyloGraphCssPaint(name, fallback, opacity) {
  var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  var ctx = __hyloGraphColorCtx || (__hyloGraphColorCtx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = fallback;
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 1, 1);
  var d = ctx.getImageData(0, 0, 1, 1).data;
  return {color: 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')', opacity: +(d[3] / 255 * (opacity == null ? 1 : opacity)).toFixed(3)};
}

function __hyloGraphCssColor(name, fallback) {
  var paint = __hyloGraphCssPaint(name, fallback);
  return 'rgba(' + paint.color.slice(4, -1) + ',' + paint.opacity + ')';
}

function __hyloGraphNodePaint(fill, stroke) {
  return {fill: fill.color, fillOpacity: fill.opacity, stroke: stroke.color, strokeOpacity: stroke.opacity};
}

function homeGraphMixin() {
  return {
    loading: false,
    empty: false,
    cy: null,
    _graphTooltip: null,
    _focusedPath: '',
    nodePanel: null,
    graphColorMode: (function () {
      try { return localStorage.getItem('hylo-graph-color') === 'type' ? 'type' : 'cluster'; } catch (_) { return 'cluster'; }
    })(),
    initGraph() {
      if (window.cytoscapeFcose && window.cytoscape) {
        try { cytoscape.use(cytoscapeFcose); } catch (_) { /* already registered */ }
      }
      this._graphTooltip = document.getElementById('graph-tooltip');
      window.addEventListener('appearance:changed', () => this.refreshGraphAppearance());
      // cytoscape caches its container size; refit once the split has
      // settled rather than redrawing every frame of its motion.
      window.addEventListener('hylo:split-settled', () => {
        var cy = this.cy;
        if (!cy) return;
        cy.resize();
        var node = this._focusedPath ? cy.getElementById(this._focusedPath) : null;
        if (node && !node.empty()) cy.animate({ center: { eles: node } }, { duration: 150 });
        else cy.fit(undefined, 28);
      });
    },
    refreshGraphAppearance() {
      if (!this.cy) return;
      this._readGraphColors();
      var ink = __hyloGraphCssColor('--fg', '#202124');
      this._neutral = __hyloGraphNodePaint(__hyloGraphCssPaint('--bg', '#fafafb'), __hyloGraphCssPaint('--line-edge', '#b8bbc2'));
      var edge = __hyloGraphCssPaint('--muted', '#71717a', 0.36);
      this.cy.batch(() => this.cy.nodes().forEach((node) => {
        node.data(this._nodeColors(node.data('entityType'), node.data('community'), node.data('communitySize')));
      }));
      this.cy.style().selector('node').style({'color': ink})
        .selector('node:selected').style({'border-color': ink, 'border-opacity': 1})
        .selector('edge').style({'line-color': edge.color, 'target-arrow-color': edge.color, 'opacity': edge.opacity})
        .selector('edge.faded').style({'opacity': edge.opacity * 0.05}).update();
    },
    async loadGraph() {
      this.loading = true;
      this.empty = false;
      this._focusedPath = '';
      this.nodePanel = null;
      var url = '/api/graph/data';
      var index = __hyloSectionParams(__hyloSectionShownURL).get('index');
      if (index) url += '?index=' + encodeURIComponent(index);
      try {
        var resp = await fetch(url);
        if (!resp.ok) { this.loading = false; return; }
        var data = await resp.json();
        this._renderGraph(data);
      } catch (e) {
        console.error('graph load:', e);
      }
      this.loading = false;
    },

    _applyFocus(node) {
      this._focusedPath = node.data('path');
      this.cy.stop();
      this.cy.elements().unselect();
      node.select();
      this.cy.elements().addClass('faded');
      node.removeClass('faded');
      var connected = node.connectedEdges();
      connected.removeClass('faded');
      connected.connectedNodes().removeClass('faded');
      this.cy.animate({ center: { eles: node } }, { duration: 200 });

      var neighborNodes = connected.connectedNodes().filter(function (n) {
        return n.id() !== node.id();
      });
      var connectedData = [];
      neighborNodes.forEach(function (n) {
        connectedData.push({
          path: n.data('path'),
          label: n.data('label'),
          entityType: n.data('entityType') || '',
        });
      });
      this.nodePanel = {
        path: node.data('path'),
        label: node.data('label'),
        entityType: node.data('entityType') || '',
        edgeCount: connected.length,
        connected: connectedData,
      };
      // Selecting a node now drives the editor directly — the card stays,
      // but "Open" is no longer required to see the note.
      this.openNodeInContentPane(this.nodePanel.path, this.nodePanel.label);
    },

    _clearFocus() {
      this._focusedPath = '';
      if (this.cy) {
        this.cy.stop();
        this.cy.elements().unselect();
        this.cy.elements().removeClass('faded');
      }
      this.nodePanel = null;
    },

    openNodeInContentPane(path, label) {
      var pane = window.__hyloContentPane;
      if (!pane) return;
      pane.openNoteInContentPane(path, label || path, true, false, false, false);
    },

    _graphColors: {},
    _readGraphColors() {
      ['blue', 'green', 'amber', 'coral', 'rose', 'violet', 'cyan', 'lime', 'plum', 'olive', 'neutral'].forEach((name) => {
        var paint = __hyloGraphCssPaint('--data-' + name, '#9a9fa9');
        this._graphColors[name] = __hyloGraphNodePaint({color: paint.color, opacity: paint.opacity * 0.3}, {color: paint.color, opacity: paint.opacity * 0.7});
      });
    },
    _entityTypeColors: {
      'concept': 'amber', 'person': 'blue', 'product': 'green', 'company': 'coral',
      'project': 'violet', 'topic': 'rose', 'brand': 'coral', 'business-model': 'violet',
      'book': 'cyan', 'tool': 'green', 'framework': 'cyan', 'technique': 'violet',
      'strategy': 'coral', 'protocol': 'cyan', 'product-platform': 'green', 'startup': 'amber',
      'role': 'lime', 'market': 'amber', 'opensource-project': 'green', 'service': 'cyan',
      'event': 'rose', 'disease': 'coral', 'community': 'blue',
    },
    _dataColor(name) { return this._graphColors[name] || {fill: 'rgb(154,159,169)', fillOpacity: 0.3, stroke: 'rgb(154,159,169)', strokeOpacity: 0.7}; },
    _tagPaletteColor(tag) {
      if (this._entityTypeColors[tag]) return this._dataColor(this._entityTypeColors[tag]);
      var palette = ['blue', 'rose', 'violet', 'green', 'amber', 'coral', 'cyan', 'lime'];
      var h = 0;
      for (var i = 0; i < tag.length; i++) h = (Math.imul(31, h) + tag.charCodeAt(i)) | 0;
      return this._dataColor(palette[Math.abs(h) % palette.length]);
    },

    _clusterPalette: ['blue', 'rose', 'green', 'coral', 'violet', 'amber', 'cyan', 'plum', 'lime', 'olive'],

    // Communities past the palette (and singletons) share one neutral color —
    // they're the small fringe, and reusing a hue would imply a relation.
    _nodeColors(entityType, community, communitySize) {
      if (this.graphColorMode === 'type') {
        return entityType ? this._tagPaletteColor(entityType) : this._neutral;
      }
      return this._dataColor(communitySize > 1 ? this._clusterPalette[community] || 'neutral' : 'neutral');
    },

    setGraphColorMode(mode) {
      this.graphColorMode = mode;
      try { localStorage.setItem('hylo-graph-color', mode); } catch (_) { /* ignore */ }
      if (!this.cy) return;
      var self = this;
      this.cy.batch(function () {
        self.cy.nodes().forEach(function (n) {
          n.data(self._nodeColors(n.data('entityType'), n.data('community'), n.data('communitySize')));
        });
      });
    },

    _renderGraph(data) {
      var container = document.getElementById('graph-canvas');
      if (!container) return;

      var oldCy = this.cy; this.cy = null; if (oldCy) oldCy.destroy();
      this._focusedPath = '';

      if (!data.nodes || data.nodes.length === 0) {
        this.empty = true;
        return;
      }
      this.empty = false;

      var self = this;

      var css = getComputedStyle(document.documentElement);
      this._readGraphColors();
      var nodeLabelColor = __hyloGraphCssColor('--fg', '#f4f4f5');
      // Untyped nodes, read once per render rather than per node.
      this._neutral = __hyloGraphNodePaint(__hyloGraphCssPaint('--bg', '#0f0f0f'), __hyloGraphCssPaint('--line-edge', 'rgba(244,244,245,0.09)'));
      var labelFont = css.getPropertyValue('--font-ui').trim() || 'sans-serif';
      var edge = __hyloGraphCssPaint('--muted', '#71717a', 0.36);

      var prep = __hyloGraphPrepare(data.nodes, data.edges || []);
      var hubs = new Set(__hyloGraphLabeledHubs(prep.degree, data.nodes.length));
      var communitySize = {};
      data.nodes.forEach(function (n) {
        var c = prep.community[n.id];
        communitySize[c] = (communitySize[c] || 0) + 1;
      });
      function nodeSize(id) {
        return Math.round(Math.min(64, 16 + Math.log2(prep.degree[id] + 1) * 8));
      }

      var elements = [];
      data.nodes.forEach(function (n) {
        var c = prep.community[n.id];
        var et = n.entity_type || '';
        elements.push({
          data: Object.assign({
            id: n.id, label: n.label, path: n.path,
            entityType: et, tags: n.tags || [],
            degree: prep.degree[n.id], nodeSize: nodeSize(n.id),
            community: c, communitySize: communitySize[c],
          }, self._nodeColors(et, c, communitySize[c])),
          position: prep.positions[n.id],
          classes: hubs.has(n.id) ? 'hub' : '',
        });
      });
      prep.links.forEach(function (l) {
        elements.push({ data: { source: l.source, target: l.target }, classes: l.bidir ? 'bidir' : '' });
      });

      this.cy = cytoscape({
        container: container,
        elements: elements,
        style: [
          {
            selector: 'node',
            style: {
              'background-color': 'data(fill)',
              'background-opacity': 'data(fillOpacity)',
              'border-color': 'data(stroke)',
              'border-opacity': 'data(strokeOpacity)',
              'border-width': 1.5,
              'label': 'data(label)',
              'color': nodeLabelColor,
              'font-size': function (ele) {
                return Math.max(10, Math.min(13, 10 + ele.data('degree') * 0.2)) + 'px';
              },
              'font-family': labelFont,
              'text-valign': 'bottom',
              'text-halign': 'center',
              'text-margin-y': 6,
              'text-max-width': '104px',
              'text-wrap': 'ellipsis',
              'min-zoomed-font-size': 12,
              'text-background-opacity': 0,
              'width': 'data(nodeSize)',
              'height': 'data(nodeSize)',
              'z-index': 10,
            }
          },
          {
            selector: 'node.hub',
            style: {
              'min-zoomed-font-size': 0,
              'font-size': function (ele) { return Math.round(11 + Math.log2(ele.data('degree') + 1)) + 'px'; },
              'font-weight': 600,
              'z-index': 15,
            }
          },
          { selector: 'node:selected', style: { 'border-color': nodeLabelColor, 'border-opacity': 1, 'border-width': 3.5, 'z-index': 20 } },
          { selector: 'node.faded', style: { 'opacity': 0.18 } },
          {
            selector: 'edge',
            style: {
              'width': 1,
              'line-color': edge.color,
              'target-arrow-color': edge.color,
              'opacity': edge.opacity,
              'target-arrow-shape': 'triangle',
              'curve-style': 'straight',
              'arrow-scale': 0.6,
              'z-index': 1,
            }
          },
          { selector: 'edge.bidir', style: { 'target-arrow-shape': 'none' } },
          { selector: 'edge.faded', style: { 'opacity': edge.opacity * 0.05 } },
        ],
        layout: { name: 'preset', fit: false },
        wheelSensitivity: 0.3,
        minZoom: 0.05,
        maxZoom: 4,
      });

      var cy = this.cy;
      var isolated = cy.nodes().filter(function (n) { return prep.degree[n.id()] === 0; });
      var connected = cy.elements().not(isolated);
      if (connected.nonempty()) connected.layout(__hyloGraphLayoutOptions(prep, data.nodes.length)).run();
      var bb = connected.nonempty() ? connected.boundingBox() : { x1: 0, y2: 0 };
      isolated.forEach(function (n, i) { n.position({ x: bb.x1 + i * 92, y: bb.y2 + 64 }); });

      var hubNodes = cy.nodes('.hub').sort(function (a, b) { return b.data('degree') - a.data('degree'); });
      var keep = new Set(__hyloGraphPickLabels(hubNodes.map(function (n) {
        var b = n.boundingBox({ includeNodes: false, includeEdges: false, includeLabels: true });
        return { id: n.id(), x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2 };
      })));
      hubNodes.forEach(function (n) { if (!keep.has(n.id())) n.removeClass('hub'); });
      cy.fit(undefined, 28);

      this.cy.on('tap', 'node', function (evt) {
        var node = evt.target;
        var path = node.data('path');
        if (!path) return;
        if (self._focusedPath === path) {
          self._clearFocus();
          setTimeout(function () { node.unselect(); }, 0);
        } else {
          self._applyFocus(node);
        }
      });

      this.cy.on('tap', function (evt) {
        if (evt.target === self.cy) self._clearFocus();
      });

      if (this._graphRo) { this._graphRo.disconnect(); this._graphRo = null; }
      if (typeof ResizeObserver !== 'undefined') {
        var roTimer = 0;
        var lastW = container.clientWidth, lastH = container.clientHeight;
        this._graphRo = new ResizeObserver(function () {
          var w = container.clientWidth, h = container.clientHeight;
          if (!w || !h || (w === lastW && h === lastH)) return;
          lastW = w; lastH = h;
          clearTimeout(roTimer);
          roTimer = setTimeout(function () {
            var c = self.cy;
            if (!c) return;
            c.resize();
            var node = self._focusedPath ? c.getElementById(self._focusedPath) : null;
            if (node && !node.empty()) c.animate({ center: { eles: node } }, { duration: 150 });
            else c.fit(undefined, 28);
          }, 120);
        });
        this._graphRo.observe(container);
      }

      var tooltip = this._graphTooltip;
      if (tooltip) {
        this.cy.on('mouseover', 'node', function (evt) {
          tooltip.textContent = evt.target.data('label') || '';
          tooltip.classList.add('visible');
        });
        this.cy.on('mousemove', 'node', function (evt) {
          tooltip.style.left = (evt.originalEvent.clientX + 14) + 'px';
          tooltip.style.top = (evt.originalEvent.clientY - 8) + 'px';
        });
        this.cy.on('mouseout', 'node', function () {
          tooltip.classList.remove('visible');
        });
      }
    },

    zoomIn() {
      if (!this.cy) return;
      var cx = this.cy.width() / 2, cy = this.cy.height() / 2;
      this.cy.zoom({ level: this.cy.zoom() * 1.3, renderedPosition: { x: cx, y: cy } });
    },
    zoomOut() {
      if (!this.cy) return;
      var cx = this.cy.width() / 2, cy = this.cy.height() / 2;
      this.cy.zoom({ level: this.cy.zoom() / 1.3, renderedPosition: { x: cx, y: cy } });
    },
    zoomFit() {
      if (!this.cy) return;
      this.cy.fit(undefined, 48);
    }
  };
}
