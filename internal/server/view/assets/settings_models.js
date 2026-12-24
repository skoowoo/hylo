  function settingsModelsTab() {
    return {
      axleSaving: false,
      axleSaveOk: false,
      axleSaveError: '',

      axleDirtyKeys() {
        return Object.keys(this.patch || {}).filter(k => k.startsWith('axle.'));
      },

      get axleHasDirty() { return this.axleDirtyKeys().length > 0; },

      discardAxleConfig() {
        const next = { ...this.patch };
        for (const k of this.axleDirtyKeys()) delete next[k];
        this.patch = next;
        this.axleSaveOk = false;
        this.axleSaveError = '';
      },

      modelsSummaryText() {
        if (this.modelsLoading) return 'Checking models…';
        if (!this.modelsAvailable) return 'No provider configured';
        const configured = this.modelsProviders.filter(p => p.configured).length;
        const count = Math.max(0, (this.modelsList || []).filter(m => m.id !== 'default').length);
        const parts = [];
        if (configured > 0) parts.push(configured + ' provider' + (configured !== 1 ? 's' : ''));
        parts.push(count + ' model' + (count !== 1 ? 's' : ''));
        if (this.modelsDefault) parts.push('default: ' + this.modelsDefault);
        return parts.join(' · ');
      },

      async saveAxleConfig() {
        const keys = this.axleDirtyKeys();
        if (!keys.length || this.axleSaving) return;
        this.axleSaving = true;
        this.axleSaveError = '';
        this.axleSaveOk = false;
        try {
          const flat = {};
          for (const k of keys) flat[k] = this.patch[k];
          const res = await fetch('/api/config', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ patch: this.buildNested(flat) }),
          });
          const data = await res.json();
          if (!res.ok) {
            const detail = Array.isArray(data.errors) ? data.errors.join('; ') : (data.error || 'Save failed');
            this.axleSaveError = detail;
          } else {
            const next = { ...this.patch };
            for (const k of keys) delete next[k];
            this.patch = next;
            this.axleSaveOk = true;
            await this.loadConfig();
            await this.loadModels(true);
          }
        } catch (e) {
          this.axleSaveError = e.message || 'Save failed';
        } finally {
          this.axleSaving = false;
        }
      },
    };
  }
