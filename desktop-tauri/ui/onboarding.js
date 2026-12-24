// First-run flow, shown in the compact window until onboarding_finish grows
// it into the main one. It sits inside the shell's scope: the shell decides
// when it runs (onboardingPending) and takes over again at leaveOnboarding().
document.addEventListener('alpine:init', function () {
  var STEPS = ['welcome', 'vault', 'ai'];
  var INTRO_MS = 1600;
  var LEAVE_MS = 260;

  // Public-domain paintings (Wikimedia Commons).
  var ART = {
    welcome: { src: 'art/welcome.jpg', title: 'Strolling along the Seashore', by: 'Sorolla, 1909' },
    vault: { src: 'art/vault.jpg', title: 'Piles of French Novels', by: 'Van Gogh, 1887' },
    ai: { src: 'art/ai.jpg', title: 'Seascape near Les Saintes-Maries-de-la-Mer', by: 'Van Gogh, 1888' },
  };
  // Folder rows the vault step has room for at its smallest window.
  var MAX_ROWS = 4;

  var PROVIDERS = [
    { id: 'deepseek', label: 'DeepSeek', placeholder: 'DeepSeek API key (sk-...)' },
    { id: 'anthropic', label: 'Anthropic', placeholder: 'Anthropic API key (sk-ant-...)' },
    { id: 'openai', label: 'OpenAI', placeholder: 'OpenAI API key (sk-...)' },
    { id: 'google', label: 'Google', placeholder: 'Google Gemini API key (AIza...)' },
    { id: 'compat', label: 'Custom', placeholder: '' },
  ];

  // About four lines of the hello card; CJK glyphs are twice as wide.
  var HELLO_BUDGET = 210;
  var SLOW_START_MS = 3000;
  var TYPE_MS = 22;
  var REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function api() { return window.hyloDesktop; }
  // Cut overlong greetings at the last complete sentence that fits, or at a word boundary.
  function clip(text) {
    var used = 0;
    for (var i = 0; i < text.length; i++) {
      used += /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(text[i]) ? 2 : 1;
      if (used > HELLO_BUDGET) break;
    }
    if (i >= text.length) return text;
    var head = text.slice(0, i);
    var end = head.search(/[.!?。！？][^.!?。！？]*$/);
    if (end > head.length / 2) return head.slice(0, end + 1);
    var space = head.lastIndexOf(' ');
    return (space > head.length / 2 ? head.slice(0, space) : head).replace(/[\s,，、;；:：]+$/, '') + '…';
  }
  function errorText(e) { return String((e && e.message) || e || 'Something went wrong.'); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function noop() { }

  function basename(p) {
    var parts = p.replace(/[\\/]+$/, '').split(/[\\/]/);
    return parts[parts.length - 1] || p;
  }

  function shortPath(p) {
    return p.replace(/^\/(Users|home)\/[^/]+(?=\/|$)/, '~');
  }

  Alpine.data('hyloOnboarding', function () {
    return {
      steps: STEPS,
      art: ART,
      providers: PROVIDERS,
      step: -1,
      intro: false,
      leaving: false,

      pathNeeded: false,
      addPath: true,

      modelPhase: 'idle',
      modelError: '',
      modelsConfigured: false,
      availableModels: [],
      selectedModel: '',
      selectedProvider: 'deepseek',
      providerApiKey: '',
      compatBaseUrl: '',
      compatApiKey: '',
      compatModel: '',
      savingProvider: false,
      providerError: '',
      editingProvider: false,

      // Hylo's local service: nothing past this step works without it, so
      // while it's down the only ways out are Try again and Back.
      serverUp: false,
      serverError: '',
      slowStart: false,
      detecting: false,
      hello: { state: 'idle', text: '', error: '' },
      typed: '',
      helloOver: false,
      entering: false,
      _helloRun: 0,
      // Bumped when the vault changes; a check still out for the old one is ignored.
      _aiRun: 0,
      _typer: 0,

      vaults: null,
      custom: null,
      selected: '',
      saving: false,
      vaultError: '',

      init() {
        var self = this;
        // The shell learns whether setup is pending only after this has run.
        this.$watch('onboardingPending', function (v) { if (v) self.start(self.onboardingStep); });
        if (this.onboardingPending) this.start(this.onboardingStep);
        var events = window.__TAURI__ && window.__TAURI__.event;
        if (events) {
          events.listen('onboarding-hello', function (e) {
            var p = e.payload || {};
            if (self.hello.state === 'talking' && p.token === self._helloRun) self.hello.text += p.delta || '';
          });
        }
      },

      start(name) {
        if (this.step >= 0) return;
        var i = STEPS.indexOf(name);
        this.step = i < 0 ? 0 : i;
        var self = this;
        this.intro = true;
        setTimeout(function () { self.intro = false; }, INTRO_MS);
        // Fetched up front so the next steps open already filled in.
        api().onboarding.pathNeeded().then(function (v) { self.pathNeeded = !!v; }).catch(noop);
        api().onboarding.vaults().then(function (v) {
          self.vaults = v;
          if (!self.selected) {
            var cur = self.options().find(function (o) { return o.current; });
            self.selected = (cur || v.default).path;
          }
        }).catch(noop);
        if (this.is('ai')) this.enterAi();
      },

      is(name) { return STEPS[this.step] === name; },

      piece() { return ART[STEPS[this.step]] || {}; },

      go(i) {
        if (this.leaving || this.saving || this.entering || i < 0 || i >= STEPS.length || i === this.step) return;
        this.step = i;
        api().onboarding.setStep(STEPS[i]).catch(noop);
        if (this.is('ai')) this.enterAi();
      },

      back() { this.go(this.step - 1); },

      showProviderForm() {
        return this.modelPhase === 'ready' && (!this.modelsConfigured || this.editingProvider);
      },

      aiBusy() {
        return this.entering || this.detecting || this.savingProvider || this.hello.state === 'talking';
      },

      primary() {
        if (this.is('welcome')) {
          if (this.pathNeeded && this.addPath) {
            var self = this;
            api().onboarding.addToPath().then(function () { self.pathNeeded = false; }).catch(noop);
          }
          this.go(this.step + 1);
        } else if (this.is('vault')) {
          this.saveVault();
        } else if (this.aiBusy()) {
          return;
        } else if (this.serverError || this.modelPhase === 'error') {
          this.detect();
        } else if (this.showProviderForm()) {
          this.saveProvider();
        } else if (this.hello.state === 'ok') {
          this.enterWithAi();
        } else {
          this.sayHello(this.selectedModel);
        }
      },

      // The first page is the most useful one for how setup ended: the bot
      // just made, the notes a chosen folder already had, or a blank capture.
      landing(botId) {
        if (this.hello.state === 'ok') return '/home?type=chat' + (botId ? '&bot=' + encodeURIComponent(botId) + '&intro=1' + (this.hello.lang ? '&lang=' + encodeURIComponent(this.hello.lang) : '') : '');
        var o = this.current();
        return o && o.kind === 'new' && !o.current ? '/home?type=shorts' : '/home?type=recent';
      },

      // The server is checked once more on the way out: entering a Hylo that
      // can't answer would only strand the user on a broken page. The landing
      // must be stored before the shell enters the server.
      async finish(botId) {
        if (this.leaving) return;
        if (!(await this.ensureServer())) {
          this.entering = false;
          return;
        }
        this.leaving = true;
        await Promise.all([api().onboarding.finish(this.landing(botId)).catch(noop), wait(LEAVE_MS)]);
        this.leaveOnboarding();
      },

      skipAi() {
        if (this.entering || !this.serverUp) return;
        this.entering = true;
        this.finish();
      },

      // ── AI / Models ────────────────────────────────────
      enterAi() {
        if (this.modelPhase === 'idle') this.detect();
      },

      // Starts the server on the vault just chosen, or says why it can't.
      async ensureServer() {
        var run = this._aiRun;
        try {
          await api().onboarding.ready();
          if (run !== this._aiRun) return false;
          this.serverUp = true;
          this.serverError = '';
          return true;
        } catch (e) {
          if (run !== this._aiRun) return false;
          this.serverUp = false;
          this.serverError = errorText(e);
          this.modelPhase = 'error';
          return false;
        }
      },

      applyModelsState(state) {
        var models = Array.isArray(state && state.models) ? state.models.filter(function (m) { return m && m.id; }) : [];
        this.availableModels = models;
        this.modelsConfigured = !!(state && state.available && models.length > 0);
        if (this.modelsConfigured) {
          var keep = models.some(function (m) { return m.id === this.selectedModel; }, this);
          if (!keep) {
            var want = state.defaultModel || '';
            var def = models.find(function (m) { return m.id === want; })
              || models.find(function (m) { return m.id === 'default'; });
            this.selectedModel = (def || models[0]).id;
          }
        } else {
          this.selectedModel = '';
        }
      },

      async detect() {
        if (this.detecting) return;
        var self = this;
        var run = this._aiRun;
        this.detecting = true;
        this.modelError = '';
        this.modelPhase = 'waiting';
        var slow = setTimeout(function () { self.slowStart = true; }, SLOW_START_MS);
        try {
          if (!(await this.ensureServer())) return;
          clearTimeout(slow);
          this.slowStart = false;
          var state = await api().onboarding.models();
          if (run !== this._aiRun) return;
          this.applyModelsState(state);
          this.modelPhase = 'ready';
          this.editingProvider = false;
          if (this.modelsConfigured && this.hello.state !== 'ok') {
            this.sayHello(this.selectedModel);
          }
        } catch (e) {
          if (run !== this._aiRun) return;
          this.modelPhase = 'error';
          this.modelError = errorText(e);
        } finally {
          clearTimeout(slow);
          if (run === this._aiRun) {
            this.slowStart = false;
            this.detecting = false;
          }
        }
      },

      scanText() {
        if (this.modelPhase === 'waiting') {
          return this.slowStart ? 'Indexing your notes. Large folders can take a minute…' : 'Checking configured models…';
        }
        if (this.modelPhase === 'error') return this.serverError ? "Hylo couldn't start" : "Couldn't check model providers";
        return '';
      },

      currentProvider() {
        var self = this;
        return PROVIDERS.find(function (p) { return p.id === self.selectedProvider; }) || PROVIDERS[0];
      },

      pickProvider(id) {
        this.selectedProvider = id;
        this.providerError = '';
      },

      canSaveProvider() {
        if (this.selectedProvider === 'compat') {
          return this.compatBaseUrl.trim().length > 0 && this.compatModel.trim().length > 0;
        }
        return this.providerApiKey.trim().length > 0;
      },

      async saveProvider() {
        if (this.savingProvider || !this.canSaveProvider()) return;
        var run = this._aiRun;
        this.savingProvider = true;
        this.providerError = '';
        var axlePatch = {};
        if (this.selectedProvider === 'compat') {
          axlePatch.compat = {
            base_url: this.compatBaseUrl.trim(),
            api_key: this.compatApiKey.trim(),
            model: this.compatModel.trim(),
          };
        } else {
          axlePatch[this.selectedProvider] = {
            api_key: this.providerApiKey.trim(),
          };
        }
        try {
          var state = await api().onboarding.saveProvider({ axle: axlePatch });
          if (run !== this._aiRun) return;
          this.providerApiKey = '';
          this.compatApiKey = '';
          this.applyModelsState(state);
          if (!this.modelsConfigured) {
            this.providerError = (state && state.error) || 'Provider saved, but no model is available yet.';
            return;
          }
          // Pick a model from the provider just configured when possible.
          var match = this.availableModels.find(function (m) {
            return m.provider === this.selectedProvider;
          }, this);
          if (match) this.selectedModel = match.id;
          this.editingProvider = false;
          this.sayHello(this.selectedModel);
        } catch (e) {
          if (run !== this._aiRun) return;
          this.providerError = errorText(e);
        } finally {
          if (run === this._aiRun) this.savingProvider = false;
        }
      },

      editProvider() {
        this.editingProvider = true;
        this.providerError = '';
      },

      cancelEditProvider() {
        this.editingProvider = false;
        this.providerError = '';
      },

      selectedModelLabel() {
        var self = this;
        var m = this.availableModels.find(function (x) { return x.id === self.selectedModel; });
        return m ? m.label : (this.selectedModel || 'Default model');
      },

      onModelChange() {
        if (!this.selectedModel || this.entering) return;
        this.sayHello(this.selectedModel);
      },

      async sayHello(model) {
        if (this.leaving) return;
        var run = ++this._helloRun;
        this.hello = { state: 'talking', text: '', error: '' };
        this.typed = '';
        this.startTyping();
        var res;
        var ctx = { lang: navigator.language, now: new Date().toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' }) };
        try { res = await api().onboarding.hello(model || '', run, ctx); } catch (e) { res = { ok: false, error: String((e && e.message) || e) }; }
        if (run !== this._helloRun) return;
        if (res.ok) {
          this.hello.text = clip(res.text.trim());
          this.hello.lang = res.lang || '';
          this.hello.state = 'ok';
        } else {
          this.hello.error = res.error || '';
          this.hello.state = 'fail';
        }
      },

      // Streamed chunks arrive in bursts; reveal them a character at a time.
      startTyping() {
        var self = this;
        clearInterval(this._typer);
        this._typer = setInterval(function () {
          var target = clip(self.hello.text);
          if (self.typed.length < target.length) {
            var step = REDUCED_MOTION ? target.length : target.length - self.typed.length > 40 ? 3 : 1;
            self.typed = target.slice(0, self.typed.length + step);
            self.$nextTick(function () {
              var el = self.$refs.helloText;
              self.helloOver = !!el && el.scrollHeight > el.clientHeight + 1;
            });
          } else if (self.hello.state !== 'talking') {
            self.typed = target;
            clearInterval(self._typer);
          }
        }, TYPE_MS);
      },

      primaryLabel() {
        if (this.entering) return 'Opening Hylo…';
        if (this.savingProvider) return 'Connecting…';
        if (this.detecting) return 'Checking…';
        if (this.hello.state === 'talking') return 'Connecting…';
        if (this.serverError || this.modelPhase === 'error') return 'Try again';
        if (this.showProviderForm()) return 'Connect';
        return this.hello.state === 'ok' ? 'Enter Hylo' : 'Try again';
      },

      async enterWithAi() {
        if (this.entering) return;
        this.entering = true;
        var botId = await api().onboarding.createBot(this.selectedModel, this.hello.text).catch(noop);
        this.finish(botId);
      },

      resetAi() {
        this._aiRun++;
        this._helloRun++;
        this.detecting = false;
        this.savingProvider = false;
        this.slowStart = false;
        clearInterval(this._typer);
        this.hello = { state: 'idle', text: '', error: '' };
        this.typed = '';
        this.modelPhase = 'idle';
        this.modelsConfigured = false;
        this.availableModels = [];
        this.selectedModel = '';
        this.editingProvider = false;
        this.providerError = '';
        this.serverUp = false;
        this.serverError = '';
      },

      // ── Vault ──────────────────────────────────────────
      options() {
        if (!this.vaults) return [];
        var list = [Object.assign({ kind: 'new' }, this.vaults.default)];
        if (this.vaults.current) list.push(Object.assign({ kind: 'folder' }, this.vaults.current));
        // The step never scrolls: only the most recent vaults fit, the rest are a Choose away.
        var room = MAX_ROWS - list.length - (this.custom ? 1 : 0);
        this.vaults.obsidian.slice(0, Math.max(0, room)).forEach(function (v, i) {
          list.push(Object.assign({ kind: 'obsidian', first: i === 0 }, v));
        });
        if (this.custom) list.push(this.custom);
        return list;
      },

      current() {
        var self = this;
        return this.options().find(function (o) { return o.path === self.selected; });
      },

      meta(o) {
        if (o.current) return 'Current vault · ' + o.display;
        if (o.kind === 'new') return 'New folder · ' + o.display;
        return o.display;
      },

      vaultHint() {
        if (this.vaultError) return this.vaultError;
        var o = this.current();
        if (!o) return '';
        if (o.current) return 'Hylo keeps using this folder.';
        return o.kind === 'new'
          ? 'Hylo will create this folder for you.'
          : 'Opens as it is. Hylo only adds a hidden .hylo folder.';
      },

      choose(path) {
        if (this.saving) return;
        this.selected = path;
        this.vaultError = '';
        var root = this.$root;
        this.$nextTick(function () {
          var el = root.querySelector('.ob-row.is-selected');
          if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      },

      moveSelection(delta) {
        var list = this.options();
        var i = list.findIndex(function (o) { return o.path === this.selected; }, this);
        var next = list[Math.min(list.length - 1, Math.max(0, i + delta))];
        if (next) this.choose(next.path);
      },

      async pickFolder() {
        if (this.saving) return;
        var res;
        try { res = await api().pickFolder({ title: 'Choose your notes folder' }); } catch (e) { return; }
        if (!res || res.canceled || !res.path) return;
        var known = this.options().some(function (o) { return o.path === res.path; });
        if (!known) {
          this.custom = { kind: 'folder', name: basename(res.path), path: res.path, display: shortPath(res.path) };
        }
        this.choose(res.path);
      },

      async saveVault() {
        if (this.saving || !this.selected) return;
        this.saving = true;
        this.vaultError = '';
        try {
          var changed = await api().onboarding.setVault(this.selected);
          // A hello from before spoke about the old folder's notes; the server restarts on the new one.
          if (changed && this.modelPhase !== 'idle') this.resetAi();
          this.saving = false;
          this.go(this.step + 1);
        } catch (e) {
          this.saving = false;
          this.vaultError = errorText(e);
        }
      },

      // ── Input ──────────────────────────────────────────
      // Focus never moves on its own, so no ring shows: Enter on the page acts
      // as the primary button, and a focused control keeps its own Enter.
      onKey(e) {
        if (this.view !== 'onboarding' || this.step < 0 || this.leaving || e.isComposing) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          this.back();
        } else if (e.key === 'Enter' && !e.target.closest('button, a, input, textarea, select')) {
          e.preventDefault();
          this.primary();
        } else if (this.is('vault') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault();
          this.moveSelection(e.key === 'ArrowDown' ? 1 : -1);
        }
      },

      // The whole window is a drag handle except its controls.
      drag(e) {
        if (e.button !== 0 || e.target.closest('button, a, input, textarea, select, label, [data-no-drag]')) return;
        var win = window.__TAURI__ && window.__TAURI__.window;
        if (win) win.getCurrentWindow().startDragging().catch(noop);
      },
    };
  });
});
