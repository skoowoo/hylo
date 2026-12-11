  function settingsShortcutsTab() {
    return {
      isMac: window.__hyloHotkeys.isMac,
      customKeys: Object.assign({}, window.__hyloHotkeys.custom),
      recordingId: null,
      shortcutError: '',
      shortcutErrorId: null,
      shortcutDefs: window.__hyloHotkeys.definitions,
      shortcutGroups: [...new Set(window.__hyloHotkeys.definitions.map(d => d.group))],
      initShortcuts() {
        this._shortcutsChanged = () => { this.customKeys = Object.assign({}, window.__hyloHotkeys.custom); };
        window.addEventListener('shortcuts:changed', this._shortcutsChanged);
      },
      destroyShortcuts() {
        this.cancelRecord();
        window.removeEventListener('shortcuts:changed', this._shortcutsChanged);
      },
      getCombo(s) { return this.customKeys[s.id] || s.key; },
      fmtCombo(combo) { return window.__hyloHotkeys.format(combo); },
      startRecord(s) {
        this.shortcutError = '';
        this.shortcutErrorId = null;
        this.recordingId = s.id;
        window.__hyloHotkeys.capture((e, combo) => this.onRecorded(s, combo));
      },
      cancelRecord() {
        this.recordingId = null;
        window.__hyloHotkeys.capture(null);
      },
      onRecorded(s, combo) {
        if (!combo) return;
        if (combo === 'Esc') return this.cancelRecord();
        this.shortcutError = this.validateCombo(s, combo);
        if (this.shortcutError) return;
        this.setCombo(s, combo);
        this.cancelRecord();
      },
      validateCombo(s, combo) { return window.__hyloHotkeys.validate(s.id, combo); },
      setCombo(s, combo) {
        this.shortcutErrorId = s.id;
        this.shortcutError = window.__hyloHotkeys.setCustom(s.id, combo);
        this.customKeys = Object.assign({}, window.__hyloHotkeys.custom);
      },
      resetCombo(s) { this.setCombo(s, null); },
    };
  }
