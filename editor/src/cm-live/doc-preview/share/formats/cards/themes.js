// Extensible theme registry for document share cards.
import { injectStyle } from '../../../../fence-card/fields.js';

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

registerShareTheme({
  id: 'light',
  label: 'Light',
  scheme: 'light',
  css: `
.hy-share-canvas[data-theme="light"]{
  --share-frame-bg:#ffffff;
  --share-frame-pad:0px;
  --share-bg:#ffffff;
  --share-surface-soft:oklch(0.9617 0.003 var(--neutral-h,275.2));
  --share-fg:oklch(0.2092 0.0061 var(--neutral-h,275.2));
  --share-body:oklch(0.3694 0.008 var(--neutral-h,275.2));
  --share-muted:oklch(0.5295 0.008 var(--neutral-h,275.2));
  --share-line:oklch(0.2092 0.0061 var(--neutral-h,275.2) / 0.11);
  --share-accent:var(--accent,#5e6ad2);
  --share-mark-bg:rgba(250,204,21,0.34);
  --share-border:1px solid oklch(0.2092 0.0061 var(--neutral-h,275.2) / 0.09);
  --share-radius:0px;
  --share-shadow:none;
}
:root[data-theme="light"] .hy-share-canvas[data-theme="light"]{
  --share-mark-bg:var(--highlight-bg);
}`,
});

registerShareTheme({
  id: 'dark',
  label: 'Dark',
  scheme: 'dark',
  css: `
.hy-share-canvas[data-theme="dark"]{
  --share-frame-bg:oklch(0.2146 0.004 var(--neutral-h,275.2));
  --share-frame-pad:0px;
  --share-bg:oklch(0.2146 0.004 var(--neutral-h,275.2));
  --share-surface-soft:oklch(0.265 0.004 var(--neutral-h,275.2));
  --share-fg:oklch(0.965 0.004 var(--neutral-h,275.2));
  --share-body:oklch(0.888 0.004 var(--neutral-h,275.2));
  --share-muted:oklch(0.68 0.004 var(--neutral-h,275.2));
  --share-line:oklch(0.965 0.004 var(--neutral-h,275.2) / 0.12);
  --share-accent:#7b86e8;
  --share-mark-bg:rgba(250,204,21,0.24);
  --share-border:1px solid oklch(0.965 0.004 var(--neutral-h,275.2) / 0.10);
  --share-radius:0px;
  --share-shadow:none;
}
:root[data-theme="dark"] .hy-share-canvas[data-theme="dark"]{
  --share-mark-bg:var(--highlight-bg);
  --share-accent:var(--accent-text);
}`,
});

if (typeof globalThis !== 'undefined') {
  globalThis.__hyloShareThemes = {
    register: registerShareTheme,
    get: getShareTheme,
    list: listShareThemes,
  };
}
