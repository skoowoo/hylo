  function settingsAppearanceTab() {
    return {
      // Read live by the editor's remark pipeline on every parse (breaks.js),
      // not threaded through Editor.make() config — so this takes effect on
      // the next parse without needing the editor to be recreated.
      lineBreaksPref: localStorage.getItem('hylo-line-breaks') || 'loose',
      setLineBreaks(key) { this.lineBreaksPref = key; localStorage.setItem('hylo-line-breaks', key); },

      appearance: window.hyloAppearance.preferences,
      appearanceBusy: false,
      logo: window.hyloBrand?.selected || 'chromatic',
      logoBusy: false,
      logoImage(id) { return window.hyloBrand.image(id); },
      async selectLogo(id) {
        if (this.logoBusy || id === this.logo) return;
        this.logoBusy = true;
        try { this.logo = await window.hyloBrand.set(id); }
        catch (error) { window.showError('Could not change logo: ' + String(error?.message || error), 'Logo'); }
        finally { this.logoBusy = false; }
      },
      initAppearance() {
        if (window.hyloBrand) this._logoUnsubscribe = window.hyloBrand.subscribe((id) => { this.logo = id; });
        this._appearanceUnsubscribe = window.hyloAppearance.subscribe((state) => { this.appearance = state.preferences; });
      },

      themesFor(mode) {
        var defaultId = 'default-' + mode;
        return window.hyloAppearance.catalog.filter((theme) => theme.mode === mode)
          .sort((a, b) => Number(b.id === defaultId) - Number(a.id === defaultId));
      },
      scrollThemes(rail, direction) {
        rail.scrollBy({left: direction * rail.clientWidth * 0.8,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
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
