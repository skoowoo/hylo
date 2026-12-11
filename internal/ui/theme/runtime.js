(function (window) {
  if (window.hyloAppearance) return;
  var root = document.documentElement;
  var catalog = window.__hyloThemeCatalog || [];
  var key = 'hylo-appearance';
  var media = window.matchMedia('(prefers-color-scheme: light)');
  var desktop = window.hyloDesktop && window.hyloDesktop.appearance;
  var listeners = new Set();
  var revision = 0, pending = Promise.resolve(), snapshot;
  var nativeRevision = 0, nativePending = Promise.resolve();

  function normalize(value) {
    value = value || {};
    return {
      mode: ['light', 'dark', 'system'].includes(value.mode) ? value.mode : 'system',
      lightTheme: typeof value.lightTheme === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(value.lightTheme) ? value.lightTheme : 'default-light',
      darkTheme: typeof value.darkTheme === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(value.darkTheme) ? value.darkTheme : 'default-dark',
    };
  }
  function load() {
    if (desktop) return normalize(window.__HYLO_APPEARANCE__);
    try {
      var stored = localStorage.getItem(key);
      if (stored) return normalize(JSON.parse(stored));
      var old = localStorage.getItem('hylo-theme');
      return normalize({mode: old === 'light' || old === 'dark' ? old : 'system'});
    } catch (_) { return normalize(); }
  }
  var preferences = load();
  function resolve(value) {
    var mode = value.mode === 'system' ? (media.matches ? 'light' : 'dark') : value.mode;
    var id = mode === 'light' ? value.lightTheme : value.darkTheme;
    var theme = catalog.find(function (item) { return item.id === id && item.mode === mode; });
    return theme || catalog.find(function (item) { return item.id === 'default-' + mode; });
  }
  function apply(theme) {
    if (!theme) return;
    root.setAttribute('data-theme', theme.mode);
    root.setAttribute('data-skin', theme.id);
    snapshot = {preferences: Object.assign({}, preferences), theme: Object.assign({}, theme)};
    window.dispatchEvent(new CustomEvent('appearance:changed', {detail: snapshot}));
    listeners.forEach(function (listener) { listener(snapshot); });
    if (window.hyloDesktop && window.hyloDesktop.setAppearanceMode) {
      var request = ++nativeRevision;
      nativePending = nativePending.then(function () {
        if (request === nativeRevision) return window.hyloDesktop.setAppearanceMode(theme.mode);
      }).catch(function () {});
    }
  }
  function receive(value) {
    revision++;
    var next = normalize(value);
    if (snapshot && JSON.stringify(next) === JSON.stringify(preferences) && snapshot.theme.id === resolve(next).id) return;
    preferences = next;
    apply(resolve(preferences));
  }
  window.hyloAppearance = {
    catalog: catalog,
    get preferences() { return Object.assign({}, preferences); },
    get snapshot() { return snapshot; },
    subscribe: function (listener) {
      listeners.add(listener);
      return function () { listeners.delete(listener); };
    },
    set: function (patch) {
      patch = Object.assign({}, patch);
      var operation = pending.catch(function () {}).then(function () {
        var next = normalize(Object.assign({}, preferences, patch));
        if (desktop) return Promise.resolve(desktop.set(patch)).then(function (saved) { receive(saved); return nativePending.then(function () { return snapshot; }); });
        localStorage.setItem(key, JSON.stringify(next));
        receive(next);
        return snapshot;
      });
      pending = operation;
      return operation;
    },
    preview: function (id) {
      var theme = catalog.find(function (item) { return item.id === id; });
      if (theme) apply(theme);
    },
  };
  // Old per-color overrides must never bleed into a complete theme.
  ['--accent', '--accent-rgb', '--accent-hov', '--accent-text', '--accent-h', '--highlight-bg-light', '--highlight-bg-dark', '--shell-tint'].forEach(function (name) { root.style.removeProperty(name); });
  if (desktop) {
    root.setAttribute('data-appearance-pending', '');
    var started = revision;
    var subscription = desktop.subscribe ? desktop.subscribe(receive) : undefined;
    window.hyloAppearance.ready = Promise.resolve(subscription).then(function () { return desktop.get(); }).then(function (value) {
      if (revision === started) receive(value);
      return nativePending.then(function () { return snapshot; });
    }).catch(function () { apply(resolve(preferences)); return nativePending.then(function () { return snapshot; }); }).finally(function () { root.removeAttribute('data-appearance-pending'); });
  } else {
    apply(resolve(preferences));
    window.hyloAppearance.ready = Promise.resolve(snapshot);
    window.addEventListener('storage', function (event) {
      if (event.key === key || event.key === null) receive(load());
    });
  }
  media.addEventListener('change', function () { if (preferences.mode === 'system') apply(resolve(preferences)); });
})(window);
