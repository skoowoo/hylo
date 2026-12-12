(function (window) {
  if (window.hyloBrand) return;
  var root = document.documentElement;
  var catalog = window.__HYLO_LOGOS__;
  var desktop = window.hyloDesktop && window.hyloDesktop.logo;
  var listeners = new Set(), pending = Promise.resolve(), revision = 0;
  var current = normalize(window.__HYLO_LOGO__);
  function normalize(id) { return Object.hasOwn(catalog, id) ? id : 'chromatic'; }
  function apply(id) {
    current = normalize(id);
    root.setAttribute('data-logo', current);
    document.querySelectorAll('[data-hylo-mark]').forEach(function (mark) {
      mark.querySelector('[data-logo-definitions]').innerHTML = catalog[current].definitions;
      mark.querySelectorAll('[data-logo-paint]').forEach(function (shape) {
        shape.innerHTML = catalog[current].paints[shape.getAttribute('data-logo-paint')];
      });
    });
    document.querySelectorAll('[data-hylo-logo]').forEach(function (image) { image.src = catalog[current].image; });
    listeners.forEach(function (listener) { listener(current); });
  }
  function receive(id) { revision++; apply(id); }
  window.hyloBrand = {
    get selected() { return current; },
    image: function (id) { return catalog[normalize(id)].image; },
    subscribe: function (listener) { listeners.add(listener); return function () { listeners.delete(listener); }; },
    set: function (id) {
      if (!Object.hasOwn(catalog, id)) return Promise.reject(new Error('Unknown logo'));
      if (!desktop) return Promise.reject(new Error('Logo selection requires the desktop app'));
      var operation = pending.catch(function () {}).then(function () { return desktop.set(id); }).then(function (saved) { receive(saved); return saved; });
      pending = operation;
      return operation;
    },
  };
  apply(current);
  document.addEventListener('DOMContentLoaded', function () { apply(current); });
  var started = revision;
  window.hyloBrand.ready = desktop ? Promise.resolve(desktop.subscribe(receive)).then(function () { return desktop.get(); }).then(function (id) { if (revision === started) receive(id); return current; }) : Promise.resolve(current);
  window.hyloBrand.ready.catch(function () {});
})(window);
