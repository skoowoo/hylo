package view

// Token architecture (DESIGN.md):
//   1. Primitives — raw tuples / theme-invariant literals
//   2. Semantic — what components consume (--bg/--fg/…); dark on :root,
//      light via data-theme or prefers-color-scheme; ink/accent RGB re-tints rgba()
//   3. Visual-regime — flat by default; floating layers opt into --shadow-*
//   4. Component-scoped — search, lightbox, etc.
// New state classes: is-* (legacy .active/.open/.sel stay as-is).
//
// This file owns UI chrome color (bg/fg/borders/status/etc). The markdown
// content palette (headings, prose, links, code, tables, syntax highlight —
// shared by the note reader, the CM6 editor and every other .prose surface)
// lives separately in shared_content_tokens.go so the two can be themed
// independently; appTokensCSS below just concatenates both into the same
// :root blocks.
const appTokensShared = `
      /* ═══ Layer 1: primitives ═══ */
      --accent-rgb:94,106,210;
      --inverse-canvas:#ffffff; --inverse-ink:#000000;
      /* Accent: links, focus and activity data. */
      --accent:#5e6ad2; --accent-fg:#ffffff;
      /* OKLCH hue of --accent, for neutrals tinted toward it (the home shell). */
      --accent-h:275.2;
      --contrast-bg:var(--fg); --contrast-fg:var(--bg);
      --contrast-hov:color-mix(in oklch, var(--fg) 88%, var(--bg));
      --contrast-press:color-mix(in oklch, var(--fg) 78%, var(--bg));
      --control-selected-bg:var(--surface-2); --control-selected-fg:var(--fg);
      --activity-low:color-mix(in srgb, var(--accent) 20%, var(--surface-soft));
      --activity-mid:color-mix(in srgb, var(--accent) 45%, var(--surface-soft));
      --data-blue:#819ac2; --data-green:#76aa96; --data-amber:#c2a16b;
      --data-coral:#c08c7e; --data-rose:#b78ca7; --data-violet:#9e91c1;
      --data-cyan:#76a8b5; --data-lime:#a1ab76; --data-plum:#ad8fba;
      --data-olive:#a5a17a; --data-neutral:#9a9fa9;
      /* Home shell tint, a multiple of each theme's shell chroma (Appearance; set on <html> by head.html). */
      --shell-tint:1;
      /* Selected surface: surface-2 + --fg, not accent fill. */
      --control-active-bg:var(--control-selected-bg); --control-active-fg:var(--control-selected-fg);
      /* Modal scrim — shared by dialogs/settings/search/content pane. Lightbox has its own. */
      --overlay-bg:rgba(0,0,0,0.25);
      /* Hover is an ink wash like nav rows and buttons; an accent tint turns grey surfaces lavender. */
      --card-hov:oklch(var(--ink) / 0.05);
      /* Note cards at rest: half the hover step, so a page of them isn't a wall of grey tiles. */
      --card-rest:oklch(var(--ink) / 0.025);
      --icon-hov:oklch(var(--ink) / 0.08);
      --tint-soft:rgba(var(--accent-rgb),0.06);
      --tint-md:rgba(var(--accent-rgb),0.10);
      --tint-strong:rgba(var(--accent-rgb),0.14);
      /* Borderless neutral buttons: rest / hover+press / selected. Ink-based so one ladder serves both themes. */
      --btn-bg:oklch(var(--ink) / 0.06);
      --btn-bg-hov:oklch(var(--ink) / 0.10);
      --btn-bg-on:oklch(var(--ink) / 0.15);
      --input-focus-ring:rgba(var(--accent-rgb),0.16);
      --selection-bg:rgba(var(--accent-rgb),0.30);
      /* --line-hair: structural seam between regions (sidebar/content, list rows).
         --line-edge: outer edge of an input or control. Floating surfaces use --float-bd.
         Prefer a bg step or whitespace over either. */
      --line-hair:oklch(var(--ink) / 0.09);
      --line-edge:oklch(var(--ink) / 0.12);
      --nav-fg:oklch(var(--ink) / 0.82);
      /* Nav rows: translucent ink, so hover/selected read the same on any surface or glass. */
      --nav-hov:oklch(var(--ink) / 0.03);
      --cm-active-line:oklch(var(--ink) / 0.04);
      --cnt-bg:oklch(var(--ink) / 0.07);
      --scrollbar-thumb:oklch(var(--ink) / 0.10); --scrollbar-thumb-hov:oklch(var(--ink) / 0.20);
      --nav-act:oklch(var(--ink) / 0.06);
      /* Content-identity chips — theme-invariant. */
      --p0:#22d3ee; --p1:#f472b6; --p2:#a78bfa; --p3:#34d399;
      --entity-type-bg:var(--p2);
      /* Agent-bot avatar palette — theme-invariant, own token set (not --accent,
         not --p0..--p3) so retuning it never moves other surfaces. home.js
         hashes a bot's name into --bot0..--bot7 (each slot has its own face). Each is the matching
         accentPresets hue (shared_accent.go: indigo/blue/teal/green/amber/
         coral/rose/violet, in that order) lifted to a fixed 82% sat / 78%
         light so a bot's face (drawn in --inverse-ink, i.e. always
         black) stays readable — Accent itself is too dark for that. */
      --bot0:#99a2f5; --bot1:#99c1f5; --bot2:#99f5f1; --bot3:#99f5c6;
      --bot4:#f5d099; --bot5:#f5a999; --bot6:#f599bc; --bot7:#c199f5;

      /* ═══ Layer 3: visual-regime ═══ */
      --shadow-xs:0 1px 2px; --shadow-sm:0 2px 5px; --shadow-md:0 5px 14px; --shadow-lg:0 14px 34px;
      --accent-focus:var(--accent);
      --r-xs:4px; --r-sm:6px; --r-md:8px; --r-lg:12px; --r-xl:16px; --r-full:999px;
      /* fast=hover, base=small toggle, slow=panel/scrim, view=a bigger
         spatial change (view switch, shared-element motion) — reserved,
         nothing uses it yet. */
      --motion-fast:100ms; --motion-base:160ms; --motion-slow:220ms; --motion-view:320ms;
      /* Named curves, paired with --motion-* above. --ease-standard just
         gives a name to the plain "ease" this app already defaults to
         everywhere; --ease-out/--ease-in are the enter/leave curves for
         transitions and Alpine x-transition classes alike.
         --ease-spring is the one deliberate exception to that restrained
         default — an overshoot, reserved for a receipt/confirmation instant
         (e.g. a drop landing), never for ambient or enter/exit motion. */
      --ease-standard:ease;
      --ease-out:cubic-bezier(0,0,.2,1);
      --ease-in:cubic-bezier(.4,0,1,1);
      --ease-spring:cubic-bezier(.34,1.56,.64,1);
      --bd-w:1px; /* whole px — fractional breaks AA at radius arcs */
      --glass-scrim-filter:blur(3px);
      /* Glass for what floats over moving content (menus, toasts, panels): a thin tint (--glass-bg) plus a blur
         wide enough that text behind it stays texture, never a second line to read. */
      --glass-filter:blur(24px) saturate(1.6);

      /* ═══ Layer 4: component-scoped ═══ */
      --srch-ic:var(--muted); --srch-ph:var(--muted-soft); --srch-av:oklch(var(--ink) / 0.08);
      --sr-dir:var(--cover-dir); --sr-ic:var(--muted); --sr-em:var(--muted);
      /* The whole search panel is glass; the preview is an ink step on it, not a solid card. */
      --srch-panel-bd:var(--float-bd); --srch-panel-bg:var(--glass-bg); --srch-card-bg:oklch(var(--ink) / 0.05);

      /* Lightbox/images — fixed veil over arbitrary photos. */
      --lightbox-overlay-bg:rgba(0,0,0,0.4); --lightbox-viewer-bg:#0c0c0c;
      --img-chip-bg:rgba(17,17,17,0.72);
      --img-select-border:rgba(255,255,255,0.72); --img-select-bg:rgba(0,0,0,0.28);
      --img-busy-bg:rgba(0,0,0,0.25); --img-control-bg:rgba(0,0,0,0.55); --img-control-fg:#fff;
      --img-glass-bg:rgba(0,0,0,0.32);

      --font-ui:"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
      --font-sans:"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
      --font-mono:"JetBrains Mono",ui-monospace,monospace;
      --text-xs:0.75rem; --text-sm:0.8125rem; --text-base:0.875rem; --text-md:0.9375rem; --text-body:1rem; --text-lg:1.125rem;
      --text-title-sm:1rem; --text-title-lg:1.375rem;
      --text-2xs:0.6875rem; --text-3xs:0.625rem;
      --fw-regular:400; --fw-medium:500; --fw-semibold:600;
      --lh-tight:1.2; --lh-snug:1.3; --lh-normal:1.4; --lh-relaxed:1.5;
      --space-xxs:4px; --space-xs:8px; --space-sm:12px; --space-md:16px; --space-lg:24px;
      --space-xl:32px; --space-xxl:48px;
      --topbar-h:40px; --toolbar-h:44px; --action-btn-sz:28px;
      /* Sidebar width — the content pane docks flush to this edge. */
      --home-side-w:220px;
      /* --btn-h primary; --btn-h-xs compact secondary; --btn-h-sm chrome-bar. */
      --btn-h:32px; --btn-h-sm:36px; --btn-h-xs:28px;
      --card-note-h:96px; --card-note-w-max:210px;`

// Default palette (bare :root). Only tokens that differ from light.
const appTokensDark = `
      /* Every neutral sits on the accent's hue; steps differ by lightness only. Warm and green hues read as
         colour far sooner than blue, so chroma stays where every preset still reads grey: .004 here, the shell glass .010. */
      /* Ink: --fg's OKLCH components, for every ink wash and hairline (oklch(var(--ink) / α)). */
      --ink:0.965 0.004 var(--accent-h);
      --bg:oklch(0.2146 0.004 var(--accent-h)); --fg:oklch(var(--ink));
      --muted:oklch(0.68 0.004 var(--accent-h)); --surface-soft:oklch(0.253 0.004 var(--accent-h)); --surface-2:oklch(0.2887 0.004 var(--accent-h));
      /* Extra lift when container already sits on --surface-soft. */
      --control-active-bg-on-soft:oklch(0.3676 0.004 var(--accent-h));
      --seg-thumb:var(--contrast-bg);
      /* Home shell: --surface-soft's lightness. The macOS vibrancy wash is enough to hold a bright wallpaper, thin enough to stay glass. */
      --shell-c:calc(0.010 * var(--shell-tint));
      --shell-bg:oklch(0.253 var(--shell-c) var(--accent-h));
      --shell-glass-bg:oklch(0.253 var(--shell-c) var(--accent-h) / 0.45);
      --glass-bg:oklch(0.253 0.004 var(--accent-h) / 0.62);
      --canvas:#ffffff; --muted-soft:oklch(0.54 0.004 var(--accent-h));
      /* Secondary content (excerpts, table heads) — between --fg and --muted, ~8:1. */
      --fg-2:oklch(0.805 0.004 var(--accent-h));
            --accent-hov:#7b86e8;
      /* Accent as text on the canvas (links, active labels): lifted for dark; fills keep --accent. */
      --accent-text:#707ad7;
      --cover-dir:var(--muted);
      --cnt-tx:var(--muted);
      --s-ok:#34c481; --s-ok-bg:rgba(39,166,68,0.16); --s-ok-bd:rgba(39,166,68,0.4);
      --s-err:#f87171; --s-err-bg:rgba(248,113,113,0.14); --s-err-bd:rgba(248,113,113,0.35);
      --s-warn:#eeae3a; --s-warn-bg:rgba(251,191,36,0.14); --s-warn-bd:rgba(251,191,36,0.36);
      /* Solid status fills need dark ink (these hues are too light for white text). */
      --s-ok-fg:var(--inverse-ink); --s-err-fg:var(--inverse-ink); --s-warn-fg:var(--inverse-ink);
      --shadow-color:rgba(0,0,0,0.55);
      /* Floating surfaces (menus, popovers, dialogs). Shadows vanish on dark, so the edge is a lit line. */
      --float-bd:var(--line-edge);
      --float-shadow:var(--shadow-sm) var(--shadow-color);
      --float-shadow-lg:var(--shadow-lg) var(--shadow-color);
      --sheet-shadow:0 1px 4px rgba(0,0,0,0.30);`

// Light adaptation — the same accent-hued greys.
const appTokensLight = `
      --ink:0.2092 0.0061 var(--accent-h);
      --bg:oklch(0.9854 0.003 var(--accent-h)); --fg:oklch(var(--ink));
      --muted:oklch(0.5295 0.008 var(--accent-h)); --surface-soft:oklch(0.9617 0.003 var(--accent-h)); --surface-2:oklch(0.9253 0.0055 var(--accent-h));
      --control-active-bg-on-soft:var(--surface-2);
      --seg-thumb:var(--contrast-bg);
      /* Brighter canvas needs a more visible thumb than the shared (dark-tuned) value. */
      --scrollbar-thumb:oklch(var(--ink) / 0.12); --scrollbar-thumb-hov:oklch(var(--ink) / 0.24);
      --shell-c:calc(0.009 * var(--shell-tint));
      --shell-bg:oklch(0.962 var(--shell-c) var(--accent-h));
      --shell-glass-bg:oklch(0.985 var(--shell-c) var(--accent-h) / 0.5);
      --glass-bg:oklch(0.9913 0.003 var(--accent-h) / 0.62);
      --canvas:#ffffff; --muted-soft:oklch(0.7005 0.008 var(--accent-h)); --fg-2:oklch(0.4291 0.008 var(--accent-h));
            --accent-hov:#4c56c8;
      --accent-text:var(--accent);
      --cover-dir:var(--muted);
      --cnt-tx:var(--muted);
      --s-ok:#059669; --s-ok-bg:rgba(16,185,129,0.08); --s-ok-bd:rgba(16,185,129,0.35);
      --s-err:#dc2626; --s-err-bg:rgba(239,68,68,0.06); --s-err-bd:rgba(239,68,68,0.25);
      --s-warn:#d97706; --s-warn-bg:rgba(217,119,6,0.07); --s-warn-bd:rgba(217,119,6,0.26);
      --s-ok-fg:var(--canvas); --s-err-fg:var(--canvas); --s-warn-fg:var(--canvas);
      --shadow-color:oklch(var(--ink) / 0.10);
      /* On light the shadow alone draws the edge; a dark line over glass muddies with what's behind. */
      --float-bd:transparent;
      --float-shadow:0 1px 3px oklch(var(--ink) / 0.08), 0 10px 32px oklch(var(--ink) / 0.14);
      --float-shadow-lg:0 2px 6px oklch(var(--ink) / 0.08), 0 24px 64px oklch(var(--ink) / 0.18);
      --sheet-shadow:0 1px 4px oklch(var(--ink) / 0.08);`

// Drop into a <style> tag. Dark on :root; light via data-theme or OS preference.
const appTokensCSS = `    :root {` + appTokensShared + appTokensDark + contentTokensShared + contentTokensDark + `
    }
    :root[data-theme="light"] {` + appTokensLight + contentTokensLight + `
    }
    @media (prefers-color-scheme: light) {
      :root:not([data-theme="dark"]) {` + appTokensLight + contentTokensLight + `
      }
    }
    *:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--accent-focus) 50%, transparent);
      outline-offset: 1px;
      box-shadow: none;
    }
    /* Floor — component :active still wins by specificity. */
    button:not(:disabled):active {
      opacity: 0.85;
    }
    /* OS-level "reduce motion" (System Settings/Control Panel accessibility,
       not an in-app toggle) — collapses every --motion-* duration app-wide in
       one place, since virtually every transition/animation in the app is
       already written against these tokens rather than a literal duration.
       Not 0: a literal 0ms transition/animation doesn't fire transitionend/
       animationend in some engines, and code elsewhere (e.g. home.js's
       drag-to-move cleanup) depends on that event actually firing — 0.01ms
       is imperceptible but still real enough to fire correctly. This mutes
       the *motion*; it never removes the feedback itself (e.g. a failed
       move still turns the card red, just without the animated shake). */
    @media (prefers-reduced-motion: reduce) {
      :root {
        --motion-fast:0.01ms; --motion-base:0.01ms; --motion-slow:0.01ms; --motion-view:0.01ms;
      }
    }`
