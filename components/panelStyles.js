// Use the same reading palette, glass and spacing as Action Suggestions.
// Keep the result visible while the player scrolls the single list of fields.
export default `
.sr-state-memory {
  --gutter: clamp(16px, 4%, 32px);
  --ink: var(--reading-text, var(--text));
  --muted: var(--reading-muted, var(--text-muted));
  --paper: var(--reading-surface, var(--surface));
  --tint: var(--accent, var(--ink));
  --edge: color-mix(in srgb, var(--ink) 10%, transparent);
  --inset: 12px;
  width: min(680px, calc(100% - var(--gutter) - var(--gutter)));
  margin: 24px auto 16px;
  color: var(--ink);
  font: 400 14px/1.5 var(--font-ui, system-ui, sans-serif);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.sr-state-memory .sm-card {
  padding: 8px;
  border: 1px solid var(--edge);
  border-radius: 20px;
  background: var(--paper);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 12%), 0 4px 16px rgb(0 0 0 / 6%);
}
@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .sr-state-memory .sm-card {
    background:
      radial-gradient(ellipse 75% 60% at 0 0, color-mix(in srgb, var(--tint) 10%, transparent), transparent),
      linear-gradient(150deg, rgb(255 255 255 / 5%), transparent 55%),
      color-mix(in srgb, var(--paper) 70%, transparent);
    -webkit-backdrop-filter: blur(24px) saturate(150%);
    backdrop-filter: blur(24px) saturate(150%);
  }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .sr-state-memory .sm-card {
    background: var(--paper); -webkit-backdrop-filter: none; backdrop-filter: none;
  }
}
.sr-state-memory .sm-status {
  display: flex; align-items: center; justify-content: center; gap: 12px;
  min-height: 72px; padding-inline: var(--inset); color: var(--muted);
}
.sr-state-memory .sm-spinner {
  width: 14px; height: 14px; flex: none;
  border: 2px solid var(--edge); border-inline-start-color: var(--tint); border-radius: 50%;
}
@media (prefers-reduced-motion: no-preference) {
  .sr-state-memory .sm-spinner { animation: sr-state-memory-spin 900ms linear infinite; }
}
@keyframes sr-state-memory-spin { to { transform: rotate(1turn); } }
.sr-state-memory :is(.sm-header, .sm-heading, h2, h3, .sm-count) {
  display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 8px; min-width: 0;
}
.sr-state-memory :is(.sm-header, .sm-heading) { justify-content: space-between; }
.sr-state-memory .sm-header {
  margin-inline: var(--inset); min-height: 40px; align-items: center;
  padding-block: 4px; box-sizing: border-box; border-bottom: 1px solid var(--edge);
}
.sr-state-memory :is(h2, h3) { font: inherit; font-weight: 600; margin: 0; color: var(--ink); }
.sr-state-memory h2 { align-items: center; }
.sr-state-memory h2 svg { color: var(--tint); flex: none; }
.sr-state-memory .sm-header span { font-size: 13px; color: var(--muted); }
.sr-state-memory [role=alert] { color: var(--danger); margin: 8px var(--inset); }
.sr-state-memory .sm-list {
  max-height: min(380px, 44dvh); overflow-y: auto; scrollbar-width: thin;
  padding: 0 var(--inset); margin: 0; list-style: none;
  mask-image: linear-gradient(black calc(100% - 12px), transparent);
}
.sr-state-memory .sm-list:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; border-radius: 12px; }
.sr-state-memory .sm-field { padding-block: 12px; }
.sr-state-memory .sm-field + .sm-field { border-top: 1px solid var(--edge); }
.sr-state-memory .sm-heading[data-json] { position: relative; align-items: center; }
.sr-state-memory .sm-toggle {
  display: inline-flex; align-items: center; gap: 6px; min-width: 0;
  padding: 0; color: inherit; white-space: normal; overflow-wrap: anywhere;
}
.sr-state-memory .sm-toggle svg { flex: none; color: var(--muted); }
.sr-state-memory .sm-toggle[aria-expanded=true] svg { transform: rotate(90deg); color: var(--tint); }
/* Extend the tap target across the row, leaving the info button independent. */
.sr-state-memory .sm-toggle::after { content: ''; position: absolute; inset: -12px 0; border-radius: 8px; }
.sr-state-memory .sm-toggle:focus-visible { outline: none; }
.sr-state-memory .sm-toggle:focus-visible::after { outline: 2px solid var(--tint); outline-offset: -2px; }
.sr-state-memory .sm-heading[data-json] .sm-info { position: relative; }
.sr-state-memory :is(h3 small, .sm-count) { color: var(--muted); font-size: 12px; font-weight: 400; }
.sr-state-memory h3 .sm-changed { color: var(--tint); font-weight: 600; }
.sr-state-memory .sm-type { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; }
.sr-state-memory .sm-info {
  display: inline-grid; place-items: center; width: 28px; height: 28px; margin: -5px -5px -5px 0;
  padding: 0; border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.sr-state-memory .sm-info:is(:hover, :focus-visible),
.sr-state-memory .sm-info:has(+ :popover-open) {
  color: var(--tint); background: color-mix(in srgb, var(--tint) 9%, transparent);
}
.sr-state-memory .sm-info:focus-visible { outline: 2px solid var(--tint); outline-offset: -2px; }
.sr-state-memory .sm-description {
  position: fixed; box-sizing: border-box; width: max-content; max-width: min(320px, 100vw - 16px);
  max-height: min(240px, 45dvh); overflow: auto; overscroll-behavior: contain;
  padding: 8px 12px; border: 1px solid var(--edge); border-radius: 10px;
  color: var(--ink); background: var(--surface-raised, var(--paper));
  box-shadow: var(--shadow-popover, 0 4px 16px rgb(0 0 0 / 12%));
  font: 400 13px/1.6 var(--font-ui, system-ui, sans-serif); text-align: start;
  white-space: pre-wrap; overflow-wrap: anywhere;
}
@supports (bottom: anchor(top)) {
  .sr-state-memory .sm-description {
    position-anchor: auto; inset: auto; margin: 0; bottom: calc(anchor(top) + 4px);
    left: clamp(8px, anchor(left) - 8px, 100vw - 328px);
    position-try-fallbacks: flip-block; position-visibility: anchors-visible;
  }
}
.sr-state-memory .sm-value {
  display: inline-flex; gap: 4px 8px; align-items: baseline; flex-wrap: wrap;
  white-space: pre-wrap; max-width: 100%; color: var(--tint); font-weight: 600;
}
.sr-state-memory .sm-value > span { min-width: 0; }
.sr-state-memory .sm-before { color: var(--muted); font-weight: 400; }
.sr-state-memory :is(.sm-field, .sm-field > [id]) > .sm-value { margin-top: 8px; font-weight: 400; }
.sr-state-memory .sm-table {
  table-layout: fixed; border-spacing: 0; width: 100%; margin-top: 8px; font: inherit;
}
.sr-state-memory .sm-table :is(th, td) {
  padding: 4px 8px; vertical-align: top; text-align: start; overflow-wrap: anywhere;
}
.sr-state-memory .sm-table th {
  background: color-mix(in srgb, var(--ink) 5%, transparent); color: var(--muted); font-size: 12px; font-weight: 500;
}
.sr-state-memory .sm-table th:first-child { border-radius: 8px 0 0 8px; }
.sr-state-memory .sm-table th:last-child { border-radius: 0 8px 8px 0; }
.sr-state-memory .sm-table td .sm-value:not([data-changed]) { color: var(--ink); font-weight: 400; }
.sr-state-memory .sm-children {
  margin: 8px 0 0; padding-inline-start: 12px; border-inline-start: 1px solid var(--edge);
}
.sr-state-memory .sm-children > div { display: flex; flex-wrap: wrap; gap: 0 12px; justify-content: space-between; }
.sr-state-memory .sm-children > div + div { margin-top: 8px; }
.sr-state-memory .sm-children dd { min-width: 0; max-width: 100%; margin: 0; }
.sr-state-memory .sm-children [data-branch] > dd { width: 100%; }
.sr-state-memory .sm-json { white-space: pre-wrap; font: 13px/1.5 ui-monospace, monospace; margin: 4px 0; }
@media (max-width: 600px) {
  .sr-state-memory { --gutter: 14px; --inset: 8px; }
  .sr-state-memory .sm-header { min-height: 44px; }
  .sr-state-memory .sm-table :is(th, td) { padding-inline: 4px; }
  .sr-state-memory .sm-value { column-gap: 4px; }
}
`;
