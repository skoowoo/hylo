// Extensible theme registry for ```share cards.
// Built-in themes and future user/plugin themes go through the same registerShareTheme() API.
// Themes override `--share-*` tokens (and optional structural rules) scoped to
// `.hy-share-canvas[data-theme="<id>"]`, so embedded URL cards, code, and quotes adapt automatically.
import { injectStyle } from './fields.js';

const themes = new Map();
const listeners = new Set();

export function registerShareTheme({ id, label, scheme = 'light', css = '', decorate = null }) {
  const key = String(id || '').trim().toLowerCase();
  if (!key) throw new Error('share theme requires an id');
  const entry = { id: key, label: label || key, scheme, css, decorate };
  themes.set(key, entry);
  if (typeof document !== 'undefined' && css) injectThemeStyle(entry);
  for (const fn of listeners) fn(entry);
  return entry;
}

export function getShareTheme(id) {
  const key = String(id || 'light').trim().toLowerCase();
  return themes.get(key) || themes.get('light');
}

export function listShareThemes() {
  return [...themes.values()];
}

export function onShareThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function injectThemeStyle(entry) {
  if (!entry.css) return;
  injectStyle(`hy-share-theme-${entry.id}`, entry.css);
}

export function ensureShareThemeStyles() {
  if (typeof document === 'undefined') return;
  for (const entry of themes.values()) injectThemeStyle(entry);
}

// Matches Hylo's light palette (shared_tokens.go / shared_content_tokens.go).
registerShareTheme({
  id: 'light',
  label: 'Light',
  scheme: 'light',
  css: `
.hy-share-canvas[data-theme="light"]{
  --share-frame-bg:#ffffff;
  --share-frame-pad:0px;
  --share-bg:#ffffff;
  --share-surface-soft:oklch(0.9617 0.003 var(--accent-h,275.2));
  --share-fg:oklch(0.2092 0.0061 var(--accent-h,275.2));
  --share-body:oklch(0.3694 0.008 var(--accent-h,275.2));
  --share-muted:oklch(0.5295 0.008 var(--accent-h,275.2));
  --share-line:oklch(0.2092 0.0061 var(--accent-h,275.2) / 0.11);
  --share-accent:var(--accent,#5e6ad2);
  --share-mark-bg:var(--highlight-bg-light,rgba(250,204,21,0.34));
  --share-border:1px solid oklch(0.2092 0.0061 var(--accent-h,275.2) / 0.09);
  --share-radius:0px;
  --share-shadow:none;
}`,
});

// Matches Hylo's dark palette (shared_tokens.go / shared_content_tokens.go).
registerShareTheme({
  id: 'dark',
  label: 'Dark',
  scheme: 'dark',
  css: `
.hy-share-canvas[data-theme="dark"]{
  --share-frame-bg:oklch(0.2146 0.004 var(--accent-h,275.2));
  --share-frame-pad:0px;
  --share-bg:oklch(0.2146 0.004 var(--accent-h,275.2));
  --share-surface-soft:oklch(0.265 0.004 var(--accent-h,275.2));
  --share-fg:oklch(0.965 0.004 var(--accent-h,275.2));
  --share-body:oklch(0.888 0.004 var(--accent-h,275.2));
  --share-muted:oklch(0.68 0.004 var(--accent-h,275.2));
  --share-line:oklch(0.965 0.004 var(--accent-h,275.2) / 0.12);
  --share-accent:#7b86e8;
  --share-mark-bg:var(--highlight-bg-dark,rgba(250,204,21,0.24));
  --share-border:1px solid oklch(0.965 0.004 var(--accent-h,275.2) / 0.10);
  --share-radius:0px;
  --share-shadow:none;
}`,
});

// Extension point for future custom themes (vault CSS / plugins).
if (typeof globalThis !== 'undefined') {
  globalThis.__hyloShareThemes = {
    register: registerShareTheme,
    get: getShareTheme,
    list: listShareThemes,
  };
}
