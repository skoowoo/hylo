  function settingsCtrl() {
    const ctrl = {
      isDesktop: !!window.hyloDesktop,
      tab: 'appearance',
      modelsAvailable: false,
      modelsDefault: '',
      modelsProviders: [],
      modelsList: [],
      modelsLoading: false,
      modelsError: '',
      modelsLoaded: false,
      // The open detail view of the current tab, which titles the pane header and
      // gets its back button; null on a tab's own list.
      detailView() {
        if (this.tab === 'agent-bots' && this.agentBotFormMode) {
          const name = this.agentBotDraft.name.trim();
          return { title: name || (this.agentBotFormMode === 'create' ? 'New bot' : 'Untitled bot'), parent: 'Bots', back: () => this.closeAgentBotForm() };
        }
        if (this.tab === 'skills' && this.skillsAddOpen) {
          return { title: 'Add skill', parent: 'Skills', back: () => { this.skillsAddOpen = false; } };
        }
        return null;
      },

      async init() {
        this.initAppearance();
        this.initShortcuts();
        window.addEventListener('hylo:open-settings', (e) => {
          if (e.detail && e.detail.tab) this.tab = e.detail.tab;
          Alpine.store('settingsModal').open = true;
        });
        window.addEventListener('hylo:switch-server', (e) => {
          const id = (e.detail && e.detail.id) || '';
          if (id) this.requestSwitch(id);
        });
        // Bots and skills change from anywhere (a bot, another window): keep an open tab current.
        if (window.__hyloLive) {
          __hyloLive.on('bots', () => {
            if (!(Alpine.store('settingsModal').open && this.tab === 'agent-bots' && this.botSetup.phase === 'idle')) return;
            this.loadAgentBots();
            this.syncOpenBotChannels();
          });
          __hyloLive.on('skills', () => {
            if (Alpine.store('settingsModal').open && this.tab === 'skills') this.loadSkills();
          });
          __hyloLive.on('apps', () => {
            if (Alpine.store('settingsModal').open && this.tab === 'apps') this.loadApps();
          });
        }
        window.__hyloHotkeys.register('open-settings', function() {
          Alpine.store('settingsModal').open = true;
        });
        this.$watch('tab', (val, old) => {
          this.cancelRecord();
          if (old === 'agent-bots') this.stopBotSetup();
          if (old === 'apps') this.closeAppConnect();
          if (old === 'models') this.closeModelProvider();
          if (Alpine.store('settingsModal').open) this.loadTab(val);
        });
        this.$watch('$store.settingsModal.open', (open) => {
          if (!open) {
            this.cancelRecord();
            if (window.__hyloEscPop) window.__hyloEscPop('settings');
            this.closeAppConnect();
            this.closeModelProvider();
            this.cancelChannelFlows();
            this.stopBotSetup();
            return;
          }
          if (window.__hyloEscPush) window.__hyloEscPush('settings', () => this.requestClose(), this.$el);
          this.loadTab(this.tab);
        });
      },

      destroy() { if (this._logoUnsubscribe) this._logoUnsubscribe(); if (this._appearanceUnsubscribe) this._appearanceUnsubscribe(); this.destroyShortcuts(); },

      async requestClose() {
        if (this.tab === 'agent-bots' && this.agentBotFormMode && !(await this.closeAgentBotForm())) return;
        if (this.hasDirty) {
          const ok = await window.showConfirm({ title: 'Discard changes?', message: 'You have unsaved settings.', confirmLabel: 'Discard', danger: true });
          if (!ok) return;
          this.discardAll();
        }
        Alpine.store('settingsModal').open = false;
      },

      loadTab(tab) {
        if (this.isConfigTab(tab)) {
          if (tab === 'server') this.loadServerStatus();
          if (!this.hasDirty) this.loadConfig();
        }
        else if (tab === 'agent-bots') {
          this.loadAgentBots();
          if (!this.modelsLoaded) this.loadModels();
          if (!this.agentBotEventDefs.length) this.loadAgentBotEvents();
        }
        else if (tab === 'models') {
          if (!this.schema.length && !this.cfgLoading) this.loadConfig();
          this.loadModels();
        }
        else if (tab === 'skills') this.loadSkills();
        else if (tab === 'apps') this.loadApps(true);
        else if (tab === 'notifications') this.loadNotifySettings();
      },

      async loadModels(force = false) {
        if (!force && this._modelsLoadPromise) return this._modelsLoadPromise;
        this.modelsLoading = true;
        this.modelsError = '';
        const p = (async () => {
          try {
            const url = force ? '/api/models?force=true' : '/api/models';
            const r = await fetch(url);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const d = await r.json();
            this.modelsAvailable = !!d.available;
            this.modelsDefault = d.defaultModel || '';
            this.modelsProviders = d.providers || [];
            this.modelsList = d.models || [];
            this.modelsLoaded = true;
          } catch (e) { this.modelsError = e.message; }
          finally { this.modelsLoading = false; this._modelsLoadPromise = null; }
        })();
        this._modelsLoadPromise = p;
        return p;
      },
    };
    // Each tab contributes its members; copying descriptors keeps their getters live.
    for (const tab of [settingsAppearanceTab, settingsServerTab, settingsModelsTab, settingsNotificationsTab,
      settingsShortcutsTab, settingsAgentBotsTab, settingsSkillsTab, settingsAppsTab]) {
      Object.defineProperties(ctrl, Object.getOwnPropertyDescriptors(tab()));
    }
    return ctrl;
  }
