  function settingsAppearanceTab() {
    return {
      // Read live by the editor's remark pipeline on every parse (breaks.js),
      // not threaded through Editor.make() config — so this takes effect on
      // the next parse without needing the editor to be recreated.
      lineBreaksPref: localStorage.getItem('hylo-line-breaks') || 'loose',
      setLineBreaks(key) { this.lineBreaksPref = key; localStorage.setItem('hylo-line-breaks', key); },

      appearance: window.hyloAppearance.preferences,
      appearanceBusy: false,
      initAppearance() {
        this._appearanceUnsubscribe = window.hyloAppearance.subscribe((state) => { this.appearance = state.preferences; });
      },

      themesFor(mode) { return window.hyloAppearance.catalog.filter((theme) => theme.mode === mode); },
      themeName(mode) {
        var id = mode === 'light' ? this.appearance.lightTheme : this.appearance.darkTheme;
        var theme = this.themesFor(mode).find((theme) => theme.id === id);
        return theme ? theme.name : 'Default ' + (mode === 'light' ? 'Light' : 'Dark');
      },
      selectTheme(theme) {
        var patch = {};
        patch[theme.mode === 'light' ? 'lightTheme' : 'darkTheme'] = theme.id;
        var current = window.hyloAppearance.snapshot;
        if (!current || current.theme.mode !== theme.mode) patch.mode = theme.mode;
        return this.setAppearance(patch);
      },
      async setAppearance(patch) {
        if (this.appearanceBusy) return;
        this.appearanceBusy = true;
        try { await window.hyloAppearance.set(patch); }
        catch (error) { window.showError('Could not save appearance: ' + error.message, 'Appearance'); }
        finally { this.appearanceBusy = false; }
      },

    };
  }
