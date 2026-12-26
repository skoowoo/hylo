  const MODEL_PROVIDER_META = {
    'deepseek':    { key: 'deepseek',    env: 'DEEPSEEK_API_KEY',  placeholder: 'sk-…',     desc: 'DeepSeek models' },
    'anthropic':   { key: 'anthropic',   env: 'ANTHROPIC_API_KEY', placeholder: 'sk-ant-…', desc: 'Claude models' },
    'openai':      { key: 'openai',      env: 'OPENAI_API_KEY',    placeholder: 'sk-…',     desc: 'GPT models' },
    'google':      { key: 'google',      env: 'GEMINI_API_KEY',    placeholder: 'AIza…',    desc: 'Gemini models' },
    'opencode-go': { key: 'opencode_go', env: 'OPENCODE_API_KEY',  placeholder: 'API key',  desc: 'OpenCode Go models' },
    'compat':      { key: 'compat',      env: 'AXLE_COMPAT_BASE_URL', placeholder: '',      desc: 'Ollama, OpenRouter, or custom endpoint' },
  };

  function settingsModelsTab() {
    return {
      modelProviderOpen: '',
      modelProviderDraft: { apiKey: '', baseUrl: '', model: '' },
      modelProviderReveal: false,
      modelProviderBusy: '',
      modelProviderError: '',
      modelDefaultSaving: false,
      modelDefaultError: '',

      modelProviderMeta(id) {
        return MODEL_PROVIDER_META[id] || { key: id.replace(/-/g, '_'), env: '', placeholder: 'API key', desc: '' };
      },

      selectableModels() {
        return (this.modelsList || []).filter(m => m && m.id && m.id !== 'default');
      },

      savedDefaultModel() {
        return (this.values && this.values.axle && this.values.axle.default_model) || '';
      },

      defaultModelLabel() {
        const saved = this.savedDefaultModel();
        if (saved) return saved;
        return this.modelsDefault ? 'Auto (' + this.modelsDefault + ')' : 'Auto';
      },

      modelsSummaryText() {
        if (this.modelsLoading) return 'Checking models…';
        if (!this.modelsAvailable) return 'No provider configured';
        const configured = this.modelsProviders.filter(p => p.configured).length;
        const count = this.selectableModels().length;
        const parts = [];
        if (configured > 0) parts.push(configured + ' provider' + (configured !== 1 ? 's' : ''));
        parts.push(count + ' model' + (count !== 1 ? 's' : ''));
        return parts.join(' · ');
      },

      modelProviderSaved(id) {
        const meta = this.modelProviderMeta(id);
        if (id === 'compat') {
          return !!(this.values && this.values.axle && this.values.axle.compat && this.values.axle.compat.base_url);
        }
        return !!(this.secrets && this.secrets['axle.' + meta.key + '.api_key']);
      },

      modelProviderActionLabel(p) {
        if (this.modelProviderSaved(p.id)) return 'Edit';
        return p.configured ? 'Override' : 'Connect';
      },

      modelProviderPlaceholder(p) {
        if (this.modelProviderSaved(p.id)) return 'Enter new API key to replace';
        return this.modelProviderMeta(p.id).placeholder || 'API key';
      },

      modelProviderLine(p) {
        const meta = this.modelProviderMeta(p.id);
        if (!p.configured) return meta.desc;
        const count = this.selectableModels().filter(m => m.provider === p.id).length;
        const parts = [];
        if (p.id === 'compat' && this.modelProviderSaved('compat')) {
          const c = (this.values && this.values.axle && this.values.axle.compat) || {};
          parts.push(c.base_url);
          if (c.model) parts.push(c.model);
        } else if (this.modelProviderSaved(p.id)) {
          parts.push('Connected');
        } else if (meta.env) {
          parts.push('From ' + meta.env);
        } else {
          parts.push('Connected');
        }
        if (count > 0) parts.push(count + ' model' + (count !== 1 ? 's' : ''));
        return parts.join(' · ');
      },

      openModelProvider(p) {
        this.modelProviderOpen = p.id;
        this.modelProviderReveal = false;
        this.modelProviderError = '';
        if (p.id === 'compat') {
          const c = (this.values && this.values.axle && this.values.axle.compat) || {};
          this.modelProviderDraft = { apiKey: '', baseUrl: c.base_url || '', model: c.model || '' };
        } else {
          this.modelProviderDraft = { apiKey: '', baseUrl: '', model: '' };
        }
        this.$nextTick(() => this.$refs.modelProviderInput && this.$refs.modelProviderInput.focus());
      },

      closeModelProvider() {
        this.modelProviderOpen = '';
        this.modelProviderDraft = { apiKey: '', baseUrl: '', model: '' };
        this.modelProviderReveal = false;
        this.modelProviderError = '';
      },

      canSaveModelProvider(p) {
        if (p.id === 'compat') {
          return this.modelProviderDraft.baseUrl.trim().length > 0;
        }
        return this.modelProviderDraft.apiKey.trim().length > 0;
      },

      async patchAxle(axlePatch) {
        const res = await fetch('/api/config', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patch: { axle: axlePatch } }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(Array.isArray(data.errors) ? data.errors.join('; ') : (data.error || 'Save failed'));
        }
        await this.loadConfig();
        await this.loadModels(true);
      },

      async saveModelProvider(p) {
        if (!this.canSaveModelProvider(p) || this.modelProviderBusy === p.id) return;
        this.modelProviderBusy = p.id;
        this.modelProviderError = '';
        try {
          let axlePatch;
          if (p.id === 'compat') {
            const compat = {
              base_url: this.modelProviderDraft.baseUrl.trim(),
              model: this.modelProviderDraft.model.trim(),
            };
            const key = this.modelProviderDraft.apiKey.trim();
            if (key) compat.api_key = key;
            axlePatch = { compat };
          } else {
            const meta = this.modelProviderMeta(p.id);
            axlePatch = { [meta.key]: { api_key: this.modelProviderDraft.apiKey.trim() } };
          }
          await this.patchAxle(axlePatch);
          this.closeModelProvider();
        } catch (e) {
          this.modelProviderError = e.message || 'Save failed';
        } finally {
          this.modelProviderBusy = '';
        }
      },

      async removeModelProvider(p) {
        const ok = await window.showConfirm({
          title: 'Remove ' + p.label,
          message: 'Remove the saved credentials for ' + p.label + '?',
          confirmLabel: 'Remove',
          danger: true,
        });
        if (!ok) return;
        this.modelProviderBusy = p.id;
        this.modelProviderError = '';
        try {
          let axlePatch;
          if (p.id === 'compat') {
            axlePatch = { compat: { base_url: '', api_key: '', model: '' } };
          } else {
            const meta = this.modelProviderMeta(p.id);
            axlePatch = { [meta.key]: { api_key: '' } };
          }
          await this.patchAxle(axlePatch);
          if (this.modelProviderOpen === p.id) this.closeModelProvider();
        } catch (e) {
          window.showError(e.message || 'Remove failed', 'Remove failed');
        } finally {
          this.modelProviderBusy = '';
        }
      },

      async setDefaultModel(id) {
        if (this.modelDefaultSaving || this.savedDefaultModel() === id) return;
        this.modelDefaultSaving = true;
        this.modelDefaultError = '';
        try {
          await this.patchAxle({ default_model: id });
        } catch (e) {
          this.modelDefaultError = e.message || 'Save failed';
        } finally {
          this.modelDefaultSaving = false;
        }
      },
    };
  }
