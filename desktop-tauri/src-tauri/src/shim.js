// Injected at document start, before the Go page's own scripts.
// Go keeps calling window.hyloDesktop; this shim is the whole contract.

(function () {
  var platform = window.__HYLO_PLATFORM__ || "linux";

  function invoke(cmd, args) {
    var internals = window.__TAURI_INTERNALS__;
    if (internals && internals.invoke) return internals.invoke(cmd, args || {});
    var core = window.__TAURI__ && window.__TAURI__.core;
    if (core && core.invoke) return core.invoke(cmd, args || {});
    return Promise.reject(new Error("tauri ipc unavailable"));
  }

  window.hyloDesktop = {
    platform: platform,
    shell: "tauri",
    clipboard: {
      writeImage: function (image) {
        return invoke("plugin:clipboard-manager|write_image", { image: image });
      },
      writeHtml: function (html, altText) {
        return invoke("plugin:clipboard-manager|write_html", { html: html, altText: altText || null });
      },
    },
    saveToDownloads: function (filename, bytes) {
      return invoke("save_to_downloads", { filename: filename, bytes: bytes });
    },
    pdf: {
      preview: function (req) {
        return invoke("pdf_preview", { req: req });
      },
      export: function (req, defaultFilename) {
        return invoke("pdf_export", { req: req, defaultFilename: defaultFilename || null });
      },
    },
    cards: {
      preview: function (req) {
        return invoke("cards_preview", { req: req });
      },
      export: function (req, filenamePrefix) {
        return invoke("cards_export", { req: req, filenamePrefix: filenamePrefix || null });
      },
    },
    stopServer: function (opts) {
      return invoke("stop_hylo_server", { opts: opts || {} });
    },
    getServerProcessStatus: function () {
      return invoke("get_server_process_status");
    },
    getShellDebugPaths: function () {
      return invoke("get_shell_debug_paths");
    },
    // Server registry (see servers.rs). Keys stay in the shell's config file; the page
    // only ever sees whether one is stored. Remote pages may list, probe, switch and open the
    // manager; add/update/remove are only granted to the shell's own pages (capabilities).
    servers: {
      list: function () {
        return invoke("list_servers");
      },
      add: function (opts) {
        return invoke("add_server", { opts: opts });
      },
      update: function (id, opts) {
        return invoke("update_server", { id: id, opts: opts || {} });
      },
      remove: function (id) {
        return invoke("remove_server", { id: id });
      },
      // Resolves once the server can be entered (the local one is started and
      // waited for); rejects with { code, message }.
      check: function (id, opts) {
        return invoke("check_server", { id: id, opts: opts || {} });
      },
      // From a server's page: the shell page takes over and enters it.
      switchTo: function (id) {
        return invoke("switch_server", { id: id });
      },
      // The shell page's own last step in, after check().
      enter: function (id) {
        return invoke("enter_server", { id: id });
      },
      probe: function () {
        return invoke("probe_servers");
      },
      openManager: function () {
        return invoke("open_manager");
      },
    },
    onboarding: {
      get: function () {
        return invoke("onboarding_get");
      },
      setStep: function (step) {
        return invoke("onboarding_set_step", { step: step || "" });
      },
      finish: function (landing) {
        return invoke("onboarding_finish", { landing: landing || null });
      },
      vaults: function () {
        return invoke("onboarding_vaults");
      },
      setVault: function (path) {
        return invoke("onboarding_set_vault", { path: path });
      },
      pathNeeded: function () {
        return invoke("onboarding_path_needed");
      },
      addToPath: function () {
        return invoke("onboarding_add_to_path");
      },
      ready: function () {
        return invoke("onboarding_ready");
      },
      models: function () {
        return invoke("onboarding_models");
      },
      saveProvider: function (patch) {
        return invoke("onboarding_save_provider", { patch: patch });
      },
      hello: function (model, token, context) {
        return invoke("onboarding_hello", { model: model || null, token: token, context: context || null });
      },
      createBot: function (model, greeting) {
        return invoke("onboarding_create_bot", { model: model || null, greeting: greeting || null });
      },
    },
    restartServer: function (opts) {
      return invoke("restart_hylo_server", { opts: opts || {} });
    },
    logo: {
      get: function () { return invoke("logo_get"); },
      set: function (id) { return invoke("logo_set", { id: id }); },
      subscribe: function (callback) {
        var events = window.__TAURI__ && window.__TAURI__.event;
        return events ? events.listen("logo-changed", function (event) { callback(event.payload); }) : undefined;
      },
    },
    appearance: {
      get: function () { return invoke("appearance_get"); },
      set: function (patch) { return invoke("appearance_set", { patch: patch }); },
      subscribe: function (callback) {
        var events = window.__TAURI__ && window.__TAURI__.event;
        if (!events) return;
        return events.listen("appearance-changed", function (event) { callback(event.payload); }).catch(function () {});
      },
    },
    setAppearanceMode: function (mode) { return invoke("appearance_mode", { mode: mode }); },
    setViewBgColor: function (color, theme) {
      return invoke("set_view_bg_color", { color: color, theme: theme || "" });
    },
    setWindowButtonVisibility: function (visible) {
      return invoke("set_window_button_visibility", { visible: !!visible });
    },
    pickFolder: function (opts) {
      return invoke("pick_folder", { opts: opts || {} });
    },
    notify: {
      getSettings: function () {
        return invoke("notify_get_settings");
      },
      setSettings: function (settings) {
        return invoke("notify_set_settings", { settings: settings || {} });
      },
      previewSound: function (sound) {
        return invoke("notify_preview_sound", { sound: sound || "" });
      },
    },
  };

  // -webkit-app-region is Chromium-only. Tag the same chrome the Go CSS marks as drag.
  function blocked(el) {
    return !!el.closest(
      "button, a, input, textarea, select, label, [role=\"tab\"], [role=\"button\"], .content-pane-tab, .content-pane-title-name, .content-pane-more-menu, .settings-modal-close"
    );
  }
  function clearDrag(root) {
    root.removeAttribute("data-tauri-drag-region");
    var tagged = root.querySelectorAll("[data-tauri-drag-region]");
    for (var i = 0; i < tagged.length; i++) tagged[i].removeAttribute("data-tauri-drag-region");
  }
  function mark(root) {
    tagDrag(root);
    var nodes = root.querySelectorAll("*");
    for (var i = 0; i < nodes.length; i++) tagDrag(nodes[i]);
  }
  function tagDrag(node) {
    var drag = !blocked(node);
    if (node.hasAttribute("data-tauri-drag-region") !== drag) {
      node.toggleAttribute("data-tauri-drag-region", drag);
    }
  }
  var dragRoots = ".home-side, .home-list-head, .content-pane-tool-bar";
  var dragScope = ".home-shell, " + dragRoots;
  function affectsDrag(record) {
    var target = record.target;
    if (!target || target.nodeType !== 1) return false;
    if (target.closest(dragRoots)) return true;
    if (record.type === "attributes") {
      return target.matches(".home-shell, .content-pane, .content-pane-is-opening");
    }
    if (target.closest(".cm-editor")) return false;
    var added = record.addedNodes;
    if (!added) return false;
    for (var j = 0; j < added.length; j++) {
      var node = added[j];
      if (node.nodeType === 1 && (node.matches(dragScope) || node.querySelector(dragScope))) {
        return true;
      }
    }
    return false;
  }
  function applyDragRegions() {
    if (platform !== "darwin") return;
    // Only the shell itself, not its subtree: a press there is the gap around the inset sheet.
    var shell = document.querySelector(".home-shell");
    if (shell && !shell.hasAttribute("data-tauri-drag-region")) shell.setAttribute("data-tauri-drag-region", "");
    var roots = document.querySelectorAll(dragRoots);
    for (var i = 0; i < roots.length; i++) {
      var root = roots[i];
      // Settings reuses .home-list-head as the drag strip. The close button
      // is a sibling, already excluded by blocked().
      if (root.classList.contains("content-pane-tool-bar") && root.closest(".content-pane-is-opening")) {
        clearDrag(root);
        continue;
      }
      mark(root);
    }
  }

  // Tauri's drag.js maximizes through NSWindow zoom:, whose animation
  // WKWebView doesn't repaint during. Take the double-click before it does.
  function onDragRegion(e) {
    return e.target instanceof HTMLElement && e.target.hasAttribute("data-tauri-drag-region");
  }
  var dblX = 0;
  var dblY = 0;
  if (platform === "darwin") {
    window.addEventListener("mousedown", function (e) {
      if (e.button !== 0 || e.detail !== 2 || !onDragRegion(e)) return;
      dblX = e.clientX;
      dblY = e.clientY;
    }, true);
    window.addEventListener("mouseup", function (e) {
      if (e.button !== 0 || e.detail !== 2 || !onDragRegion(e)) return;
      e.stopImmediatePropagation();
      if (e.clientX === dblX && e.clientY === dblY) invoke("toggle_maximize");
    }, true);

    var tlHot = false;
    function setTlHot(next) {
      if (next === tlHot) return;
      tlHot = next;
      invoke("set_traffic_lights_hover", { hovered: next }).catch(function () {});
    }
    window.addEventListener("pointermove", function (e) {
      setTlHot(e.clientX >= 0 && e.clientX <= 72 && e.clientY >= 0 && e.clientY <= 38);
    }, { passive: true });
    document.addEventListener("pointerleave", function (e) {
      // Moving onto the native traffic light buttons above the webview fires pointerleave
      // inside their top-left rect — keep them lit until the pointer leaves the window.
      var overLights = e.clientX >= 0 && e.clientX <= 72 && e.clientY >= 0 && e.clientY <= 38;
      if (!overLights) setTlHot(false);
    });
    window.addEventListener("blur", function () { setTlHot(false); });
  }

  var scheduled = false;
  function scheduleDrag() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      applyDragRegions();
    });
  }

  function bootDrag() {
    applyDragRegions();
    if (platform !== "darwin" || !document.documentElement) return;
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        if (affectsDrag(records[i])) {
          scheduleDrag();
          return;
        }
      }
    }).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootDrag);
  } else {
    bootDrag();
  }
})();
